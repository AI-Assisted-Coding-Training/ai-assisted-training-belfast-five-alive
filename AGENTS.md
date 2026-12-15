# Agent Instructions — Planning Poker Frontend

## Project Overview

This repository is the **static frontend** for **Planning Poker**, an agile estimation web app.

- **Backend**: External Node.js WebSocket service at `wss://planning-poker-backend-ymq7.onrender.com/ws` (in-memory, no persistence). Full protocol in [docs/api-contract.md](docs/api-contract.md).
- **Requirements / Scope**: Defined in GitHub Issues and Shared GitHub Project `#23` (`AI-Assisted-Coding-Training`, configured in [.backlog/config.json](.backlog/config.json)). Always check the relevant GitHub Issue(s) / acceptance criteria before implementing features.
- **Deployment**: GitHub Pages at `https://ai-assisted-coding-training.github.io/ai-assisted-training-belfast-five-alive/` (`build_type: "workflow"`, HTTPS enforced).
- **Detailed Guide**: See [docs/development.md](docs/development.md) for current repo status, backend integration gotchas, local preview/testing, and workflow details.

## Architecture

- Build the entire application as a single HTML file containing all HTML, CSS, and JavaScript.
- Do not use frameworks (such as React), build systems, bundlers, or preprocessors — use plain HTML, CSS, and vanilla JavaScript only.
- Use query parameters (`?room=...`) or hash fragments (`#...`) for room URLs — the app is served from a GitHub Pages sub-path without SPA server rewrites.
- **QR invites**: Generate locally from the same absolute, room-only URL as Copy invite link. Preserve the Pages path, clear the image on connection teardown and keep display-name confirmation on entry.
- **Accessibility**: Support 360px without horizontal scrolling, 44px minimum touch targets, visible keyboard focus, WCAG AA contrast and non-colour state cues. Keep live announcements concise and respect reduced motion for transitions as well as animations.

## Repository Map

| Path | Purpose |
|---|---|
| `index.html` | Single-file Madam Fibonacci app (room entry, `?room=` invites, private voting, host reveal/reset and handover, connection recovery, error alerts and live table with inline SVG avatars keyed by `user.id`; `<script id="planning-poker-core">` pure helpers + `<script id="planning-poker-app">` UI/WS controller) |
| `tests/` | Local test scripts (gitignored; kept out of the repository) |
| `.github/workflows/deploy-pages.yml` | GitHub Actions workflow deploying `index.html` to GitHub Pages on pushes to `main` |
| `AGENTS.md` | Session instructions loaded automatically for AI agents |
| `README.md` | Project overview and getting started |
| `docs/api-contract.md` | Authoritative backend WebSocket & `/health` contract |
| `docs/development.md` | Session onboarding, integration gotchas, deployment, and test checklist |
| `docs/meeting-summary.md` | Summary of the initial "Madam Fibonacci – Planning Poker" discovery meeting |
| `.backlog/config.json` | GitHub Project `#23` metadata (local ticket files in `.backlog/` are gitignored) |
| `transcripts/{in,out,archive}/` | Local transcript processing folders (contents gitignored) |
| `.agents/skills/` | Repo skills (`backlog-assistant`, `create-pull-request`, `implement`, `code-review`, `process-transcripts`, `grilling`) |

## Backend Contract Summary

Full details in [docs/api-contract.md](docs/api-contract.md). Key invariants:

- **Connect**: `wss://planning-poker-backend-ymq7.onrender.com/ws?room=<roomId>&name=<displayName>[&deck=<deckName>]`
  - `room`: `^[a-z0-9]{4,32}(-[a-z0-9]{4,32})*$` (≤ 128 chars); `name`: 1–32 trimmed chars; `deck`: optional, ≤ 32 trimmed chars (room creator wins).
  - HTTP upgrade rejects invalid params with `400`, full room with `403`.
- **Server → Client**: `welcome` (`userId`) always precedes `state` (full snapshot: `hostId`, `revealed`, optional `deck`, `users[]`, `votes`). Always **replace** state on `state`, never merge. `votes` is `null` until `revealed === true`.
- **Client → Server**: `vote` (`value` must be a **string**, 1–64 trimmed chars), `reveal` (host-only), `reset` (host-only). Closing the socket is the only way to leave.
- **Voting**: Card values are `"1"`, `"2"`, `"3"`, `"5"`, `"8"`, `"13"`, `"21"`, `"skip"`. Keep selection private to the connection. Use only `users[].hasVoted` for roster status and progress; Skip counts as voted. Lock on reveal and clear selection when the local user has not voted.
- **Host & Reconnect**: First joiner is host; on disconnect, oldest remaining `seq` is promoted. Unexpected disconnects retry with capped backoff; initial rejected upgrades return to entry (HTTP status is hidden). `clearConnection` clears participant state, including pending and confirmed votes. Reconnects are fresh joins, not host or vote restoration.
- **Host UI**: Derive the badge and host panel from every snapshot's `hostId`. Announce changes only within a connection. Hosts can reveal any unrevealed round, even with zero votes, and reset after any vote or reveal. Only show `votes[user.id]` after reveal, using `textContent` (`skip` → Skipped, missing → No vote).
- **Crystal balls**: Derive consensus from at least two matching Fibonacci scores with no differing score, ignoring Skip and missing votes. Animate seat reveals and the consensus burst only on a live `false` → `true` reveal transition, never on initial snapshots or with reduced motion.
- **Midnight Menagerie (#28)**: Keep the experiment decorative and the card-to-crystal comet local. Quiet mode, reduced motion and hidden tabs stop motion without affecting voting. Preserve the static illustration and controls when Canvas is unavailable.
- **Suggested estimate**: On each revealed snapshot, `summarizeVotes` counts current participants before trimming. Average numeric scores after dropping one low and one high only for 3+ scores. Snap to the nearest Fibonacci card (ties up). Clear the summary on reset or disconnect.
- **Auto-reveal**: Off by default and local to the current host connection. Keep it across round resets, never across handovers or reconnects. Use only `hasVoted` on the latest non-empty roster and cancel pending reveals if eligibility changes.
- **Health route**: `GET /health` sends **no CORS headers** — do not call it via cross-origin `fetch()` from the frontend.

## Repo Skills & Workflows

- **Implement Ticket (`implement`)**: End-to-end Story delivery via `gh` CLI — fetches the ticket, checks readiness and blocking dependencies, presents an AC-traceable development plan for user approval, creates a linked `feature/<000N>/<short-description>` branch (`gh issue develop`), updates GitHub Project `#23` (`Status: In progress`, `Assignees`), implements with durable tests where sensible, obtains a different-family subagent review ([Step 4.3](.agents/skills/implement/SKILL.md#43-independent-subagent-review-required)), verifies happy and edge/negative scenarios with evidence for user review, opens the PR via `create-pull-request` with `Closes #<N>`, and verifies Project `#23` `Linked pull requests` and status sync.
- **Code Review (`code-review`)**: [Read-only review](.agents/skills/code-review/SKILL.md) of correctness, parent epic intent and the visual quality of Madam Fibonacci. Look for rich graphics and purposeful animation while keeping voting fast, fair and accessible.
- **Backlog (`backlog-assistant`)**: Create/refine/break down/fetch Epics and Stories in GitHub Issues + Project `#23` via `gh` CLI (requires `gh auth refresh -s project`). Never commit local `.backlog/` ticket markdowns; always follow the skill's approval gate before GitHub writes.
- **Pull Requests (`create-pull-request`)**: Create GitHub PRs via `gh` CLI using branch pattern `feature/<xxxx>/<short-description>` (`<xxxx>` numeric ID) with a concise summary of what was implemented and a list of verifications already run against the branch.
- **Transcripts (`process-transcripts`)**: Summarise `.vtt`/`.docx`/`.txt` files placed in `transcripts/in/` into `transcripts/out/` and archive originals.
- **Design stress-testing (`grilling`)**: Structured Q&A rounds to settle open design decisions before implementation.

## Session Hygiene & Documentation Maintenance (Required)

- **Start of session**: Check `git status`, existing `index.html` (if present), and open GitHub Issues (`gh issue list`).
- **Keep instructions and docs current**: Every time you make major relevant changes, **update `AGENTS.md` and the relevant docs** ([docs/development.md](docs/development.md), [README.md](README.md), etc.) before finishing the task. Trigger an update whenever you:
  - Add, remove, or significantly restructure files (e.g. `index.html`, `.github/workflows/`, test files, or new docs).
  - Implement major features, architectural patterns, deck definitions, state/routing conventions, or accessibility/UI standards.
  - Change CI/CD, GitHub Pages deployment, local preview/testing workflows, or repo skills/tooling.
  - Uncover new backend integration constraints, edge cases, or workarounds.
- **Where updates go**: Keep `AGENTS.md` concise and high-signal for fast session startup; put deeper details in [docs/development.md](docs/development.md) (or a dedicated doc in `docs/` linked from `AGENTS.md`). Leave [docs/api-contract.md](docs/api-contract.md) untouched unless the external backend contract itself changes.

