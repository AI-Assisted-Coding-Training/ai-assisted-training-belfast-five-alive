# Development & Session Onboarding Guide

This guide supplements [AGENTS.md](../AGENTS.md) and [docs/api-contract.md](./api-contract.md) so new coding sessions can pick up tasks quickly without re-discovering repository state, integration edge cases, or workflows.

> **Maintainers & AI agents:** Update [AGENTS.md](../AGENTS.md), this guide, and [README.md](../README.md) whenever major relevant changes land (new files/workflows, major features, architectural/routing conventions, deployment or testing changes, or newly discovered backend gotchas).

## 1. Current Repository State

Room entry (`#5`), private voting (`#6`), reveal/reset (`#7`), host handover (`#8`), suggested estimate (`#9`), auto-reveal (`#10`), the Madam Fibonacci table (`#11`), crystal ball reveals (`#12`), connection recovery (`#13`), mobile accessibility (`#14`) and QR invites (`#29`):

- **Application code**: `index.html` hosts the live single-file WebSocket Planning Poker frontend (plain HTML, CSS, vanilla JS). Internally it separates pure helpers (`<script id="planning-poker-core">`, exposed as `window.PlanningPokerCore`) from DOM and WebSocket wiring (`<script id="planning-poker-app">`).
  - **Implemented**: Entry screen (create new room / join existing room), trimmed 1–32 char display name validation with `localStorage` persistence (`planningPoker.displayName`), auto-lowercased room code validation, `?room=<roomId>` URL sync relative to current path, connecting feedback with cancel, live WebSocket participant roster (`deck=fibonacci`, wholesale `state` replacement, `"You"` badge, deterministic fun adjective disambiguation for duplicate names), copy invite link with fallback, and clean leave-room disconnect.
  - **QR invites**: Copy and QR sharing use the current origin and path with only `?room=<roomId>`. `buildInviteQr` encodes the URL on demand as a QR Model 2 grid (byte mode, level M, versions 3–11, up to 251 bytes). Render it as a high-contrast inline SVG with a four-module quiet zone. On unsupported or oversized links, keep copy and manual entry available. Clear the QR on teardown, not on voting updates.
  - **Private voting**: Select 1, 2, 3, 5, 8, 13, 21 or Skip to send a string vote immediately. Changing cards replaces the vote; selecting the same card does not retract it. Only the current tab highlights its selection. Each snapshot supplies the Voted/Waiting labels and `X of Y voted` count, with Skip indistinguishable from a score. Reveal or a lock error disables the deck. A reset clears the selection and re-enables voting.
  - **Table**: The participant list wraps seats on either side of a decorative table. Keep seats mounted by user ID across snapshots so other votes and roster changes don't restart animations. `participantAvatar(userId)` chooses an inline SVG motif and accent using the existing ID hash, independent of seat order or display name. Motifs can repeat; duplicate-name tags still distinguish people. A reconnect creates a new ID and can change the avatar.
  - **Crystal balls and consensus**: Before reveal, each seat's glow and swirl depend only on `hasVoted`. `unanimousScore` requires at least two numeric votes, all for the exact same Fibonacci card, before any trimming. Skip and absent votes don't count. Only a live `false` → `true` transition triggers the pop and star burst. Late joins and roster changes show current results without replay. Reset and connection teardown clear effects; reduced motion keeps labels and the callout without animation.
  - **Midnight Menagerie (#28, standalone experiment)**: Inline SVG and CSS draw the moonlit landscape, oracle, moths and spider. One capped animation loop paints the stars and the short consensus fireworks on non-interactive canvases. No assets or extra libraries are fetched. A successful local vote send launches the comet; never infer another player's selection from a snapshot. A live reveal starts a wave, with a golden sky and fireworks only on consensus. `syncMotion` combines a page-local Quiet mode checkbox with the system motion preference and tab visibility. Do not replay missed events on resume. If a canvas context is unavailable, keep the illustrated scene and voting usable.
  - **Reveal and reset**: Hosts can reveal at any time before reveal and reset after a vote (including Skip) or reveal. Other participants see which host action they are waiting for. The buttons send `reveal` or `reset` without changing the local round. The next full snapshot drives the controls, deck and seats. Only revealed seats display `votes[user.id]` as text, with `skip` shown as Skipped and an absent vote as No vote. The summary distinguishes no votes at all from votes with no numeric scores.
  - **Host handover**: Every snapshot updates the Host badge and host-only panel. A change of `hostId` within the same connection triggers a six-second polite announcement using the roster's disambiguated label. The initial snapshot, including after rejoining, never triggers a handover.
  - **Connection recovery**: Automatic and manual reconnect, fresh-join notice and dismissible in-room error alerts. Disconnected rooms clear round controls and messages until the new snapshot arrives.
  - **Suggested estimate**: `PlanningPokerCore.summarizeVotes(users, votes)` uses only current participant IDs on each revealed snapshot. Count complete decimal scores (including off-deck values) before trimming. Skipped, No vote and Other (unrecognised strings) never enter the mean. With 3+ scores, drop one minimum and one maximum, even on ties. Round the mean to the nearest Fibonacci card, breaking midpoint ties upward. No numeric votes means no estimate. Never retain the summary across resets or disconnects.
  - **Auto-reveal**: The host's local checkbox defaults to off. When enabled, a non-empty, fully voted roster schedules one `reveal` after 650 ms, even if the last non-voter left or the host enabled it after voting finished. Check the latest snapshot again before sending. A waiting participant, manual action, revealed round or switching off cancels the timer. Reset preserves the setting; host changes and disconnects clear it. The server still controls when results appear.
  - **Accessibility**: The deck starts at four columns and expands to eight above 600px. The whole auto-reveal label is a touch target. Waiting and Voted use different shapes alongside text; selection uses a checkmark. Keep the full breakdown readable on demand, but announce only the reveal and subsequent changes to the suggestion. Use the departing participant's previous label and the joining participant's new label for duplicate names.
- **Local tests**: `tests/` is gitignored so ad-hoc or local Node/browser test scripts can live under `tests/` without being committed to the repository.
- **CI / Deployment workflow**: `.github/workflows/deploy-pages.yml` uses a two-job (`build` → `deploy`) GitHub Pages workflow with Node 24-native actions, staging only `index.html` (plus `.nojekyll`) into `_site/` on pushes to `main` (or manual `workflow_dispatch`).
- **Backlog**: Managed in GitHub Issues for `AI-Assisted-Coding-Training/ai-assisted-training-belfast-five-alive` and Shared GitHub Project `#23` ("Planning Poker").
- **Live URLs**:
  - Frontend (GitHub Pages): `https://ai-assisted-coding-training.github.io/ai-assisted-training-belfast-five-alive/`
  - Backend WebSocket: `wss://planning-poker-backend-ymq7.onrender.com/ws`
  - Backend health check: `https://planning-poker-backend-ymq7.onrender.com/health` (direct browser/probe only — no CORS headers)

### Fast Session Startup Commands

```bash
git status -s
gh issue list --state open --limit 30
gh pr list --state open --limit 20
```

To inspect or update Shared GitHub Project `#23` (used by `backlog-assistant`), ensure `gh` has the `project` scope:

```bash
gh auth status
# If project scope is missing:
gh auth refresh -s project
```

---

## 2. Single-File Frontend Guidelines

All frontend code must live in a single HTML file (`index.html`) with **zero frameworks, bundlers, build tools, or preprocessors**.

Recommended internal structure inside `index.html` as features grow:

1. **HTML**: Semantic landmarks (`<header>`, `<main>`, ARIA live regions for status/errors/vote reveals), views toggled cleanly (e.g. join/create view vs. room view).
2. **CSS (`<style>`)**: CSS custom properties for theme tokens, mobile-first responsive layout, clear focus-visible styles for keyboard accessibility, and clean card/table states (unvoted, voted, revealed, host badge, disconnected banner).
3. **JavaScript (`<script>`)**: Keep concerns cleanly separated into well-named sections or an IIFE:
   - **Config & Constants**: WebSocket endpoint, deck definitions, reconnect backoff parameters, validation regexes.
   - **State**: Single in-memory state object (`userId`, `roomId`, `displayName`, `connectionStatus`, `roomState`, `selectedVote`, `lastError`).
   - **URL / Room Helpers**: Generate valid room slugs (`^[a-z0-9]{4,32}(-[a-z0-9]{4,32})*$`), read/write room ID via `?room=<id>` or `#<id>` (avoid path-based routing because GitHub Pages serves under `/ai-assisted-training-belfast-five-alive/` without SPA rewrites), and build shareable invite URLs relative to `window.location`.
   - **WebSocket Client**: Connection lifecycle, message parsing, reconnect loop with backoff, and clean teardown on intentional leave.
   - **Rendering**: Pure/predictable DOM updates driven by state snapshots; escape or use `textContent` (never `innerHTML` with user-supplied `name` or `value` strings) to prevent XSS.

---

## 3. Backend Integration Cheat Sheet & Gotchas

Always treat [docs/api-contract.md](./api-contract.md) as the source of truth. Key frontend pitfalls to avoid:

| Area | Rule / Gotcha |
|---|---|
| **Room ID validation** | Must match `^[a-z0-9]{4,32}(-[a-z0-9]{4,32})*$` and total length ≤ 128. Invalid values fail the WS upgrade with HTTP `400`. |
| **Display name** | 1–32 chars after trim. **Names are not unique** in a room — key UI elements by `user.id`, and disambiguate duplicate names if needed. |
| **Deck parameter** | Optional, ≤ 32 chars after trim. Only the **room-creating** connection sets `deck`; joiners' `deck` param is ignored. When omitted by the creator, `state.deck` is **absent** (not `null`), so provide a sensible frontend fallback. |
| **Vote payload type** | `vote.value` **must be a JSON string** (1–64 trimmed chars), e.g. `"5"`, never number `5`. Server returns `value` verbatim without trimming. |
| **State replacement** | Every `state` message is a **full snapshot**. Replace local room state wholesale — do not diff-merge stale users or votes. |
| **Pre-reveal privacy** | While `revealed === false`, `state.votes` is `null`; use `users[].hasVoted` for voted indicators. Track the local user's own selected card in client state so they can see/change their choice before reveal. |
| **Host authority** | Host is `state.hostId === myUserId` and can change mid-session when a host disconnects. Hide/disable Reveal & Reset for non-hosts, and still surface server `error` messages cleanly. |
| **Reset edge case** | Sending `reset` when already unrevealed with zero votes returns error `"Votes are already reset"`. Disable Reset when `!state.revealed && !state.users.some(u => u.hasVoted)`. |
| **Reveal with 0 votes** | Allowed by the backend; `state.votes` becomes `{}`. Handle empty vote summaries without `NaN`/divide-by-zero. |
| **No reconnect resume** | Reconnecting assigns a **new `userId`**, new `seq` (back of host queue), and clears the previous vote. Do not assume a reconnected host keeps host status. |
| **Render spin-down & `1001`** | Backend is hosted on Render and may cold-start or restart with WS close code `1001` (`"server_shutdown"`). Show clear connecting/reconnecting feedback and retry with backoff. |
| **`GET /health` has no CORS** | Do **not** `fetch()` `/health` from browser JS — CORS will block it. Rely on WebSocket connection state instead. |
| **No `leave` message** | Leaving a room is simply closing the WebSocket (`ws.close()`). Suppress auto-reconnect when the user intentionally leaves. During live checks, other tabs sometimes received the departure snapshot about 10 seconds later. Keep the roster and vote count in sync with the latest snapshot rather than guessing when a participant left. |
| **XSS safety & Render WAF** | Both `users[].name` and `votes[id]` are arbitrary user strings — always render via `textContent`, never `innerHTML`. Note that Render's edge proxy/WAF rejects WS upgrades with HTTP `403` if `name` contains common XSS event-handler patterns (e.g. `<img src=x onerror=...>`), while HTML tags such as `<b>Bob</b>` pass through; handle failed handshakes gracefully and still rely on `textContent`. |

---

### Connection lifecycle

`connectionStatus` is separate from the visible view (`phase`). A first join goes from `idle` to `connecting`; only a `welcome` followed by a `state` snapshot establishes `connected`. A rejected initial upgrade returns to entry without retries and retains the code and name. Browsers hide the HTTP status, so the UI cannot confirm capacity or distinguish HTTP 400/403 from network failures. Validate inputs before opening a socket.

An unexpected close after opening (including 1001, 1006 and 1011) or going offline in a live room clears stale participant data and keeps the room view. `disconnected` waits for a jittered retry (roughly 1, 2, 4, 8, then 15 seconds); **Reconnect now** replaces that timer. `reconnecting` waits for the new welcome and snapshot before resetting backoff. Each attempt has a 60-second timeout. Leave, Cancel and page exit invalidate old callbacks and cancel timers. `clearConnection` discards pending and confirmed votes. Cards stay disabled until the new snapshot determines whether voting is open.

Server `error` messages are plain text in a dismissible alert, not transport failures. They expire after 10 seconds unless Dismiss has focus.

## 4. Deployment (GitHub Pages)

Repository GitHub Pages settings:

- **URL**: `https://ai-assisted-coding-training.github.io/ai-assisted-training-belfast-five-alive/`
- **Build type**: `workflow` (GitHub Actions)
- **HTTPS**: Enforced (required for clean `wss://` usage and Clipboard API for copying invite links)

Deployment is automated by [.github/workflows/deploy-pages.yml](../.github/workflows/deploy-pages.yml), triggered on pushes to `main` (and manual `workflow_dispatch`). It separates `build` and `deploy` (`needs: build`) to avoid same-job artifact-indexing races, using Node 24-native actions: `actions/checkout@v7`, `actions/configure-pages@v6`, staging only `index.html` and `.nojekyll` into `_site/`, `actions/upload-pages-artifact@v5` (`include-hidden-files: true`), and `actions/deploy-pages@v5` with `pages: write` and `id-token: write` permissions.

---

## 5. Workflows & Repository Skills

Six project skills live under `.agents/skills/`:

1. **`implement`** (`.agents/skills/implement/SKILL.md`):
   - Implements a GitHub Story end-to-end: fetches the ticket via `gh` CLI, checks readiness and blocking dependencies (`## Dependencies` `Blocked by #<N>` and native `blockedBy`), presents an AC-traceable development plan for user approval, creates a linked `feature/<000N>/<short-description>` branch (`gh issue develop`) and updates Project `#23` (`Status: In progress`, issue assignee), implements with durable tests (e.g. under `tests/`) where sensible, runs happy-path and edge/negative verifications with concrete evidence for user review, delegates PR creation to `create-pull-request` with an uncommented `Closes #<N>`, and verifies Project `#23` `Linked pull requests`, `Assignees`, and `Status` fields.
   - Before final verification and user review, a read-only `code-review` subagent reviews the implementation. [Step 4.3](../.agents/skills/implement/SKILL.md#43-independent-subagent-review-required) uses Astra 6.3 (medium) by default or Gemini Neon (high) when Astra implemented the ticket. The user receives the findings and fixes alongside verification evidence and still approves PR creation.
2. **`backlog-assistant`** (`.agents/skills/backlog-assistant/SKILL.md`):
   - Create/refine Epics and Stories, break Epics into INVEST Draft Stories, and fetch/sync tickets with GitHub Issues & Project `#23`.
   - Local ticket markdowns belong in `.backlog/` (gitignored; only `.backlog/config.json` is tracked).
   - Never writes to GitHub without explicit user `approve`.
3. **`create-pull-request`** (`.agents/skills/create-pull-request/SKILL.md`):
   - Creates GitHub PRs via `gh` CLI using the branch naming convention `feature/<xxxx>/<short-description>` (where `<xxxx>` is a numerical identifier).
   - Formats the PR body with a short description of what was implemented and a factual list of verifications already run against the branch.
4. **`process-transcripts`** (`.agents/skills/process-transcripts/SKILL.md`):
   - Converts `.vtt`, `.docx`, or `.txt` files in `transcripts/in/` into summaries in `transcripts/out/` and archives originals to `transcripts/archive/`.
   - All contents of `transcripts/*/` are gitignored (only `.gitkeep` files are tracked).
5. **`grilling`** (`.agents/skills/grilling/SKILL.md`):
   - Runs structured design-tree interview rounds to stress-test requirements or design choices before coding.
6. **[`code-review`](../.agents/skills/code-review/SKILL.md)**:
   - Reviews a story, branch, PR or local change without editing it. Use it directly or as the independent reviewer in `implement`.
   - Checks the story against its parent epic and the goal of a visually rich Madam Fibonacci experience. Reports concrete defects separately from suggestions for more expressive graphics and animation, with attention to mobile layouts, accessibility and reduced motion.

---

## 6. Local Preview & Verification Checklist

Because there is no build step, preview locally by serving the repo root over loopback-only HTTP (preferred over `file://` so URL query params, Clipboard API, and browser security policies behave realistically, while `--bind 127.0.0.1` avoids exposing gitignored `transcripts/`, `tests/`, or `.backlog/` files on the local network):

```bash
python3 -m http.server 8000 --bind 127.0.0.1
# Open http://127.0.0.1:8000/
```

When validating frontend changes, verify with **at least two browser tabs/windows** against the live backend:

- [ ] **Create & Join**: Create room, copy/open invite link in second tab, verify both participants appear and first tab is host.
- [ ] **QR invites**: Show and hide by keyboard as host and guest. Independently decode the displayed code at 360px with short and 128-character room IDs, including after switching rooms. Check the Pages path, absence of extra query parameters and fragment, name confirmation, roster sync and failed-join guidance. Try a URL longer than 251 bytes to check the sharing fallback. For a real phone scan use a device-reachable deployment, not a loopback URL; don't expose the repository server to the network.
- [ ] **Table**: Compare each user's motif and accent across tabs before and after roster changes. Check the Host and You badges, duplicate names and wrapping of 32-character names with 1, 4–6 and 20+ seats. Verify there are no external image or font requests.
- [ ] **Voting**: Try every card, including numeric → Skip → numeric. Check the outgoing `value` is a string, only the local card is pressed, and the other tab sees Voted without the choice. Confirm the count changes on first votes, joins and departures but not replacements.
- [ ] **Reveal & Lock**: Click Reveal Votes with a score, Skip and a non-voter. Check the score, Skipped and No vote on every tab. All eight cards should stay visible but disabled, including for a new joiner. Check Reveal is disabled, non-hosts are waiting for reset, and closing a tab removes that seat and result. Repeat with zero votes and check the no-votes notice.
- [ ] **Crystal balls**: Confirm Waiting is still and Voted swirls equally for scores and Skip. Reveal two matching scores with a Skip and a non-voter: all seats pop, with one star burst and a consensus callout. Join another tab and check there is no replay. Differing scores, one score and no scores must not celebrate. Reset or leave mid-burst and check immediate cleanup. Repeat with reduced motion: no swirl, pop or burst, with all results still readable.
- [ ] **Midnight Menagerie**: Check the moving sky, moths and spider in the lobby and room. Hover or focus cards, then switch between a score and Skip. Only the voting tab should see a comet. Check the reveal wave, gold sky and fireworks on consensus. Toggle Quiet mode during the show and verify the other tab is unaffected. Switch tabs or change the system motion preference; check animation work stops and no old effects replay. Repeat on a narrow screen and with Canvas disabled.
- [ ] **Suggestion**: Check both tabs show nothing before reveal. Reveal `3, 5` (suggest `5`, no trim), then try `2, 2, 8, 8` (trim one of each, suggest `5`, show both counts as two). Close an `8` tab and expect `2`. Reveal only Skips and non-voters and check their counts and the no-estimate message.
- [ ] **Reset**: Check Reset Round is disabled on a fresh room. Click it after a single vote and again after reveal. Check all participants are Waiting, progress is zero, results and notices are gone, and the enabled deck has no selection.
- [ ] **Auto-reveal**: Only the host sees the initially unchecked control. Try a final Skip, enabling after all votes, a late join during the delay, the last waiting voter leaving, switching off and manual reveal during the delay. Check for one reveal across tabs, no early results, retention across resets and an unchecked control on promotion or reconnect.
- [ ] **Host Handoff**: Join as A, B and C in order. Verify only A sees the host panel. Leave or close A; B sees “You are now the host” and the panel without a reload. C sees B's roster label in the banner and the Host badge moves to B. Rejoin A and confirm B remains host and A sees no handover banner. Repeat with duplicate names. Verify permission errors appear in the room alert without ending the session.
- [ ] **Recovery**: Toggle one tab offline and online; check for a fresh ID, correct roster and recovery notice. Test **Reconnect now** and leaving during backoff. Simulate restart, failed upgrade and active-session error messages locally; verify no retry on first rejection and no disconnect on an alert.
- [ ] **Edge Cases**: Duplicate display names, reveal with 0 votes, long names (32 chars), special characters in names (XSS check), disconnect/reconnect feedback.
- [ ] **Responsive**: Check 360×800, 390×844, 768×1024 and 1440×900 with 1, 4 and 10+ participants, long names and a 128-character room code. No horizontal scrolling, including banners and revealed results. Measure at least 44×44 CSS pixels for each touch target.
- [ ] **Visual access**: Check contrast (4.5:1 ordinary text, 3:1 large text and essential UI boundaries), labels and landmarks. Simulate protanopia, deuteranopia, tritanopia and achromatopsia. Verify states remain distinct with reduced motion, including input/button transitions.
- [ ] **Keyboard & announcements**: Use Tab, Shift+Tab, Enter and Space to create, copy, join, change votes, reveal, reset and leave. Check visible focus, including when a focused control becomes disabled. Check polite join/leave, handover, reveal and updated estimate announcements, no repeated suggestion on unchanged snapshots, and alert messages for errors.
