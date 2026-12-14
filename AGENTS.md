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

2. Write the artifact to a file.
3. Publish it. This creates the artifact, or replaces an existing artifact with the same name:

   ```sh
   gh api --method PUT "repos/OWNER/REPO/pulls/NUMBER/artifacts/NAME" \
     -f type=generic -f commit_oid=HEAD_SHA -F body=@FILE
   ```

   URL-encode the name (for example, `Visual%20Diff`). Names can't be only digits.
4. Before publishing, confirm the pull request is still open and its head commit hasn't changed. If it has, regenerate the artifact.
5. Tell the user the artifact name and link to the pull request's **Artifacts** tab.

Publishing requires write access to the pull request and a repository where pull request artifacts are available.

## Writing good artifacts

- Use a short, title-cased name, such as `Assessment` or `Visual Diff`. Reuse the same name to update an artifact.
- Lead with what a reviewer needs to decide. Keep Markdown artifacts to about one screen.
- Only state what you verified. Don't present "no merge conflicts" as a CI result or an approval.
- Link to files and lines in the pull request instead of pasting large diffs.

### HTML artifacts

HTML artifacts render in a sandboxed frame:

- Don't use `<script>` tags or external stylesheets, fonts, or images.
- Inline CSS. Inline event handlers (such as `oninput`) and CSS-only controls (such as `:checked`) work.
- Embed images as `data:` URIs, and compress screenshots (for example, JPEG) to keep the file small.
- Support light and dark mode with `prefers-color-scheme`.

## Examples in this repository

- **Assessment** ([`recipes/assessment.mjs`](recipes/assessment.mjs)): a Markdown brief with branch state, what changed, and reviewer focus.
- **Visual Diff** ([`recipes/visual-diff.mjs`](recipes/visual-diff.mjs) and [`recipes/visual-diff-report/`](recipes/visual-diff-report)): an HTML before/after comparison with pins, browser checks, and a walkthrough.

You can run these scripts directly, adapt them, or use their output on [pull request #1](https://github.com/github/pr-artifacts-getting-started/pull/1) as a model for your own artifacts.
