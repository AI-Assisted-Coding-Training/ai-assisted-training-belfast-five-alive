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
| `index.html` | Single-file static Planning Poker frontend (room creation/joining via `?room=` links and live participant roster) |
| `tests/` | Zero-dependency Node.js unit tests (`node --test tests/room-core.test.mjs`) for core logic in `index.html` |
| `.github/workflows/` | GitHub Actions workflow ([deploy-pages.yml](.github/workflows/deploy-pages.yml)) publishing `index.html` to GitHub Pages |
| `docs/` | Project documentation: [API contract](docs/api-contract.md), [development & session onboarding guide](docs/development.md), and [initial meeting summary](docs/meeting-summary.md) |
| `.agents/skills/` | Agent skills (`backlog-assistant`, `create-pull-request`, `implement`, `process-transcripts`, `grilling`) |
| `.backlog/` | Backlog project configuration ([config.json](.backlog/config.json)) and gitignored local ticket drafts |
| `transcripts/` | Local meeting transcript input, summaries, and archive folders (contents gitignored) |
| `AGENTS.md` | Instructions and quick context automatically loaded for AI agents |

## Deployment

The application is built as a static site and deployed to GitHub Pages via GitHub Actions:
`https://ai-assisted-coding-training.github.io/ai-assisted-training-belfast-five-alive/`

## How we work

- Build the entire application as a single HTML file containing all HTML, CSS, and JavaScript.
- Do not use frameworks (such as React), build systems, bundlers, or preprocessors — use plain HTML, CSS, and vanilla JavaScript only.
