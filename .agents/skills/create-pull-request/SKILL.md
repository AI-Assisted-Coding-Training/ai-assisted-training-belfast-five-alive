---
name: create-pull-request
description: Create a GitHub pull request using the repository's branch naming convention (feature/xxxx/short-description) and PR description template (short description of what was implemented plus verifications already run against the branch). Use whenever the user asks to create, open, prepare, or raise a pull request or PR.
---

# Create Pull Request

Create clean, consistent GitHub pull requests using the `gh` CLI, enforcing the repository's branch naming pattern and PR description requirements.

## Branch Naming Convention

Every PR branch **must** follow:

```text
feature/<xxxx>/<short-description>
```

- **`<xxxx>`**: A numerical identifier (`^[0-9]+$`), typically 4 digits:
  1. If the user supplied a numeric ID, use it as given (e.g. `0042` or `42`).
  2. Otherwise, if the PR implements a GitHub Issue / Story `#N`, use the issue number zero-padded to 4 digits (e.g. issue `#7` → `0007`, issue `#123` → `0123`, issue `#1024` → `1024`).
  3. Otherwise, derive the next sequential 4-digit numeric ID from existing PRs/issues (e.g. `gh issue list --state all --limit 1` / `gh pr list --state all --limit 1`, incrementing the highest number and padding to 4 digits, starting at `0001` if none exist), or ask the user if ambiguous.
- **`<short-description>`**: Concise lowercase kebab-case slug (`^[a-z0-9]+(-[a-z0-9]+)*$`, 2–5 words, e.g. `voting-card-deck`, `session-onboarding-docs`).

Regex for a valid branch name:

```text
^feature/[0-9]+/[a-z0-9]+(-[a-z0-9]+)*$
```

---

## Procedure

### 1. Resolve Base Branch, Preflight & Change Inspection

First resolve the target **`<base-branch>`** once and reuse it in every step below:
- Use the user-specified base branch if one was provided.
- Otherwise resolve the repository's default branch (e.g. `gh repo view --json defaultBranchRef -q .defaultBranchRef.name`, falling back to `main`).

Run read-only checks to understand the exact state of the repository:

```bash
git status -sb
git branch --show-current
git --no-pager diff --stat
gh --version && gh auth status
```

- Inspect both staged/unstaged changes and commits ahead of `origin/<base-branch>` (`git --no-pager log "origin/<base-branch>..HEAD" --oneline` and `git --no-pager diff "origin/<base-branch>...HEAD"`).
- Confirm there are actual changes to put in a PR; if nothing is changed or committed ahead of `<base-branch>`, inform the user and stop.
- Check for accidental files (e.g. secrets, scratch files, local `.backlog/` ticket files, or `transcripts/` artifacts).
- Per [AGENTS.md](../../../AGENTS.md), verify that `AGENTS.md` and relevant docs (`docs/development.md`, `README.md`) were updated if the PR introduces major relevant changes.

### 2. Ensure Correct Branch Name

- **Already on a valid `feature/<xxxx>/<short-description>` branch**: Keep using it (unless the user asks to rename).
- **Currently on `<base-branch>` (or the default branch)**:
  - Never push feature work directly to `<base-branch>`.
  - If changes are uncommitted, create and switch to the new branch:
    ```bash
    git checkout -b feature/<xxxx>/<short-description>
    ```
  - If commits were already made locally on `<base-branch>` ahead of `origin/<base-branch>`, create the feature branch at `HEAD` (`git checkout -b feature/<xxxx>/<short-description>`) and remind the user (or offer to reset local `<base-branch>` back to `origin/<base-branch>` after confirming).
- **Currently on a non-matching feature branch**:
  - Rename it with `git branch -m feature/<xxxx>/<short-description>` (only if it has not been shared/pushed under another PR; otherwise ask the user before renaming).

### 3. Commit & Push

- If there are uncommitted changes intended for the PR, stage and commit them with a clear, concise commit message.
- Push the branch to `origin` and set upstream tracking:
  ```bash
  git push -u origin feature/<xxxx>/<short-description>
  ```

### 4. Gather Verifications Already Run

Collect only verifications that were **actually executed against this branch** (in this session or confirmed by the user), such as:

- Commands, linters, link/diff checks, or automated tests run and their results.
- Browser / multi-tab manual checks performed against the app/backend (e.g. join/create room, vote/reveal/reset, host handoff, responsive layout).
- For documentation-only or non-code PRs, note the exact checks performed (e.g. `git diff` review, markdown link/path verification, `git status` check).

> **Important:** Never fabricate, assume, or check off verifications that were not actually run against the current branch state. If code changed after a check ran, re-run the verification or explicitly note that it has not yet been re-run.

### 5. Create the Pull Request

Use the `gh` CLI to open the PR targeting the `<base-branch>` resolved in Step 1:

```bash
gh pr create \
  --base "<base-branch>" \
  --head "feature/<xxxx>/<short-description>" \
  --title "<Short, clear PR title>" \
  --body "$(cat <<'EOF'
## What Was Implemented

<Short, clear description of what was implemented in this PR — 2–5 concise bullets or a brief paragraph.>

<!-- Include when linked to a GitHub issue: -->
<!-- Closes #<issue-number> -->

## Verifications Run

- [x] `<verification 1 actually run against this branch>` — <brief result>
- [x] `<verification 2 actually run against this branch>` — <brief result>
EOF
)"
```

### 6. Report Result

Return to the user:
- The PR URL and number
- The branch name (`feature/<xxxx>/<short-description>`) and base branch
- A brief confirmation of the summary and verifications included in the PR body
