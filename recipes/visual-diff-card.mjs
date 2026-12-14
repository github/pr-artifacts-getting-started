const escape = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

export function screenshotImage({image, width, height, alt}) {
  return `<img src="data:image/jpeg;base64,${image}" width="${width}" height="${height}" alt="${escape(alt)}">`;
}

export function renderVisualDiff({comparisons, base, head, callouts, checks, steps, files}) {
  const calloutTitles = new Map(callouts.map(({number, title}) => [number, title]));
  const panels = comparisons.map(({id, label, before, after, pins}) => `
    <section class="vd-panel ${id}" aria-label="${label} comparison">
      <div class="vd-caption"><span>Before <code>${escape(base)}</code></span><span>After <code>${escape(head)}</code></span></div>
      <div class="vd-stage">
        ${screenshotImage(after)}
        <div class="vd-before">${screenshotImage(before)}</div>
        <span class="vd-divider" aria-hidden="true"><span>&#8596;</span></span>
        <input class="vd-slider" type="range" min="0" max="100" value="50"
          aria-label="${label} before and after comparison"
          oninput="this.parentElement.style.setProperty('--reveal', this.value + '%')">
        <div class="vd-pins">${pins.map(({number, x, y}) =>
          `<a href="#launchpad-note-${number}" style="left:${x}%;top:${y}%" aria-label="Pin ${number}: ${escape(calloutTitles.get(number))}">${number}</a>`,
        ).join('')}</div>
      </div>
    </section>`).join('');
  const rows = checks.map(({label, errors, warnings, requests, failures}) => `<tr>
    <th scope="row">${escape(label)}</th><td>${errors.length}</td><td>${warnings.length}</td><td>${requests}</td><td>${failures.length}</td>
  </tr>`).join('');
  const messages = checks.flatMap(({label, errors, warnings, failures}) =>
    [...errors, ...warnings, ...failures].map(message => `<li><strong>${escape(label)}:</strong> ${escape(message)}</li>`));
  const pins = callouts.map(({number, title, description}) => `<li id="launchpad-note-${number}" value="${number}">
    <strong>${escape(title)}</strong> ${escape(description)}
  </li>`).join('');
  const flow = steps.map(({title, result, screenshot}) => `<li>
    <strong>${escape(title)}</strong><p>${escape(result)}</p>${screenshot ? screenshotImage(screenshot) : ''}
  </li>`).join('');
  const touched = files.map(({path, status, url}) => `<li><a href="${escape(url)}"><code>${escape(path)}</code></a> <span>${escape(status)}</span></li>`).join('');

  return `<style>
    #launchpad-diff { color-scheme:light dark; color:CanvasText; background:Canvas; padding:16px; font:14px/1.5 system-ui,sans-serif; }
    #launchpad-diff h1 { margin:0; font-size:1.35rem; letter-spacing:-.02em; }
    #launchpad-diff p { margin:4px 0 12px; }
    #launchpad-diff .vd-control { margin:8px 4px 8px 0; }
    #launchpad-diff label { margin-right:12px; }
    #launchpad-diff .vd-panel { display:none; margin-top:8px; border:1px solid GrayText; border-radius:9px; overflow:hidden; }
    #launchpad-desktop:checked ~ .desktop, #launchpad-mobile:checked ~ .mobile { display:block; }
    #launchpad-diff .mobile { max-width:390px; margin-inline:auto; }
    #launchpad-diff .vd-caption { display:flex; justify-content:space-between; gap:8px; padding:6px 10px; background:ButtonFace; color:ButtonText; font-weight:650; }
    #launchpad-diff .vd-caption code { font-weight:400; }
    #launchpad-diff .vd-stage { position:relative; --reveal:50%; }
    #launchpad-diff img { display:block; width:100%; height:auto; }
    #launchpad-diff .vd-before { position:absolute; inset:0; clip-path:inset(0 calc(100% - var(--reveal)) 0 0); }
    #launchpad-diff .vd-divider { position:absolute; z-index:1; top:0; bottom:0; left:var(--reveal); width:2px; background:#fff; box-shadow:0 0 4px #242424; pointer-events:none; }
    #launchpad-diff .vd-divider span { position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); border:2px solid #fff; border-radius:50%; width:30px; line-height:26px; background:#212128; color:#fff; text-align:center; }
    #launchpad-diff .vd-slider { position:absolute; z-index:2; inset:0; width:100%; height:100%; margin:0; opacity:0; cursor:ew-resize; }
    #launchpad-diff .vd-stage:focus-within { outline:2px solid Highlight; outline-offset:-2px; }
    #launchpad-diff .vd-pins { display:none; position:absolute; z-index:3; inset:0; pointer-events:none; }
    #launchpad-pins:checked ~ .vd-panel .vd-pins { display:block; }
    #launchpad-diff .vd-pins a { position:absolute; transform:translate(-50%,-50%); pointer-events:auto; background:#623ac6; color:#fff; border:2px solid #fff; border-radius:50%; width:22px; line-height:22px; text-align:center; text-decoration:none; font-weight:700; }
    #launchpad-diff details, #launchpad-diff .vd-notes { margin-top:12px; border:1px solid GrayText; border-radius:8px; padding:8px 12px; }
    #launchpad-diff summary { cursor:pointer; font-weight:650; }
    #launchpad-diff ol, #launchpad-diff ul { padding-inline-start:24px; }
    #launchpad-diff li + li { margin-top:5px; }
    #launchpad-diff li:target { outline:2px solid Highlight; }
    #launchpad-diff table { border-collapse:collapse; margin-block:8px; }
    #launchpad-diff th, #launchpad-diff td { padding:4px 8px; border:1px solid GrayText; text-align:start; }
    #launchpad-diff .vd-metrics { overflow-x:auto; }
    #launchpad-diff .vd-flow img { max-width:390px; border-radius:8px; }
  </style>
  <div id="launchpad-diff">
    <h1>Visual Diff: Launchpad release board</h1>
    <p>Drag the divider or use the arrow keys to compare revisions. Switch viewports and toggle numbered pins to see what changed.</p>
    <input class="vd-control" type="radio" name="launchpad-viewport" id="launchpad-desktop" checked><label for="launchpad-desktop">Desktop</label>
    <input class="vd-control" type="radio" name="launchpad-viewport" id="launchpad-mobile"><label for="launchpad-mobile">Mobile</label>
    <input class="vd-control" type="checkbox" id="launchpad-pins" checked><label for="launchpad-pins">Pins (${callouts.length})</label>
    ${panels}
    <details class="vd-notes" open><summary>Pins (${callouts.length})</summary><ol>${pins}</ol></details>
    <details><summary>Console &amp; Network Checks</summary>
      <p>Observed during capture and walkthrough. The standalone demo blocks external requests.</p>
      <div class="vd-metrics"><table><thead><tr><th>Capture</th><th>Errors</th><th>Warnings</th><th>Requests</th><th>Failures</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${messages.length ? `<ul>${messages.join('')}</ul>` : '<p>No console errors, warnings, or failed requests observed.</p>'}
    </details>
    <details class="vd-flow"><summary>Walkthrough Flow</summary><ol>${flow}</ol></details>
    <details open><summary>Touched Files (${files.length})</summary><ul>${touched}</ul></details>
  </div>`;
}
