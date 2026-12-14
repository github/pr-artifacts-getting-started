# Getting started with pull request artifacts

Give reviewers more than a code diff. This starter shows how to attach two kinds of review evidence to the same pull request:

| Artifact | What a reviewer gets | Best for |
| --- | --- | --- |
| **`assessment`** | A short Markdown brief with branch state, what changed, and where to focus the review. | Any repository |
| **`visual-diff`** | An interactive HTML comparison of real before/after screenshots on desktop and mobile. | Websites and web apps |

These are **pull request artifacts**. They appear in the pull request's **Artifacts** tab, not in an Actions run's artifact download list.

## Try it on Launchpad

Launchpad is a small release board with nine fictional tasks. Open [`demo/index.html`](demo/index.html) in a browser; no build, backend, or database is needed.

The [example PR](https://github.com/github/pr-artifacts-getting-started/pull/1) adds a Priority filter alongside Team and stacks the status lanes on narrow screens. Start by reading the assessment for review focus, then open the visual diff to see how the same change looks at desktop and mobile widths.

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
  --body "Add a priority filter and stack the board lanes on mobile. Review the assessment and visual-diff in the Artifacts tab."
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

Open the PR's **Artifacts** tab and select `assessment` or `visual-diff`. Publishing requires PR artifacts to be available for the repository and permission to write to the pull request. The local previews are `out/assessment.md` and `out/visual-diff.html`; open the HTML file directly in a browser.

In this repository, you can also run **Actions → Publish example visual diff** on `main` to refresh the example PR's HTML artifact without installing Chromium locally.

## Use the recipes in your repo

- **Assessment:** Copy [`assessment.mjs`](recipes/assessment.mjs) and [`github.mjs`](recipes/github.mjs). Write short Markdown notes that explain the change and identify concrete reviewer checks, using the [example notes](examples/priority-filters.md) as a model. The script pulls the branch state and diff stats from GitHub, so the notes do not need to restate them. "No merge conflicts detected" is not a CI or approval verdict.
- **Visual diff:** Copy [`visual-diff.mjs`](recipes/visual-diff.mjs) and [`github.mjs`](recipes/github.mjs). Check that both PR commits are available locally. Replace the demo's `git show`/`page.setContent` capture with your own trusted base and head builds, using the same fixture data, viewport sizes, and page state for both. Replace the optional filter walkthrough with a meaningful interaction from your app. The resulting comparison uses embedded images and CSS controls, so reviewers do not need a preview server to open it.

Both recipes publish against the PR head they inspected and refuse to publish if the PR has closed or its base/head changed during generation.
