---
title: "Madam Fibonacci – Planning Poker"
date: 2026-12-14T13:49:42Z
speakers: [Marek Kaluzny]
---

# Madam Fibonacci – Planning Poker

## Vision

A planning poker web app where a team estimates tickets together. It uses an existing backend and a playful "Madam Fibonacci" theme: a fortune teller reading crystal balls. The app runs the voting, reveals the votes and suggests an estimate. The team stays free to discuss the result and override it.

## Users and personas

- Scrum/agile team members who join a session and vote on tickets.
- Some team members may not have knowledge of a given ticket and need to skip it.

## Goals and desired outcomes

- Estimate tickets quickly with a time-boxed, fair vote.
- Provide an automatically calculated suggested estimate.
- Make it fun to use, with a strong theme and animations, while keeping it accessible.

## Proposed scope

- Create participants/users who can vote; each participant has a name and a randomly assigned avatar (animal icon set, or a theme-based avatar).
- Set up the tickets/topics to vote on. It is unclear whether tickets are pre-created as a list or switched one at a time.
- Show clearly which ticket is currently being voted on.
- Time-boxed voting: configurable timer, 30 seconds by default.
- Voting ends when the timer expires or when every participant has voted or skipped.
- Explicit "skip vote" option per ticket.
- Keep votes hidden until voting ends, then reveal all individual votes.
- Automatically calculate a suggested estimate by removing outliers (highest and lowest) and taking the closest Fibonacci value. This is a suggestion only; the team can override it.
- Fibonacci scale capped at 21 story points.
- Themed UI: each participant has a swirling crystal ball at the "table" that pops to reveal their points when voting finishes.
- Special "magic explosion" animation when everyone picks the same score.
- Voting history: browse previous estimations, e.g. past tables or crystal balls, to compare with similar tickets and possibly reuse an estimate.
- Produce a list of discussed features the API contract cannot support, and of any extra capabilities the API offers that weren't discussed.

## Out of scope

- Team velocity/capacity input with a warning when a story exceeds next-sprint capacity is a nice-to-have, not for the MVP. It would need backend support.

## Requirements and constraints

- Must use the existing backend; the API contract will be provided later as a separate artefact. Technical decisions on backend communication are deferred until then, so keep that layer open-ended.
- Deploy to GitHub as a static page.
- Responsive and usable on mobile phones; must not require large screens.
- Accessible, including for colour-blind users. This is the only non-functional requirement defined so far.

## Dependencies and assumptions

- Depends on the existing backend's API. No specification was available at the time of the meeting.
- Assumes the backend models something like a room with participants who can vote.
- Voting history and team velocity need to be persisted, which implies backend support.

## Risks and open questions

- Exact calculation method is unsettled: plain average, trimmed average (drop min/max), or median rounded to a Fibonacci value.
- Should tickets be pre-created as a list or entered and switched one at a time?
- How the app communicates with the backend, and its security, is unknown until the API contract is available.
- Avatars: animal icon set versus theme-based (sorcerer/crystal ball) characters; Monopoly-style tokens were mentioned but judged not to fit the theme.
- A "random lottery" feature (e.g. someone gets no tickets all afternoon) was floated but not agreed.
- What the voting history should look like is undecided.
- The transcript labels every utterance as one speaker, although several people (including Matt, who joined mid-call) took part, so individual attribution is not possible.
- The team planned to revisit and refine the requirements in a later session.
