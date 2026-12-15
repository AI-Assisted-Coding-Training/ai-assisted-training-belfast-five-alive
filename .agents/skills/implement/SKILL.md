---
name: implement
description: >-
  Implement a GitHub Issue / Story end-to-end: fetch the ticket with gh CLI, check readiness and blocking dependencies, present an AC-traceable development plan for user approval, create a linked branch and update GitHub Project dashboard fields (Status, Assignees), implement with sensible tests, obtain a cross-model subagent review, run happy-path and edge/negative verifications with evidence, request user review, create the PR via the create-pull-request skill, and verify Project Linked pull requests and status sync. Use whenever the user asks to implement, build, code, work on, or pick up a ticket, story, or GitHub issue.
---

# Implement Ticket

Deliver a GitHub Story cleanly from ticket intake through verified pull request using `gh` CLI, structured approval gates, sensible tests, concrete verification evidence, and the [create-pull-request](../create-pull-request/SKILL.md) skill.

GitHub GraphQL queries and Project `#23` dashboard commands live in [references/github-project-cli.md](./references/github-project-cli.md).

## Core Rules

1. **Two hard user gates — never skip them:**
   - **Plan approval gate (Step 2):** Never modify repository files, create branches/commits, or update GitHub Project status until the user explicitly approves the development plan.
   - **Review & PR gate (Step 5):** Complete the independent review (Step 4.3) and verifications before requesting final user review. Never create a pull request without presenting concrete evidence and receiving explicit user confirmation to proceed.
2. **Respect repository architecture and contracts:** Follow [AGENTS.md](../../../AGENTS.md), [docs/api-contract.md](../../../docs/api-contract.md), and [docs/development.md](../../../docs/development.md). Keep the entire application in the single static `index.html` file using plain HTML, CSS, and vanilla JavaScript (no frameworks, bundlers, or preprocessors).
3. **Stay strictly within ticket scope:** Deliver every Acceptance Criterion completely and honour `## Out of Scope` so changes do not bleed into downstream stories. Do not fix unrelated pre-existing issues.
4. **Pause on surprises:** If an unexpected blocker, backend contract quirk, or requirement ambiguity surfaces mid-implementation, stop and check in with the user rather than silently deviating from the approved plan.
5. **Never fabricate or reuse stale verifications:** Only report checks actually run against the current branch state. If review feedback leads to code edits, re-run all affected verifications before creating the PR.

---

## Step 1 — Preflight & Ticket Intake

### 1.1 Check CLI, Repository & Git State (Read-Only)

Run read-only preflight checks:

```bash
gh --version
gh auth status
git status -sb
git branch --show-current
git fetch origin
```

- Resolve context:
  - Read `organisation` and `projectNumber` (and optional `repository`) from [.backlog/config.json](../../../.backlog/config.json) if present.
  - Resolve `OWNER/REPO` via `gh repo view --json nameWithOwner -q .nameWithOwner` if not set in `.backlog/config.json`.
  - Resolve `<base-branch>` via `gh repo view --json defaultBranchRef -q .defaultBranchRef.name` (falling back to `main`).
- Check git hygiene:
  - Note whether the working tree has uncommitted changes (ask the user how to handle them before branching in Step 3 if dirty).
  - Check whether local `<base-branch>` is behind `origin/<base-branch>` (`git rev-list --left-right --count "<base-branch>...origin/<base-branch>"`).
- Note whether `gh auth status` includes the `project` scope (needed for the Project `#23` status update in Step 3.2; if missing, remind the user they can run `gh auth refresh -s project`).

### 1.2 Identify the Ticket

- If the user provided an unambiguous GitHub issue number (`#<N>`), proceed directly to Step 1.3.
- If no ticket number was specified or the request is unclear:
  - Fetch open issues:
    ```bash
    gh issue list --repo <OWNER/REPO> --state open --json number,title,body --limit 50
    ```
  - Identify Stories (issues with `## Acceptance Criteria` or Project `IssueType = Story`) and check which ones have no open blocking dependencies.
  - Present a concise list of open Stories (highlighting which are ready/unblocked vs. blocked) and ask the user which ticket number they want to implement. **Stop and wait.**

### 1.3 Fetch Ticket Details & Verify Readiness

Fetch full ticket metadata, hierarchy (`parent` / `subIssues`), native blockers (`blockedBy`), assignees, and Project `#23` fields using Section 1 of [references/github-project-cli.md](./references/github-project-cli.md). *(If `projectItems` fails due to a missing `project` scope, fall back to `gh issue view` as documented there.)*

Verify all five readiness checks before planning:

1. **Ticket state:** Confirm `state == OPEN`. If `CLOSED`, inform the user and stop unless they explicitly ask for follow-up work.
2. **Story vs. Epic:** If Project `IssueType == Epic` or `subIssues.nodes` is non-empty, do **not** implement the Epic as a single ticket. List its open sub-issue Stories (noting which are unblocked) and ask the user which Story to pick. **Stop and wait.**
3. **Refinement:** Confirm the Story has `## Acceptance Criteria`. If it is still an unrefined Draft Story, tell the user and recommend refining it first (e.g. via [backlog-assistant](../backlog-assistant/SKILL.md)) or agreeing concrete acceptance criteria before planning. **Stop and wait.**
4. **Duplicate / in-progress work:** Check for an existing open PR or local/remote branch for `#<N>`:
   ```bash
   gh pr list --repo <OWNER/REPO> --state open --json number,title,headRefName,body,url
   git branch -a
   ```
   If an open PR or `feature/<000N>/...` branch already exists, surface it and confirm with the user whether to continue on it or start fresh.
5. **Blocking dependencies:**
   - Collect blocker issue numbers from **both**:
     - The `## Dependencies` section of the issue body — parse `Blocked by #<M>` references **only inside `## Dependencies`** (ignore notes in `## Out of Scope` such as `"blocked by the backend"`).
     - GitHub's native `blockedBy.nodes` array.
   - For each blocker `#<M>`, inspect its live `state` (`OPEN` vs. `CLOSED`) and check whether an open PR targets `#<M>`:
     ```bash
     gh issue view <M> --repo <OWNER/REPO> --json number,title,state,url
     ```
   - Also flag any non-issue blocker listed under `## Dependencies` (e.g. an external or backend prerequisite).
   - **If any blocking dependency is still `OPEN`:** Report each open blocker (`#<M>`, title, state, URL, and any open PR), explain that `#<N>` is blocked and should wait, and **stop** unless the user explicitly overrides and tells you to proceed anyway.

---

## Step 2 — Codebase Context & Development Plan (Approval Gate)

Before drafting the plan, inspect the current code and docs so the plan reflects reality:

- Read [AGENTS.md](../../../AGENTS.md), [docs/api-contract.md](../../../docs/api-contract.md), [docs/development.md](../../../docs/development.md), the relevant sections of `index.html`, and any existing tests (e.g. under `tests/`).
- Check whether any Acceptance Criteria or Technical Notes leave meaningful behavioural or UX choices ambiguous. Surface open questions with recommended defaults (or suggest running [grilling](../grilling/SKILL.md) first if significant design decisions are unsettled).

Present a structured, concise **Development Plan** covering:

1. **Ticket & Branch Summary**
   - Ticket `#<N> — <Title>` (link), parent Epic (if any), confirmed dependency status, and planned branch name `feature/<000N>/<short-description>` (following [create-pull-request](../create-pull-request/SKILL.md)).
2. **AC-to-Implementation & Verification Map**
   - Map **every** Acceptance Criterion (`AC01`, `AC02`, ...) to:
     - Planned implementation changes (specific HTML/CSS/JS areas in `index.html` or supporting files, honouring `## Technical Notes`).
     - Planned verification checks (happy path plus edge/negative scenarios, incorporating `## Testing Notes`).
3. **Out-of-Scope Guardrails**
   - Briefly list the ticket's `## Out of Scope` items that will intentionally **not** be implemented.
4. **Testing & Evidence Plan**
   - Name the independent reviewer model and reasoning effort selected in Step 4.3 so the user can approve them with the plan.
   - Specify where durable automated tests make sense to add and commit (e.g. lightweight Node or Playwright tests under `tests/`) vs. live browser/multi-tab verification over loopback HTTP (`127.0.0.1`), plus what evidence will be produced (AC matrix, test output, screenshots, or optional screencast).
5. **Documentation Updates**
   - State whether [AGENTS.md](../../../AGENTS.md), [docs/development.md](../../../docs/development.md), or [README.md](../../../README.md) will need updates per `AGENTS.md`'s Session Hygiene rules.

**Hard Approval Gate:** Ask the user to approve the plan (or specify adjustments) before making any file changes, creating the branch, or updating Project status. **Stop and wait.**

---

## Step 3 — Branch Setup & Project Dashboard Updates

Immediately after the user approves the plan, run the commands in Sections 2–3 of [references/github-project-cli.md](./references/github-project-cli.md):

### 3.1 Create or Switch to the Linked Feature Branch

- Ensure you are branching from up-to-date `origin/<base-branch>` with a clean working tree (resolve any dirty working tree or local divergence with the user first).
- Use the [create-pull-request](../create-pull-request/SKILL.md) naming convention: `feature/<000N>/<short-description>` (`<000N>` = issue number zero-padded to 4 digits; `<short-description>` = 2–5 lowercase kebab-case words).
- Prefer `gh issue develop` so GitHub links the branch in the issue's **Development** panel (which helps populate Project `#23`'s `Linked pull requests` reliably even across non-default base branches). Fall back to `git checkout -b feature/<000N>/<short-description> origin/<base-branch>` if `gh issue develop` fails.

### 3.2 Update GitHub Issue & Project Dashboard Fields

Keep the Shared GitHub Project dashboard configured in [.backlog/config.json](../../../.backlog/config.json) (Project `#23`) accurate as implementation starts:

1. **Assign the ticket (`Assignees` column):** If unassigned, run `gh issue edit <NUMBER> --repo <OWNER/REPO> --add-assignee @me`. *(Keep existing assignees if already assigned, or confirm before changing.)*
2. **Add to Project `#23` if missing:** If Step 1.3 showed the issue is not yet on Project `#23`, add it via `addProjectV2ItemById` and set `IssueType = Story` if unset.
3. **Move `Status` to `In progress`:** Update the Project item's `Status` field to `In progress` (skip if already `In progress`).
- If any Project API call fails (e.g. missing `project` scope), warn the user clearly (mentioning `gh auth refresh -s project`) and continue implementing without blocking.
- **Do not mark the ticket `Done`** during implementation or PR creation; Project `#23`'s built-in `Item closed` / `Pull request merged` workflows move it to `Done` automatically once the linked PR merges.

---

## Step 4 — Implement, Self-Review & Obtain Independent Review

### 4.1 Implement Cleanly

- Apply the approved plan carefully in `index.html` (and any approved docs/test files).
- Uphold repository invariants:
  - **Single-file app:** All HTML, CSS, and vanilla JS live in `index.html`; no frameworks, bundlers, or preprocessors.
  - **XSS safety:** Render all user-supplied strings (`users[].name`, `votes[id]`, room IDs) with `textContent`, never `innerHTML`.
  - **Backend contract:** Replace `state` wholesale on every `state` snapshot; send `vote.value` as a string (never a number); never call `GET /health` via browser `fetch()` (no CORS); use `?room=` or `#` URLs relative to `window.location` for GitHub Pages sub-path compatibility.
  - **Accessibility & responsiveness:** Use semantic HTML, visible `:focus-visible` states, proper labels/ARIA, and responsive layouts.
- **Automated tests (commit when sensible):**
  - Add focused, durable tests (e.g. under `tests/`) covering the behaviour, edge cases, and negative scenarios introduced by this Story.
  - Do not write bloated tests that restate trivial implementation details or test framework/language basics.
  - Note: [.github/workflows/deploy-pages.yml](../../../.github/workflows/deploy-pages.yml) stages only `index.html` and `.nojekyll` into `_site/`, so committed tests under `tests/` will not affect GitHub Pages deployment.
- **Documentation hygiene:** Update [AGENTS.md](../../../AGENTS.md), [docs/development.md](../../../docs/development.md), and/or [README.md](../../../README.md) whenever the ticket introduces major relevant changes (new features, routing/state conventions, test commands, or backend integration gotchas).

### 4.2 Self-Review Pass

Before running final verifications and presenting to the user:

- Review `git status -sb` and `git --no-pager diff` thoroughly.
- Confirm every AC (`AC01..ACxx`) is implemented completely and nothing from `## Out of Scope` crept in.
- Check for regressions in existing features, console warnings/errors, debug leftovers, or accidental files (`.backlog/` ticket drafts, `transcripts/` files, temp artifacts, `node_modules/`).

### 4.3 Independent Subagent Review (Required)

After self-review, spawn one read-only `code-review` subagent from a **different model family** than the model that implemented the ticket. Select the `task` parameters by implementing model, regardless of its reasoning effort:

| Implementing model | Reviewer `model` | `reasoning_effort` |
|---|---|---|
| Any Astra variant | `gemini-4-neon` | `high` |
| Any non-Astra model (default) | `gpt-6.3-astra` | `medium` |

In the subagent prompt, direct the reviewer to follow the [code-review skill](../code-review/SKILL.md) at `.agents/skills/code-review/SKILL.md`. Supply the base branch, story, parent epic, scope exclusions and any available UI evidence. Request a review of the complete ticket change, including story and epic alignment, the Madam Fibonacci visual experience, and any verification gaps.

Wait for the result before Step 5. Fix confirmed in-scope issues and include those fixes in verification. If the implementing family is unknown, the required reviewer cannot be selected, or the review cannot complete, stop and explain the blocker to the user. Do not silently substitute a model or skip review.

---

## Step 5 — Verify, Produce Evidence & Request Review (Review Gate)

### 5.1 Run Sensible Verifications (Happy Path + Edge & Negative Scenarios)

Select verifications proportionate to the ticket's scope:

- **Automated tests:** Run all relevant committed tests (e.g. Node unit/logic checks, Playwright browser tests) and confirm clean passes.
- **Local preview & live browser verification** (for UI / WebSocket work):
  - Serve the repository over loopback HTTP only (never bind `0.0.0.0` so gitignored `.backlog/` and `transcripts/` files stay private):
    ```bash
    python3 -m http.server 8000 --bind 127.0.0.1
    ```
  - Verify realistic flows in a real browser — using **at least two browser tabs/contexts** against the live backend whenever room/WebSocket sync, voting, reveal/reset, or host handover is involved.
- **Mandatory edge & negative scenario checks** (as applicable to the ticket):
  - Invalid / boundary inputs (blank, whitespace-only, over-length names/codes, malformed `?room=` URLs).
  - Empty / zero-state cases (e.g. reveal with 0 votes, single participant, no votes cast yet).
  - Duplicate display names and XSS / special-character strings (e.g. `<script>alert(1)</script>`, quotes, emojis).
  - Unauthorized or out-of-order actions (non-host attempting host actions, voting while revealed, double-clicks).
  - Disconnects, intentional leave vs. unexpected drop, and error banner recovery.
  - Responsive viewports (mobile `360px`–`390px`, tablet, desktop), keyboard-only navigation, reduced motion, and console/page error checks (`0` uncaught errors).

### 5.2 Produce Concrete Evidence & Clean Up Temp Artifacts

Gather verifiable, honest evidence of the working implementation:

- **AC-by-AC Verification Matrix:** A concise table mapping every `AC01..ACxx` and key edge/negative scenario to:
  - Check performed
  - Result (`PASS` / note)
  - Observed evidence (command output, state verified, or screenshot/artifact reference)
- **Test output summary:** Exact commands run and pass/fail counts.
- **Visual / interactive evidence (when helpful for UI tickets):** Capture browser screenshots of key states (happy path, error/validation state, multi-tab state, mobile viewport) — or record a short WebM demo with the `record-video` skill when animations or multi-step visual flows are the focus.
- **Cleanup:**
  - Stop any local `http.server` preview process once verification is complete.
  - Keep temporary screenshots, videos, and ad-hoc verification scripts outside tracked repository paths (e.g. session workspace or `/tmp`) — or remove them before staging — so only intentional code, durable tests, and doc updates remain in `git status`.

### 5.3 Request User Review (Hard Review Gate)

Present a clear review summary to the user:

1. **What was implemented** (concise bullets + files changed).
2. **AC & Edge-Case Verification Matrix** with concrete evidence.
3. **Independent review** (reviewer model and effort, story and epic fit, findings, fixes, unresolved concerns and optional visual polish).
4. **Caveats or follow-ups** (if any).
5. **How to preview locally** (e.g. `python3 -m http.server 8000 --bind 127.0.0.1` → `http://127.0.0.1:8000/`).

Explicitly ask the user to review and confirm whether they are satisfied to create the PR or want changes. **Stop and wait.**

### 5.4 Review Iteration Loop

If the user asks for changes or refinements:

1. Apply the requested edits on the feature branch.
2. Have the independent reviewer check the edits using Step 4.3, then **re-run all affected verifications** and update the evidence/matrix.
3. Re-present the updated summary and ask for confirmation again before moving to Step 6.

---

## Step 6 — Create Pull Request, Verify Dashboard Links & Report

Only after the user explicitly confirms they are satisfied:

1. Invoke the **`create-pull-request`** skill ([.agents/skills/create-pull-request/SKILL.md](../create-pull-request/SKILL.md)) to commit, push, validate the branch (`feature/<000N>/<short-description>`), and open the PR via `gh pr create`.
2. Ensure the PR includes:
   - An **uncommented** `Closes #<N>` line under `## What Was Implemented` (never leave it inside `<!-- ... -->` comments) so GitHub links the PR to the issue, populates the Project `#23` `Linked pull requests` column, and closes the issue automatically on merge.
   - Under `## Verifications Run`, **only** the verifications actually executed against the final branch state (never stale or assumed checks).
   - If the user specified reviewers, add them with `gh pr edit <PR_NUMBER> --repo <OWNER/REPO> --add-reviewer <login>` (which populates the Project `#23` `Reviewers` column automatically; do not invent reviewers).
3. **Verify Project `#23` dashboard fields after PR creation:**
   - Run the verification query in Section 4 of [references/github-project-cli.md](./references/github-project-cli.md) and confirm every field populated properly:
     - **`Linked pull requests`** (derived read-only field): Confirm the new PR appears. If missing, ensure the PR body has an uncommented `Closes #<N>` (`gh pr edit`) and re-check; if targeting a non-default base branch without a `gh issue develop` branch, warn the user so they can link it in GitHub's **Development** panel.
     - **`Status`**: Confirm `In progress` (update if still `Todo`; never set `Done` before merge).
     - **`Assignees`**: Confirm the assignee appears (run `gh issue edit <N> --add-assignee @me` if empty).
     - *(`Parent issue`, `Sub-issues progress`, and `Reviewers` are derived automatically by GitHub.)*
4. Verify `git status -sb` is clean (no leftover temporary screenshots, scratch files, or untracked artifacts).
5. Return to the user:
   - Clickable **PR URL** and PR number
   - Branch name (`feature/<000N>/<short-description>`) and base branch
   - Linked ticket `#<N>` and confirmation of Project `#23` dashboard state (`Status: In progress`, `Assignees`, and `Linked pull requests`)
