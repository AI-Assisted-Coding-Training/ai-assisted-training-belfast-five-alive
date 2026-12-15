---
name: code-review
description: >-
  Review a Planning Poker story, branch, pull request or working-tree change for correctness, alignment with the parent epic, and the visual quality of the Madam Fibonacci experience. Use for read-only code reviews, including the independent review requested by the implement skill.
---

# Review a Planning Poker Change

Review the change as a teammate and as a player. **Stay read-only:** do not edit files, post comments, change GitHub state or delegate another review. Return findings to the requester.

## Establish intent and scope

1. Identify the review target and base branch. For a PR, inspect its description, linked issues and diff with `gh pr view` and `gh pr diff`. For local work, compare the branch with its merge base and check staged, unstaged and relevant new files. Read enough surrounding code to understand the behaviour.
2. Read the story's user goal, acceptance criteria, testing notes and exclusions **and the parent epic's goal and scope**. Use the supplied ticket context or `gh issue view <number> --json title,body,parent,url`, then read the parent issue. If context is missing, state what you could not assess rather than assuming alignment.
3. Describe the outcome the player should experience in one sentence. Check whether the implementation delivers that outcome in the wider estimation round, not just whether it satisfies each criterion in isolation. Flag conflicts with the epic explicitly; do not demand work assigned to a different story.

## Review the change

- **Correctness and scope:** Trace the happy path and the most plausible failure or boundary case for each changed behaviour. Look for regressions, missed criteria and unnecessary complexity. Check whether tests would catch the failures you identify. Follow [repository conventions](../../../AGENTS.md) and the [API contract](../../../docs/api-contract.md).
- **Fast, fair estimation:** For live room changes, consider the host and another participant. Check that vote values stay private until reveal, state snapshots replace stale state, and changes of host, disconnects or resets cannot leave misleading controls or results.
- **Visual ambition:** Aim for a beautiful, graphic-rich Planning Poker app with generous, purposeful animation. Look for a cohesive Madam Fibonacci world, not just functional controls. Consider illustrated avatars, swirling crystal balls, a satisfying reveal and a burst of magic for consensus where relevant. Identify specific moments where richer graphics or motion would make a player's action or the room's response clearer or more delightful.
- **Usability:** Make sure effects never delay voting, obscure scores, leak a vote or compete with the next action. Check small screens, keyboard focus, contrast, cues beyond colour and `prefers-reduced-motion`. A player who disables motion should get the same information and a polished result.
- **Evidence:** For visible changes, inspect the running UI or supplied visual evidence on desktop and mobile where available. Check transitions as well as resting states. Distinguish what you observed from what you inferred from code; a screenshot alone cannot establish animation quality. For non-visual changes, skip unrelated design checks.

## Report

1. **Findings first**, highest impact first. For each, cite `file:line`, the triggering scenario, expected versus actual behaviour, player impact and a concise fix or regression check. If none, say **No actionable findings**.
2. **Story and epic fit:** Give a brief verdict with evidence. Identify any unmet criterion or conflict with the epic's intent, even if the acceptance checklist passes.
3. **Visual polish:** Separate optional, concrete design suggestions from defects. Missing required visuals or inaccessible interactions are findings; personal taste and future-story effects are not blockers.
4. **Verification limits:** State what you inspected or ran and what remains unverified. Do not claim a pass for checks you could not perform.
