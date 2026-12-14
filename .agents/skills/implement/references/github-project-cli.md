# GitHub Issue & Project CLI Reference (`implement` Skill)

Verified `gh` CLI and GraphQL queries/mutations for ticket intake, readiness checks, linked branch creation, and Shared GitHub Project dashboard sync (`.backlog/config.json`, Project `#23`).

---

## Dashboard Field Behaviour Summary (GitHub Projects V2)

| Project Field | Auto-populated? | Action in `implement` |
|---|---|---|
| `Status` (`Todo` / `In progress` / `Done`) | Only on PR link / issue close workflows | Set to `In progress` in Step 3 right after plan approval (add issue to Project first if missing); verify still `In progress` after PR creation. Do **not** set `Done` until merged. |
| `Assignees` | Derived from GitHub Issue assignees | Run `gh issue edit <N> --add-assignee @me` in Step 3 if unassigned. |
| `Linked pull requests` | Derived read-only field (populated from `Closes #<N>` targeting default branch or linked branch via `gh issue develop`) | Create linked branch via `gh issue develop` in Step 3, include uncommented `Closes #<N>` in PR body in Step 6, and verify populated via GraphQL after PR creation. |
| `IssueType` (`Epic` / `Story`) | Set when ticket is created (`backlog-assistant`) | Preserve existing value; set to `Story` only if adding an unattached Story to Project `#23`. |
| `Reviewers` | Derived from PR requested reviewers | Add via `gh pr edit <PR> --add-reviewer <login>` only when specified by the user. |
| `Parent issue` & `Sub-issues progress` | Derived from native GitHub sub-issues | No manual action needed. |

---

## 1. Fetch Full Ticket Metadata, Blockers & Project Fields (Step 1.3)

```bash
gh api graphql -H "GraphQL-Features: sub_issues" \
  -f owner="<OWNER>" -f name="<REPO>" -F number=<NUMBER> -f query='
query($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) {
    issue(number: $number) {
      id
      number
      title
      body
      url
      state
      assignees(first: 10) { nodes { login } }
      parent { number title state }
      subIssues(first: 50) { nodes { number title state } }
      blockedBy(first: 20) { nodes { number title state url } }
      projectItems(first: 5) {
        nodes {
          id
          project { id number title }
          fieldValues(first: 15) {
            nodes {
              ... on ProjectV2ItemFieldSingleSelectValue {
                name
                field { ... on ProjectV2FieldCommon { name } }
              }
              ... on ProjectV2ItemFieldPullRequestValue {
                field { ... on ProjectV2FieldCommon { name } }
                pullRequests(first: 5) { nodes { number url } }
              }
            }
          }
        }
      }
    }
  }
}'
```

*(If `projectItems` fails due to a missing `project` token scope, fall back to `gh issue view <NUMBER> --repo <OWNER/REPO> --json id,number,title,body,url,state,assignees` and query `parent`/`subIssues`/`blockedBy` without `projectItems`.)*

---

## 2. Create Linked Feature Branch & Assign Issue (Step 3)

### Create a GitHub-linked branch (preferred)

```bash
gh issue develop <NUMBER> \
  --repo <OWNER/REPO> \
  --base "<base-branch>" \
  --name "feature/<000N>/<short-description>" \
  --checkout
```

Fallback if `gh issue develop` fails or a local-only branch is needed:

```bash
git checkout -b feature/<000N>/<short-description> origin/<base-branch>
```

### Assign the issue to yourself (if unassigned)

```bash
gh issue edit <NUMBER> --repo <OWNER/REPO> --add-assignee @me
```

---

## 3. Update GitHub Project `#23` Status (Step 3.2)

### Resolve Project ID, `Status` options & `IssueType` options

```bash
gh api graphql -f org="<ORG>" -F number=<PROJECT_NUMBER> -f query='
query($org: String!, $number: Int!) {
  organization(login: $org) {
    projectV2(number: $number) {
      id
      statusField: field(name: "Status") {
        ... on ProjectV2SingleSelectField {
          id
          name
          options { id name }
        }
      }
      issueTypeField: field(name: "IssueType") {
        ... on ProjectV2SingleSelectField {
          id
          name
          options { id name }
        }
      }
    }
  }
}'
```

### Add the issue to Project `#23` (only if missing from `projectItems`)

```bash
gh api graphql -f projectId="<PROJECT_ID>" -f contentId="<ISSUE_NODE_ID>" -f query='
mutation($projectId: ID!, $contentId: ID!) {
  addProjectV2ItemById(input: { projectId: $projectId, contentId: $contentId }) {
    item { id }
  }
}'
```

### Update a single-select field (`Status = In progress`, or `IssueType = Story` if newly added)

```bash
gh api graphql \
  -f projectId="<PROJECT_ID>" \
  -f itemId="<ITEM_ID>" \
  -f fieldId="<FIELD_ID>" \
  -f optionId="<OPTION_ID>" -f query='
mutation($projectId: ID!, $itemId: ID!, $fieldId: ID!, $optionId: String!) {
  updateProjectV2ItemFieldValue(input: {
    projectId: $projectId
    itemId: $itemId
    fieldId: $fieldId
    value: { singleSelectOptionId: $optionId }
  }) {
    projectV2Item { id }
  }
}'
```

---

## 4. Verify Dashboard Fields After PR Creation (Step 6)

```bash
gh api graphql -f owner="<OWNER>" -f name="<REPO>" -F number=<NUMBER> -f query='
query($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) {
    issue(number: $number) {
      assignees(first: 10) { nodes { login } }
      closedByPullRequestsReferences(first: 10) { nodes { number url state } }
      projectItems(first: 5) {
        nodes {
          id
          project { number }
          fieldValues(first: 15) {
            nodes {
              ... on ProjectV2ItemFieldSingleSelectValue {
                name
                field { ... on ProjectV2FieldCommon { name } }
              }
              ... on ProjectV2ItemFieldPullRequestValue {
                field { ... on ProjectV2FieldCommon { name } }
                pullRequests(first: 10) { nodes { number url } }
              }
              ... on ProjectV2ItemFieldUserValue {
                field { ... on ProjectV2FieldCommon { name } }
                users(first: 10) { nodes { login } }
              }
            }
          }
        }
      }
    }
  }
}'
```

### Remediation if a field did not populate

- **Missing from `Linked pull requests`**: Ensure the PR body contains an uncommented `Closes #<NUMBER>` line (`gh pr edit <PR_NUMBER> --repo <OWNER/REPO> --body ...`) and re-run the query above. If the PR targets a non-default base branch and was not created from a `gh issue develop` branch, note clearly to the user that GitHub requires linking it in the issue/PR **Development** panel.
- **`Status` still `Todo`**: Run the single-select mutation in Section 3 with the `In progress` option ID.
- **`Assignees` empty**: Run `gh issue edit <NUMBER> --repo <OWNER/REPO> --add-assignee @me`.
