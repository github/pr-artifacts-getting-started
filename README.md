# Getting started with pull request artifacts

This repository helps you get started with **pull request artifacts**, now in public preview as of December 15, 2026. Artifacts give pull requests an **Artifacts** tab where people, apps, and agents can attach reports, screenshots, and other review evidence alongside the code. To learn more, see the [GitHub Changelog](https://github.blog/changelog/).

It includes sample artifacts you can try on an example pull request, then copy and adapt for your own repositories:

| Artifact | What a reviewer gets | Best for |
| --- | --- | --- |
| **Assessment** | A short Markdown brief with branch state, what changed, and where to focus the review. | Any repository |
| **Visual Diff** | An HTML before/after slider with screenshot pins, browser checks, walkthrough steps, and touched files. | Websites and web apps |

We'll keep adding sample artifacts here as we go.

Pull request artifacts appear in the pull request's **Artifacts** tab. They're separate from the files you download from an Actions run.

## Try it on Launchpad

Launchpad is a small release board with nine fictional tasks. Open [`demo/index.html`](demo/index.html) in a browser; no build, backend, or database is needed.

The [example PR](https://github.com/github/pr-artifacts-getting-started/pull/1) turns the sample board into a dark launch workspace with search, filters, and status changes. Start with **Assessment** for review focus, then open **Visual Diff** to compare desktop and mobile layouts.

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
