# Issue tracker: GitHub

Issues and specs for this repo live as GitHub issues. Use the `gh` CLI for all operations.

## Conventions

- **Create an issue**: `gh issue create --title "..." --body "..."`. Use a heredoc for multi-line bodies.
- **Read an issue**: `gh issue view <number> --json number,title,body,labels,comments`.
- **List issues**: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'` with appropriate `--label` and `--state` filters.
- **Make an issue a sub-issue of a parent**: `gh issue create --parent <parent> ...`, or `gh issue edit <parent> --add-sub-issue <child>` afterwards (`gh` 2.94+). Older `gh`: `gh api --method POST repos/<owner>/<repo>/issues/<parent>/sub_issues -F sub_issue_id=<child-db-id>` (database id, as in **Blocking** below). Without sub-issues, put `Part of #<parent>` at the top of the child body.
- **Blocking**: GitHub's **native issue dependencies**, the canonical, UI-visible representation. Add an edge with `gh issue create --blocked-by <n>,<n> ...` or `gh issue edit <child> --add-blocked-by <blocker>` (`gh` 2.94+). Older `gh`: `gh api --method POST repos/<owner>/<repo>/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>`, where `<blocker-db-id>` is the blocker's numeric **database id** (`gh api repos/<owner>/<repo>/issues/<n> --jq .id`, _not_ the `#number` or `node_id`). Where dependencies aren't available, fall back to a `Blocked by: #<n>, #<n>` line at the top of the child body. A ticket is unblocked when every blocker is closed.
- **Count open blockers**: `gh api repos/<owner>/<repo>/issues/<n> --jq .issue_dependencies_summary.blocked_by` (open blockers only; 0 means startable). `gh issue view <n> --json blockedBy` also lists closed blockers, so filter it: `--jq '[.blockedBy.nodes[] | select(.state == "OPEN")] | length'`.
- **Comment on an issue**: `gh issue comment <number> --body "..."`
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- **Close**: post the explanation with `gh issue comment <number> --body "..."`, then `gh issue close <number>`. On an already-closed issue, `gh issue close --comment` drops the comment and still exits 0.

Infer the repo from `git remote -v`; `gh` does this automatically when run inside a clone.

File issues only into the user's own repo. Never file into `mattpocock/skills` (the repo these skills come from) unless the user owns it. In a fork, `gh` can default to the upstream parent, so before the first `gh issue create` of a session, check the target with `gh repo view --json nameWithOwner` and confirm it with the user if it is not their repo.

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests; `/triage` reads this flag.)_

When set to `yes`, PRs run through the same labels and states as issues, using the `gh pr` equivalents:

- **Read a PR**: `gh pr view <number>`, then `gh pr view <number> --comments` (off a TTY, `--comments` prints only the comments, not the body), and `gh pr diff <number>` for the diff.
- **List external PRs for triage**: `gh api --paginate 'repos/{owner}/{repo}/pulls?state=open' --jq '.[] | select(.author_association | IN("OWNER","MEMBER","COLLABORATOR") | not) | {number, title, author: .user.login, author_association, labels: [.labels[].name]}'`.
- **Comment / label / close**: `gh pr comment`, `gh pr edit --add-label`/`--remove-label`, `gh pr close`.

GitHub shares one number space across issues and PRs, so a bare `#42` may be either: resolve with `gh pr view 42` and fall back to `gh issue view 42`.

## When a skill says "publish to the issue tracker"

Create a GitHub issue.

## Ticket body

A ticket that `/to-tickets` publishes carries two more sections after **Acceptance criteria**, so the session that implements it reads no other ticket to learn its bounds:

- **`## Seams`**: the public interfaces its tests go through, one line each with what a test there catches. These are the pre-agreed seams for `/tdd`.
- **`## Owned elsewhere`**: work a reader would expect in this ticket that another ticket owns, one line each as `<what> → #<n>`. Omit the section when there is none.

## When a skill says "fetch the relevant ticket"

Read it as in **Read an issue** above.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: a single issue labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body. `gh issue create --label wayfinder:map`.
- **Child ticket**: an issue linked to the map as a GitHub sub-issue (see **Make an issue a sub-issue of a parent**). Where sub-issues aren't enabled, add the child to a task list in the map body and put `Part of #<map>` at the top of the child body. Labels: `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`). Once claimed, the ticket is assigned to the driving dev.
- **Blocking**: see **Blocking** under Conventions.
- **Frontier query**: list the map's open sub-issues with no assignee and no open blocker, in map order; the first wins. `gh api --paginate repos/{owner}/{repo}/issues/<map>/sub_issues --jq '.[] | select(.state == "open" and (.assignees | length) == 0 and .issue_dependencies_summary.blocked_by == 0) | "#\(.number) \(.title)"'`. Without sub-issues, read the children from the map's task list instead, and drop any with an assignee or an open issue in its `Blocked by` line.
- **Claim**: `gh issue edit <n> --add-assignee @me`, the session's first write.
- **Resolve**: `gh issue comment <n> --body "<answer>"`, then `gh issue close <n>`, then append a context pointer (gist + link) to the map's Decisions-so-far. Concurrent sessions edit the map too, and `gh issue edit --body-file` overwrites without a version check. So fetch the body, patch and write it in one command, then re-read it and confirm that both your line and the line that was last before yours are there.
  - When the resolution changes a rule that another closed ticket decided, also post `> **Amended**` on that ticket (see **Amend a closed decision**), so the ticket a spec writer reads for that rule carries the change.
- **Tickets closed by a PR** ("Done when the PR is merged"): post the resolution comment when the PR opens, and write `Closes #<n>` in the PR body so the merge closes the ticket. After the merge, the session that next loads the map, or the user, appends the Decisions-so-far line and posts the `Superseded` comments.
- **Fact checks**: a subagent that checks facts or measures something while a ticket is being resolved commits its findings as `docs/research/<ticket-slug>.md`, plus its scripts (no `node_modules`, downloads or binaries), to a `research/<ticket-slug>` branch off `main`. Push the branch but open no PR, the same as research tickets. The resolution links the findings.
- **Read a resolution**: if the ticket carries a `> **Superseded**` comment, read the spec file it links instead: the spec restates the decision with every amendment applied. Otherwise read the comment that starts with `## Resolution`, plus every amendment, in posting order. Skip the other comments: `gh issue view <n> --json comments --jq '.comments[] | select(.body | startswith("## Resolution") or startswith("> **Amended**") or startswith("> **Superseded**")) | .body'`. An amendment overrides the part of the resolution it names.
- **Supersede by the spec**: once a `docs/spec/` area file merges, its PR's ticket posts `> **Superseded** by [docs/spec/<file>](<link>)` on each source ticket. From then on the decision changes in the spec, with its ADR amended in the same PR, never through an `Amended` comment.
- **Amend a closed decision** (only if not yet superseded): amend its ADR in a commit of its own, then post `> **Amended** by [<ticket title>](<link>): <gist> (<commit>)` on the closed ticket. If the decision has no ADR, post the note without a commit; the comment is the amendment. To correct the current ticket's own resolution comment instead, edit it in place: `gh api -X PATCH repos/{owner}/{repo}/issues/comments/<id> -f body="..."`.
