# Getting started with pull request artifacts

This repository helps you get started with **pull request artifacts**, now in public preview as of December 15, 2026. Artifacts give pull requests an **Artifacts** tab where people, apps, and agents can attach reports, screenshots, and other review evidence alongside the code. To learn more, see the [GitHub Changelog](https://github.blog/changelog/).

It includes sample artifacts you can explore on an example pull request, then recreate and adapt for your own repositories. We'll keep adding sample artifacts here as we go.

## What's in this repository

- **Launchpad demo** ([`demo/index.html`](demo/index.html)): a small, static release board with nine fictional tasks. It gives the example pull request a realistic UI change to review, with no build, backend, or database.
- **Example pull request** ([#1](https://github.com/github/pr-artifacts-getting-started/pull/1)): adds search, filters, status changes, and quick add to Launchpad. Open its **Artifacts** tab to see three sample artifacts. The pull request won't be merged, and it includes intentionally seeded bugs so you can see how artifacts surface problems.
- **Recipes** ([`recipes/`](recipes)): Node.js scripts that generate the Assessment and Visual Diff and publish them to a pull request. Copy them into your repository and adapt them.
- **Agent instructions** ([`AGENTS.md`](AGENTS.md)): how any AI agent can write and publish artifacts. See [Create artifacts with any AI agent](#create-artifacts-with-any-ai-agent).
- **Example notes** ([`examples/`](examples)): the reviewer notes used to write the example pull request's Assessment.
- **Workflow** ([`publish-example-visual-diff.yml`](.github/workflows/publish-example-visual-diff.yml)): a GitHub Actions workflow that regenerates the example pull request's Visual Diff.

## Sample artifacts

| Artifact | Format | What a reviewer gets | How it's created |
| --- | --- | --- | --- |
| **Copilot Code Review** | Markdown | Copilot's review summary, with open issues ranked by severity. | Automatically, when Copilot reviews the pull request. Request Copilot as a reviewer, or set up automatic reviews with a ruleset. |
| **Assessment** | Markdown | A short brief with branch state, what changed, and where to focus the review. | [`recipes/assessment.mjs`](recipes/assessment.mjs). Works in any repository. |
| **Visual Diff** | HTML | A before/after slider with screenshot pins, browser checks, walkthrough steps, and touched files. | [`recipes/visual-diff.mjs`](recipes/visual-diff.mjs). Best for websites and web apps. |

## How pull request artifacts work

- An artifact is a Markdown or HTML document attached to a pull request. HTML artifacts can be interactive.
- Each artifact has a name and can be tied to a specific commit, so reviewers know which version of the change it describes.
- To publish an artifact, send a `PUT` request to `/repos/{owner}/{repo}/pulls/{pull_number}/artifacts/{name}`. This creates the artifact, or replaces an existing artifact with the same name. The recipes here use the GitHub CLI to make this request.
- Artifacts appear in the pull request's **Artifacts** tab. They're separate from the files you download from an Actions run.

## Try it on Launchpad

Open [`demo/index.html`](demo/index.html) in a browser to try the board yourself.

The [example PR](https://github.com/github/pr-artifacts-getting-started/pull/1) turns the sample board into a dark launch workspace with search, filters, status changes, and quick add. Start with **Copilot Code Review** to see the issues Copilot found, then read **Assessment** for review focus and open **Visual Diff** to compare desktop and mobile layouts.

### Open the example PR

From a fresh copy of the starter directory, use Git and an authenticated GitHub CLI. Replace `YOUR-LOGIN` with your GitHub username.

```sh
repo=YOUR-LOGIN/pr-artifacts-getting-started
```

Skip this block if this starter is already on `main` in your repository.

```sh
git init -b main
git add .gitignore README.md demo examples recipes
git commit -m "Add the Launchpad baseline and PR artifact recipes"
gh repo create "$repo" --private --source=. --remote=origin --push
```

```sh
git switch -c demo/priority-filters
git apply --check examples/priority-filters.patch
git apply examples/priority-filters.patch
git add demo/index.html
git commit -m "Add priority filtering and stack lanes on mobile"
git push origin HEAD
gh pr create --repo "$repo" --base main --head demo/priority-filters \
  --title "Add priority filtering and improve the mobile release board" \
  --body "Add a priority filter and stack the board lanes on mobile. Review Assessment and Visual Diff in the Artifacts tab."
```

### Generate and publish the artifacts

Run these commands from the example repository with Node.js 22+ and an authenticated `gh`. Set `pr` to the number printed by `gh pr create`. Omit `--publish` to generate both files locally without attaching anything to the PR.

```sh
pr=1
node recipes/assessment.mjs "$repo" "$pr" examples/priority-filters.md --publish

npm install --prefix . --no-save --package-lock=false playwright
npx playwright install chromium
node recipes/visual-diff.mjs "$repo" "$pr" --publish
```

Open the PR's **Artifacts** tab and select **Assessment** or **Visual Diff**. Publishing requires PR artifacts to be available for the repository and permission to write to the pull request. The local previews are `out/assessment.md` and `out/visual-diff.html`; open the HTML file directly in a browser.

In this repository, you can also run **Actions → Publish example visual diff** on `main` to refresh the example PR's HTML artifact without installing Chromium locally.

## Use the recipes in your repo

- **Assessment:** Copy [`assessment.mjs`](recipes/assessment.mjs) and [`github.mjs`](recipes/github.mjs). Write short Markdown notes that explain the change and identify concrete reviewer checks, using the [example notes](examples/priority-filters.md) as a model. The script pulls the branch state and diff stats from GitHub, so the notes do not need to restate them. "No merge conflicts detected" is not a CI or approval verdict.
- **Visual Diff:** Copy [`visual-diff.mjs`](recipes/visual-diff.mjs), the [`visual-diff-report/`](recipes/visual-diff-report) renderer, and [`github.mjs`](recipes/github.mjs). Check that both PR commits are available locally. Replace the demo's `git show`/`page.route` capture with your own trusted base and head builds, using the same fixture data, viewport sizes, and page state for both. Point the pins and walkthrough at meaningful changes in your app. The comparison embeds its images and controls, so reviewers do not need a preview server.

Both recipes publish against the PR head they inspected and refuse to publish if the PR has closed or its base/head changed during generation.

## Create artifacts with any AI agent

You don't need Copilot or these scripts to publish artifacts. Any agent that can run the GitHub CLI, such as Copilot CLI, Claude Code, Codex, or Cursor, can write an artifact and publish it with the REST API. [`AGENTS.md`](AGENTS.md) gives agents the format and publishing details, and many agents read it automatically.

Open your agent in a clone of your repository and try one of these prompts:

**Assessment**

```text
Write an Assessment artifact for pull request #<number> in <owner>/<repo>.
Use Markdown with three sections: branch state (mergeability, commits behind
base, checks), what changed (grouped by area, with file links), and reviewer
focus (3–5 concrete checks, each tied to a file or behavior). Keep it under
one screen. Publish it as the "Assessment" artifact for the PR's head commit.
```

**Visual Diff**

```text
Create a Visual Diff artifact for pull request #<number> in <owner>/<repo>.
Run the app on the base and head commits, take matching desktop and mobile
screenshots, and build a single self-contained HTML page with a before/after
slider and short notes on each visible change. No <script> tags or external
assets (inline event handlers are fine); embed images as data: URIs. Publish
it as the "Visual Diff" embedded_html artifact for the PR's head commit.
```

To publish an artifact yourself, save it to a file and run:

```sh
gh api --method PUT "repos/OWNER/REPO/pulls/NUMBER/artifacts/Assessment" \
  -f type=generic \
  -f commit_oid="$(gh pr view NUMBER --repo OWNER/REPO --json headRefOid --jq .headRefOid)" \
  -F body=@assessment.md
```

Use `type=embedded_html` for HTML artifacts. Names can contain only letters, numbers, spaces, `.`, `_`, and `-`; URL-encode spaces, as in `Visual%20Diff`. Publishing replaces any existing artifact with the same name.

## Requirements

- **To try the demo:** a web browser. [`demo/index.html`](demo/index.html) is a single static page.
- **To generate artifacts:** Node.js 22 or later and Git. Both PR commits must be available in your local clone.
- **To publish artifacts:** the [GitHub CLI](https://cli.github.com/), signed in with permission to write to the pull request, on a repository where pull request artifacts are available.
- **For Visual Diff:** [Playwright](https://playwright.dev/) with Chromium. Install them with the commands in [Generate and publish the artifacts](#generate-and-publish-the-artifacts).

## Contributing

New sample artifacts and improvements to the existing recipes are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

This project is licensed under the terms of the MIT open source license. Please refer to the [LICENSE](./LICENSE) file for the full terms.

## Maintainers

This repository is maintained by [@github/pull-requests](https://github.com/orgs/github/teams/pull-requests). See [CODEOWNERS](.github/CODEOWNERS).

## Support

This project is under active development. Open an issue for bugs, questions, or ideas for new sample artifacts. See [SUPPORT.md](SUPPORT.md) for details.

## Acknowledgement

The sample artifacts were created by the GitHub pull requests team.
