# Planning Poker

A web application for agile estimation. Team members join a shared room, vote privately on a work item, reveal the votes together and agree on an estimate.

## Overview

- **Frontend** — this repository. A static web application, deployed to GitHub Pages.
- **Backend** — an existing service, maintained separately. The frontend talks to it over WebSocket as described in the [API contract](docs/api-contract.md).
- **Scope** — features, UI and behaviour are defined in the project backlog. Epics, stories and acceptance criteria are the source of truth for what the application does.

## Prerequisites

- Latest [VS Code](https://code.visualstudio.com/)
- GitHub Copilot licence and the GitHub Copilot Chat extension installed in VS Code
- Any modern web browser

Preflight check: Copilot Chat must reply to `Hello`.

## Getting started

1. Clone the repository.
2. Open it in VS Code.
3. Open Copilot Chat and start working with the agent.

## Project structure

| Path | Contents |
|---|---|
| `index.html` | Single-file Madam Fibonacci frontend with `?room=` invites, private Fibonacci and Skip voting, live progress, host-controlled reveal and reset, and automatic host handover notifications. Table seats show mystical avatars, names, badges and vote status, switching to individual results on reveal. |
| `.github/workflows/` | GitHub Actions workflow ([deploy-pages.yml](.github/workflows/deploy-pages.yml)) publishing `index.html` to GitHub Pages |
| `docs/` | Project documentation: [API contract](docs/api-contract.md), [development & session onboarding guide](docs/development.md), and [initial meeting summary](docs/meeting-summary.md) |
| `.agents/skills/` | Agent skills (`backlog-assistant`, `create-pull-request`, `implement`, `code-review`, `process-transcripts`, `grilling`) |
| `.backlog/` | Backlog project configuration ([config.json](.backlog/config.json)) and gitignored local ticket drafts |
| `transcripts/` | Local meeting transcript input, summaries, and archive folders (contents gitignored) |
| `AGENTS.md` | Instructions and quick context automatically loaded for AI agents |

## Invite someone by QR code

Anyone in a room can choose **Show QR code** beside **Copy invite link**. Scan it with a phone camera, open the link, enter or confirm your display name and select **Join room**. Choose **Hide QR code** when finished.

The browser generates the code locally. It contains only the room invite link, not names or votes. If scanning isn't available, share the link or room code instead.

## Mobile and keyboard access

The room works on screens as narrow as 360px. Use Tab and Shift+Tab to move between controls, Enter or Space to choose a card, and Space to toggle auto-reveal. A checkmark identifies your choice. At the table, an open circle means **Waiting** and a solid diamond means **Voted**. Screen readers receive room changes, results and updated suggestions without exposing anyone's vote before reveal.

## Midnight Menagerie (visual experiment)

The night sky moves behind the lobby and table. Look for the moths around the crystal and the jewelled spider on the frame. A comet follows each new card choice to your crystal **only in your tab**. Other players just see that you voted.

Select **Quiet mode** above the table or lobby to stop motion in that tab. It stays on through room changes until you reload. If your device requests reduced motion, the scene stays still automatically.

## Crystal ball reveal

Each seat's crystal ball glows when a vote is cast, including Skip. On manual or automatic reveal, a wave of light sweeps the table and the balls pop open to show each score, **Skipped** or **No vote**. If at least two people chose a score and all scores match, the sky turns gold and fireworks celebrate unanimous consensus. With motion off, results and the consensus message appear instantly.

## Suggested estimate

After reveal, everyone sees the vote counts and a suggested Fibonacci score. With three or more numeric votes, the app leaves out one lowest and one highest score before averaging. It rounds to the nearest card, choosing the higher card on a tie. Skips and non-voters don't affect the average. The suggestion updates if someone leaves. Your team can always agree on a different score.

## Auto-reveal

Hosts can turn on **Auto-reveal when everyone votes or skips**. After the last vote, the room waits briefly before revealing. If someone joins during that pause, the room waits for their vote too. **Reveal Votes** still works at any time before reveal.

Auto-reveal stays on across round resets. It starts off when you enter a room, reconnect or become host.

## Connection recovery

If you lose your connection, the room retries automatically. Choose **Reconnect now** to retry sooner or **Leave room** to stop. Rejoining starts a fresh session: previous votes and host status do not carry over. If you cannot join initially, check your connection and try again later; the room may be full or the service may still be starting.

## Deployment

The application is built as a static site and deployed to GitHub Pages via GitHub Actions:
`https://ai-assisted-coding-training.github.io/ai-assisted-training-belfast-five-alive/`

## How we work

- Build the entire application as a single HTML file containing all HTML, CSS, and JavaScript.
- Do not use frameworks (such as React), build systems, bundlers, or preprocessors — use plain HTML, CSS, and vanilla JavaScript only.
