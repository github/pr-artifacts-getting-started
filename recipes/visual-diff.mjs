import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
import {parseTarget, readPull, saveArtifact} from './github.mjs';

const args = process.argv.slice(2);
const publish = args.at(-1) === '--publish';
if (publish) args.pop();
if (args.length !== 2) {
  throw new Error('Usage: node recipes/visual-diff.mjs OWNER/REPO PR_NUMBER [--publish]');
}
const endpoint = parseTarget(args);
const pull = readPull(endpoint);
const readPage = sha => execFileSync('git', ['show', `${sha}:demo/index.html`], {encoding: 'utf8'});
const revisions = [
  {label: 'Before', sha: pull.base.sha, html: readPage(pull.base.sha)},
  {label: 'After', sha: pull.head.sha, html: readPage(pull.head.sha)},
];
const viewports = [
  {id: 'desktop', label: 'Desktop', width: 1100, height: 640},
  {id: 'mobile', label: 'Mobile', width: 390, height: 760},
];
const browser = await chromium.launch();
const panels = [];
let walkthrough = '';

async function capture(page, {label, sha, width, height, alt}) {
  const screenshot = await page.screenshot({type: 'jpeg', quality: 72, animations: 'disabled'});
  return `<figure>
    <figcaption><strong>${label}</strong> <code>${sha.slice(0, 7)}</code></figcaption>
    <img src="data:image/jpeg;base64,${screenshot.toString('base64')}"
         alt="${alt}" width="${width}" height="${height}">
  </figure>`;
}

try {
  for (const {id, label, width, height} of viewports) {
    const page = await browser.newPage({viewport: {width, height}});
    await page.route('**/*', route => route.abort());
    const figures = [];
    for (const revision of revisions) {
      await page.goto('about:blank');
      await page.setContent(revision.html);
      await page.locator('.task').first().waitFor();
      figures.push(`<div class="${revision.label.toLowerCase()}">${await capture(page, {
        ...revision, width, height, alt: `${revision.label}: release board at ${width} CSS pixels`,
      })}</div>`);
    }
    if (id === 'mobile' && await page.locator('#priority').count()) {
      await page.locator('#team').selectOption('Engineering');
      await page.locator('#priority').selectOption('High');
      const titles = await page.locator('.task-title').allTextContents();
      const expected = ['Review staging access', 'Confirm the rollback plan'];
      if (titles.length !== expected.length || !expected.every(title => titles.includes(title))) {
        throw new Error(`Unexpected tasks for Engineering + High: ${titles.join(', ')}`);
      }
      walkthrough = `<details class="walkthrough">
        <summary>Review the combined filters on mobile</summary>
        <p>Engineering + High leaves two tasks. The In progress lane has no matches.</p>
        ${await capture(page, {
          label: 'After: Engineering + High', sha: pull.head.sha, width, height,
          alt: 'Mobile board showing two matching tasks after applying the Team and Priority filters',
        })}
      </details>`;
    }
    await page.close();
    panels.push(`<section class="panel ${id}" aria-label="${label} screenshots">${figures.join('')}</section>`);
  }
} finally {
  await browser.close();
}

const html = `<style>
  #launchpad-diff {
    color-scheme: light dark; background: Canvas; color: CanvasText;
    font: 15px/1.5 system-ui, sans-serif; padding: 16px;
  }
  #launchpad-diff h1 { font-size: 1.3rem; margin: 0; }
  #launchpad-diff p { margin: 4px 0 12px; }
  #launchpad-diff .panel { display: none; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 12px; margin-top: 16px; }
  #launchpad-desktop:checked ~ .desktop, #launchpad-mobile:checked ~ .mobile { display: grid; }
  #launchpad-before:checked ~ .panel .after, #launchpad-after:checked ~ .panel .before { display: none; }
  #launchpad-diff figure { min-width: 0; margin: 0; border: 1px solid GrayText; border-radius: 8px; overflow: hidden; }
  #launchpad-diff figcaption { padding: 6px 10px; background: ButtonFace; color: ButtonText; }
  #launchpad-diff figcaption code { margin-left: 6px; }
  #launchpad-diff img { width: 100%; height: auto; display: block; margin-inline: auto; }
  #launchpad-diff .mobile img, #launchpad-diff .walkthrough figure { max-width: 390px; }
  #launchpad-diff .walkthrough { margin-top: 16px; }
  #launchpad-diff label { margin-right: 10px; }
  #launchpad-diff .control-label { margin-right: 4px; font-weight: 600; }
  #launchpad-diff .separator { margin-right: 8px; }
</style>
<div id="launchpad-diff">
  <h1>Visual Diff: Launchpad release board</h1>
  <p>Switch viewports and compare the base and head commits. Watch for the Priority filter and how the status lanes lay out on narrow screens.</p>
  <span class="control-label">Viewport:</span>
  <input type="radio" name="launchpad-viewport" id="launchpad-desktop" checked><label for="launchpad-desktop">Desktop</label>
  <input type="radio" name="launchpad-viewport" id="launchpad-mobile"><label for="launchpad-mobile">Mobile</label>
  <span class="separator" aria-hidden="true">|</span>
  <span class="control-label">Compare:</span>
  <input type="radio" name="launchpad-compare" id="launchpad-both" checked><label for="launchpad-both">Both</label>
  <input type="radio" name="launchpad-compare" id="launchpad-before"><label for="launchpad-before">Before only</label>
  <input type="radio" name="launchpad-compare" id="launchpad-after"><label for="launchpad-after">After only</label>
  ${panels.join('\n  ')}
  ${walkthrough}
</div>`;

await saveArtifact({
  endpoint,
  pull,
  output: 'out/visual-diff.html',
  body: html,
  name: 'Visual Diff',
  type: 'embedded_html',
  publish,
});
