import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
import {parseTarget, readPull, saveArtifact} from './github.mjs';
import {renderVisualDiff} from './visual-diff-card.mjs';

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
const comparisons = [];
const checks = [];
const steps = [];
const callouts = [
  {selector: '#readiness', title: 'Release readiness', description: 'Progress reflects the whole board, not just filtered tasks.'},
  {selector: '#search', title: 'Task search', description: 'Search by title or task ID alongside Team and Priority.'},
  {selector: '#priority', title: 'Priority filter', description: 'Combine priority with a team to narrow the board.'},
  {selector: '.task-status', title: 'Move a task', description: 'Change a task’s lane in place; progress and counts update immediately.'},
].map((callout, index) => ({...callout, number: index + 1}));

async function capture(page, {width, height}, alt) {
  const screenshot = await page.screenshot({type: 'jpeg', quality: 72, animations: 'disabled'});
  return {image: screenshot.toString('base64'), width, height, alt};
}

async function walkBoard(page, viewport) {
  const task = page.locator('.task-title');
  steps.push({title: 'Open the mobile board', result: `The unfiltered board displays ${await task.count()} tasks.`});
  if (!await page.locator('#priority').count()) return;

  await page.locator('#team').selectOption('Engineering');
  await page.locator('#priority').selectOption('High');
  const titles = await task.allTextContents();
  if (titles.length !== 2 || !titles.includes('Review staging access') || !titles.includes('Confirm the rollback plan')) {
    throw new Error(`Unexpected tasks for Engineering + High: ${titles.join(', ')}`);
  }
  steps.push({
    title: 'Combine Team and Priority',
    result: 'Engineering + High leaves Review staging access and Confirm the rollback plan.',
    screenshot: await capture(page, viewport, 'Mobile board with Engineering and High selected'),
  });
  if (!await page.locator('#search').count()) return;

  await page.locator('#search').fill('la-104');
  if (await task.count() !== 1 || await task.textContent() !== 'Review staging access') {
    throw new Error('Searching for LA-104 did not narrow the filtered board to one task.');
  }
  steps.push({title: 'Find a task by ID', result: 'Searching for LA-104 narrows the board to Review staging access.'});

  const progress = page.locator('#readiness');
  const countBefore = await progress.evaluate(element => element.value);
  await page.locator('[data-task-id="104"]').selectOption('Done');
  if (!await page.locator('[aria-labelledby="lane-2"] [data-task-id="104"]:focus').count()) {
    throw new Error('LA-104 did not move to Done with focus on its status control.');
  }
  if (await progress.evaluate(element => element.value) !== countBefore + 1) {
    throw new Error('Moving LA-104 to Done did not increment completion.');
  }
  steps.push({title: 'Move the task to Done', result: 'LA-104 moves to Done, retains keyboard focus, and increases the completed count by one.'});
}

async function captureRevision(viewport, revision, after) {
  const {width, height, label, id} = viewport;
  const page = await browser.newPage({viewport: {width, height}});
  const telemetry = {label: `${label} ${revision.label.toLowerCase()}`, errors: [], warnings: [], failures: [], requests: 0};
  checks.push(telemetry);
  page.on('console', message => {
    if (message.type() === 'error') telemetry.errors.push(message.text());
    if (message.type() === 'warning') telemetry.warnings.push(message.text());
  });
  page.on('pageerror', error => telemetry.errors.push(error.message));
  page.on('request', () => telemetry.requests++);
  page.on('requestfailed', request => telemetry.failures.push(`${request.method()} ${request.url()}: ${request.failure()?.errorText}`));
  page.on('response', response => {
    if (response.status() >= 400) telemetry.failures.push(`${response.status()} ${response.url()}`);
  });
  try {
    await page.route('**/*', route => route.abort());
    await page.setContent(revision.html);
    await page.locator('.task').first().waitFor();
    const screenshot = await capture(page, viewport, `${revision.label}: release board at ${width} CSS pixels`);
    const pins = [];
    if (after) {
      for (const {selector, number} of callouts) {
        const element = page.locator(selector).first();
        const box = await element.count() ? await element.boundingBox() : null;
        if (!box || box.y < 0 || box.y + box.height / 2 >= height) continue;
        pins.push({number, x: (box.x + Math.min(box.width / 2, 14)) / width * 100, y: (box.y + box.height / 2) / height * 100});
      }
      if (id === 'mobile') await walkBoard(page, viewport);
    }
    return {screenshot, pins};
  } finally {
    await page.close();
  }
}

try {
  for (const viewport of viewports) {
    const before = await captureRevision(viewport, revisions[0], false);
    const after = await captureRevision(viewport, revisions[1], true);
    comparisons.push({...viewport, before: before.screenshot, after: after.screenshot, pins: after.pins});
  }
} finally {
  await browser.close();
}

const changes = execFileSync(
  'git', ['diff', '--name-status', '--no-renames', '-z', `${pull.base.sha}...${pull.head.sha}`, '--'],
  {encoding: 'utf8'},
).split('\0');
const files = [];
for (let index = 0; index + 1 < changes.length; index += 2) {
  const [status, path] = changes.slice(index, index + 2);
  const revision = status === 'D' ? pull.base : pull.head;
  const url = `${revision.repo.html_url}/blob/${revision.sha}/${path.split('/').map(encodeURIComponent).join('/')}`;
  files.push({path, status: ({A: 'Added', D: 'Deleted', M: 'Modified'})[status] ?? status, url});
}

await saveArtifact({
  endpoint,
  pull,
  output: 'out/visual-diff.html',
  body: renderVisualDiff({
    comparisons, checks, steps, files,
    callouts: callouts.filter(({number}) => comparisons.some(({pins}) => pins.some(pin => pin.number === number))),
    base: pull.base.sha.slice(0, 7), head: pull.head.sha.slice(0, 7),
  }),
  name: 'Visual Diff',
  type: 'embedded_html',
  publish,
});
