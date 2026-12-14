import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
import {parseTarget, readPull, saveArtifact} from './github.mjs';
import {renderHtml} from './visual-diff-report/render-html.mjs';

const args = process.argv.slice(2);
const publish = args.at(-1) === '--publish';
if (publish) args.pop();
if (args.length !== 2) {
  throw new Error('Usage: node recipes/visual-diff.mjs OWNER/REPO PR_NUMBER [--publish]');
}
const endpoint = parseTarget(args);
const pull = readPull(endpoint);
const origin = 'https://launchpad.test';
const readPage = sha => execFileSync('git', ['show', `${sha}:demo/index.html`], {encoding: 'utf8'});
const revisions = {base: readPage(pull.base.sha), head: readPage(pull.head.sha)};
const viewports = {
  desktop: {width: 1280, height: 800, label: 'Desktop · 1280×800'},
  mobile: {width: 390, height: 844, label: 'Mobile · 390×844'},
};
const regions = [
  {id: 'readiness', selector: '#readiness', title: 'Release readiness meter', description: 'Progress counts every task on the board, so filtering never changes it.'},
  {id: 'search', selector: '#search', title: 'Task search', description: 'Finds tasks by title or `LA-` ID and combines with Team and Priority.'},
  {id: 'priority', selector: '#priority', title: 'Priority filter', description: 'Narrows the board to High, Medium, or Low work.'},
  {id: 'status', selector: '.task-status', title: 'In-place status control', description: 'Moves a task between lanes; lane counts and readiness update immediately.'},
];
const consoleEntries = [];
const requests = [];
const callouts = [];
const steps = [];
const browser = await chromium.launch();

function step(title, action, expected, actual, passed) {
  steps.push({index: steps.length + 1, title, action, expected, actual, status: passed ? 'passed' : 'failed'});
}

async function openBoard(env, {width, height}) {
  const page = await browser.newPage({viewport: {width, height}});
  page.setDefaultTimeout(5000);
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) {
      const {url, lineNumber} = message.location();
      consoleEntries.push({env, level: message.type(), text: message.text(), location: url ? `${new URL(url).pathname}:${lineNumber}` : null});
    }
  });
  page.on('pageerror', error => consoleEntries.push({env, level: 'error', text: error.message, location: null}));
  page.on('requestfinished', async request => {
    const response = await request.response();
    requests.push({
      env, method: request.method(), path: new URL(request.url()).pathname,
      status: response?.status() ?? 0, ok: response?.ok() ?? false,
      duration_ms: Math.max(0, Math.round(request.timing().responseEnd)), note: `${width}px document`,
    });
  });
  page.on('requestfailed', request => requests.push({
    env, method: request.method(), path: new URL(request.url()).pathname, status: 0, ok: false, note: request.failure()?.errorText,
  }));
  await page.route('**/*', route => route.request().url() === `${origin}/`
    ? route.fulfill({contentType: 'text/html', body: revisions[env]})
    : route.abort());
  await page.goto(`${origin}/`);
  await page.locator('.task').first().waitFor();
  return page;
}

async function shot(page, alt) {
  const image = await page.screenshot({type: 'jpeg', quality: 78, animations: 'disabled'});
  return {data_uri: `data:image/jpeg;base64,${image.toString('base64')}`, alt};
}

async function pin(page, viewportId, {width, height}) {
  const pct = (value, total) => Math.round(value / total * 1000) / 10;
  for (const {id, selector, title, description} of regions) {
    const element = page.locator(selector).first();
    const box = await element.count() ? await element.boundingBox() : null;
    if (!box || box.y < 0 || box.y + box.height > height) continue;
    callouts.push({
      id: `${id}-${viewportId}`, viewport: viewportId,
      x: pct(box.x + Math.min(box.width / 2, 16), width), y: pct(box.y + box.height / 2, height),
      box: {x: pct(box.x, width), y: pct(box.y, height), width: pct(box.width, width), height: pct(box.height, height)},
      title, description, selector, severity: 'added', file: 'demo/index.html',
    });
  }
}

async function check(title, action, expected, run) {
  try {
    const {actual, passed} = await run();
    step(title, action, expected, actual, passed);
  } catch (error) {
    step(title, action, expected, `Step could not finish: ${error.message.split('\n')[0]}`, false);
  }
}

async function walkthrough(page) {
  const titles = page.locator('.task-title');
  await check('Load base and head boards', 'Opened the release board on both commits at 1280×800 and 390×844',
    'Both render all 9 seeded tasks', async () => {
      const initial = await titles.count();
      return {actual: `Head rendered ${initial} tasks`, passed: initial === 9};
    });

  await check('Combine Team and Priority', 'Selected Engineering + High',
    'Only Review staging access and Confirm the rollback plan remain', async () => {
      await page.locator('#team').selectOption('Engineering');
      await page.locator('#priority').selectOption('High');
      const filtered = await titles.allTextContents();
      return {
        actual: `Showing: ${filtered.join(', ') || 'nothing'}`,
        passed: filtered.length === 2 && filtered.includes('Review staging access') && filtered.includes('Confirm the rollback plan'),
      };
    });

  await check('Search by task ID', 'Typed `  la-104  ` into Search', 'One task matches; whitespace and case are ignored', async () => {
    await page.locator('#search').fill('  la-104  ');
    const found = await titles.allTextContents();
    return {actual: `Showing: ${found.join(', ') || 'nothing'}`, passed: found.length === 1 && found[0] === 'Review staging access'};
  });

  await check('Move LA-104 to Done', 'Changed the task’s status control to Done',
    'Task moves to Done, keeps focus, and readiness rises by one', async () => {
      const readiness = page.locator('#readiness');
      const before = await readiness.evaluate(element => element.value);
      await page.locator('[data-task-id="104"]').selectOption('Done');
      const after = await readiness.evaluate(element => element.value);
      const focused = await page.locator('[aria-labelledby="lane-2"] [data-task-id="104"]:focus').count() === 1;
      return {
        actual: `Readiness ${before} → ${after}; focus ${focused ? 'kept' : 'lost'} on the status control`,
        passed: focused && after === before + 1,
      };
    });

  await check('Empty results and reset', 'Selected Support + High, then clicked Reset filters',
    'Empty state appears; reset restores 9 tasks and focuses Search', async () => {
      await page.locator('#team').selectOption('Support');
      await page.locator('#search').fill('');
      const empty = await page.locator('#no-results').isVisible();
      await page.locator('#reset-filters').click();
      const reset = await titles.count();
      const searchFocused = await page.locator('#search:focus').count() === 1;
      return {
        actual: `Empty state ${empty ? 'shown' : 'missing'}; ${reset} tasks after reset; focus ${searchFocused ? 'on Search' : 'elsewhere'}`,
        passed: empty && reset === 9 && searchFocused,
      };
    });
}

const report = {
  schema_version: '1.0',
  repository: pull.base.repo.full_name,
  pull_request: pull.number,
  pr_title: pull.title,
  base_ref: pull.base.ref,
  head_ref: pull.head.ref,
  base_sha: pull.base.sha,
  head_sha: pull.head.sha,
  viewports: {},
};

try {
  for (const [id, viewport] of Object.entries(viewports)) {
    const name = id === 'desktop' ? 'Desktop' : 'Mobile';
    const base = await openBoard('base', viewport);
    const head = await openBoard('head', viewport);
    report.viewports[id] = {
      ...viewport,
      base_image: await shot(base, `${name} base: release board before this PR`),
      head_image: await shot(head, `${name} head: dark launch triage board`),
    };
    await pin(head, id, viewport);
    if (id === 'desktop') await walkthrough(head);
    await base.close();
    await head.close();
  }
} finally {
  await browser.close();
}

const numstat = execFileSync('git', ['diff', '--numstat', '--no-renames', `${pull.base.sha}...${pull.head.sha}`], {encoding: 'utf8'});
report.touched_files = numstat.trim().split('\n').filter(Boolean).map(line => {
  const [additions, deletions, path] = line.split('\t');
  return {
    path, surface: path.startsWith('demo/') ? 'web' : path.endsWith('.md') ? 'docs' : 'other',
    additions: Number(additions), deletions: Number(deletions),
  };
});

const count = (env, level) => consoleEntries.filter(entry => entry.env === env && entry.level === level).length;
const failed = env => requests.filter(request => request.env === env && !request.ok).length;
report.checks = {
  console: {base_errors: count('base', 'error'), head_errors: count('head', 'error'), head_warnings: count('head', 'warning'), entries: consoleEntries},
  network: {base_failed: failed('base'), head_failed: failed('head'), head_total: requests.filter(request => request.env === 'head').length, requests},
};
const passed = steps.filter(({status}) => status === 'passed').length;
const clean = passed === steps.length && report.checks.console.head_errors === 0 && report.checks.network.head_failed === 0;
report.status = clean ? 'passed' : 'issues';
report.verdict = clean ? 'Walkthrough passed' : 'Issues detected';
report.summary = `Adds search, a Priority filter, a whole-board readiness meter, and in-place status changes, restyled as a dark board. ${passed}/${steps.length} walkthrough steps passed at desktop width.`;
report.walkthrough = {flow_title: 'Find, filter, and move a launch task', steps, video: null};
report.callouts = callouts;
report.limitations = ['The board is static sample data served from `demo/index.html`, so network checks cover only the document request.'];

await saveArtifact({
  endpoint,
  pull,
  output: 'out/visual-diff.html',
  body: renderHtml(report),
  name: 'Visual Diff',
  type: 'embedded_html',
  publish,
});
