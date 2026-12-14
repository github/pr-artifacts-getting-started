# Instructions for AI agents

Use these instructions when asked to create or publish a pull request artifact. They work with any agent that can run the GitHub CLI (`gh`).

## What an artifact is

A pull request artifact is a named Markdown or HTML document attached to a pull request. It appears in the pull request's **Artifacts** tab and is tied to the commit it describes.

| Type | Use for |
| --- | --- |
| `generic` | Markdown: summaries, assessments, checklists. |
| `embedded_html` | Self-contained HTML: interactive reports, before/after comparisons. |

## Publishing

1. Get the pull request's head commit:

   ```sh
   gh pr view NUMBER --repo OWNER/REPO --json headRefOid --jq .headRefOid
   ```

2. List the pull request's existing artifacts. Publishing replaces any artifact with the same name, so don't reuse a name unless you mean to update that artifact:

   ```sh
   gh api "repos/OWNER/REPO/pulls/NUMBER/artifacts?commit_oid=all" --jq '.[] | {number, name, type}'
   ```

3. Write the artifact to a file.
4. Before publishing, confirm the pull request is still open and its head commit hasn't changed. If it has, regenerate the artifact.
5. Publish it with the type that matches the file. For Markdown:

   ```sh
   gh api --method PUT "repos/OWNER/REPO/pulls/NUMBER/artifacts/Assessment" \
     -f type=generic -f commit_oid=HEAD_SHA -F body=@assessment.md
   ```

   For HTML:

   ```sh
   gh api --method PUT "repos/OWNER/REPO/pulls/NUMBER/artifacts/Visual%20Diff" \
     -f type=embedded_html -f commit_oid=HEAD_SHA -F body=@visual-diff.html
   ```

   Names can contain only letters, numbers, spaces, `.`, `_`, and `-`, and can't be only digits. URL-encode spaces as `%20`.
6. To check what you published, list the artifacts again (step 2) or read one by number with `gh api repos/OWNER/REPO/pulls/NUMBER/artifacts/ARTIFACT_NUMBER --jq .artifact.body`.
7. Tell the user the artifact name and link to the pull request's **Artifacts** tab.

Publishing requires write access to the pull request and a repository where pull request artifacts are available.

## Writing good artifacts

- Use a short, title-cased name, such as `Assessment` or `Visual Diff`. Reuse the same name to update an artifact.
- Lead with what a reviewer needs to decide. Keep Markdown artifacts to about one screen.
- Only state what you verified. Don't present "no merge conflicts" as a CI result or an approval.
- Link to files and lines instead of pasting large diffs. Pin links to the head commit (`blob/HEAD_SHA/path#L10-L20`) so they match the version the artifact describes.

### Assessment artifacts

- **Branch state:** report mergeability and review status from `gh pr view NUMBER --json mergeable,mergeStateStatus,reviewDecision`. Get commits ahead and behind from `gh api repos/OWNER/REPO/compare/BASE_SHA...HEAD_SHA --jq '{ahead_by, behind_by}'`.
- **Checks:** list the head commit's checks. For any that failed, give the reason from the run if you can confirm it.
- **Reviewer focus:** base each check on the code you read. Say if a point repeats an issue another review already raised.

### HTML artifacts

HTML artifacts render in a sandboxed frame:

- Don't use `<script>` tags or external stylesheets, fonts, or images.
- Inline CSS. Inline event handlers (such as `oninput` on a range input) and CSS-only controls (such as `:checked`) work, so a before/after slider can be a regular `<input type="range">`.
- For screenshots, use the same viewport sizes, data, and page state for base and head, such as 1280×800 for desktop and 390×844 for mobile.
- Embed images as `data:` URIs, and compress screenshots (for example, JPEG) to keep the file small.
- Support light and dark mode with `prefers-color-scheme`.

## Examples in this repository

- **Assessment** ([`recipes/assessment.mjs`](recipes/assessment.mjs)): a Markdown brief with branch state, what changed, and reviewer focus.
- **Visual Diff** ([`recipes/visual-diff.mjs`](recipes/visual-diff.mjs) and [`recipes/visual-diff-report/`](recipes/visual-diff-report)): an HTML before/after comparison with pins, browser checks, and a walkthrough.

You can run these scripts directly, adapt them, or use their output on [pull request #1](https://github.com/github/pr-artifacts-getting-started/pull/1) as a model for your own artifacts.
