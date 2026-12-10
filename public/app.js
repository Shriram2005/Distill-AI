const form = document.querySelector('#source-form');
const input = document.querySelector('#url');
const submit = document.querySelector('#submit');
const errorBox = document.querySelector('#url-error');
const output = document.querySelector('#output');
const statusPill = document.querySelector('#status');
const chromeUrl = document.querySelector('#chrome-url');
const examples = [...document.querySelectorAll('[data-url]')];
const pasteBtn = document.querySelector('#paste-url');

const header = document.querySelector('#site-header');
const navLinks = [...document.querySelectorAll('[data-nav-link]')];
const themedSections = [...document.querySelectorAll('[data-nav-theme]')];

const mobileDrawer = document.querySelector('#mobile-drawer');
const mobileOpen = document.querySelector('#mobile-menu-open');
const mobileClose = document.querySelector('#mobile-menu-close');

const helpDialog = document.querySelector('#help');
const agentDialog = document.querySelector('#agent-dialog');
const modeButtons = [...document.querySelectorAll('.mode-btn')];

const tabBrief = document.querySelector('#tab-brief');
const tabDetails = document.querySelector('#tab-details');
const logPanel = document.querySelector('#pipeline-log-panel');

const historyBar = document.querySelector('#history-bar');
const historyList = document.querySelector('#history-list');
const historyClear = document.querySelector('#history-clear');

const HISTORY_KEY = 'distill_history_v1';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let busy = false;
let loadingTimers = [];
let sessionHistory = loadHistory();

/* =========================================================
   Helpers
   ========================================================= */
function el(tag, text = '', className = '') {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function svgUse(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#${id}`);
  svg.append(use);
  return svg;
}

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
  } catch {
    return [];
  }
}

function saveHistory(items) {
  sessionHistory = items.slice(0, 6);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(sessionHistory));
  } catch {
    // Ignore storage quota errors
  }
  renderHistory();
}

function focusHeroInput() {
  document.querySelector('#hero').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  window.setTimeout(() => input.focus({ preventScroll: true }), 260);
}

/* =========================================================
   Adaptive Floating Header (Theme + Scroll Dock + Active Nav)
   ========================================================= */
function updateHeaderState() {
  const scrolled = window.scrollY > 44;
  header.classList.toggle('is-scrolled', scrolled);

  // Determine theme of section currently under the header pill (y = 38px)
  const probeY = 38;
  let activeTheme = 'dark';
  for (const section of themedSections) {
    const rect = section.getBoundingClientRect();
    if (rect.top <= probeY && rect.bottom > probeY) {
      activeTheme = section.dataset.navTheme || 'light';
      break;
    }
  }
  header.dataset.theme = activeTheme;

  // Highlight active navigation link
  const navProbeY = window.innerHeight * 0.32;
  let currentId = '';
  for (const link of navLinks) {
    const target = document.getElementById(link.dataset.navLink);
    if (!target) continue;
    const rect = target.getBoundingClientRect();
    if (rect.top <= navProbeY && rect.bottom > navProbeY) {
      currentId = link.dataset.navLink;
    }
  }
  for (const link of navLinks) {
    link.classList.toggle('is-active', link.dataset.navLink === currentId);
  }
}

/* =========================================================
   Scroll-Wipe Gradient Headings
   ========================================================= */
const wipeTargets = [...document.querySelectorAll('[data-wipe] .wipe-target')];

function updateWipeHeadings() {
  const vh = window.innerHeight || 800;
  for (const target of wipeTargets) {
    const rect = target.getBoundingClientRect();
    const progress = Math.min(1, Math.max(0.22, (vh * 0.88 - rect.top) / (vh * 0.45)));
    target.style.setProperty('--wipe', `${Math.round(progress * 100)}%`);
  }
}

let scrollTicking = false;
function onScroll() {
  if (scrollTicking) return;
  scrollTicking = true;
  window.requestAnimationFrame(() => {
    updateHeaderState();
    updateWipeHeadings();
    scrollTicking = false;
  });
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', onScroll, { passive: true });
updateHeaderState();
updateWipeHeadings();

/* =========================================================
   Mobile Drawer & Modals
   ========================================================= */
function closeDrawer() {
  mobileDrawer.hidden = true;
  mobileOpen.setAttribute('aria-expanded', 'false');
}

mobileOpen.addEventListener('click', () => {
  mobileDrawer.hidden = false;
  mobileOpen.setAttribute('aria-expanded', 'true');
});
mobileClose.addEventListener('click', closeDrawer);
mobileDrawer.addEventListener('click', event => {
  if (event.target === mobileDrawer) closeDrawer();
});
for (const link of mobileDrawer.querySelectorAll('a')) {
  link.addEventListener('click', closeDrawer);
}

function wireDialogBackdrop(dialog) {
  dialog.addEventListener('click', event => {
    const rect = dialog.getBoundingClientRect();
    const outside =
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom;
    if (event.target === dialog && outside) dialog.close();
  });
}

wireDialogBackdrop(helpDialog);
wireDialogBackdrop(agentDialog);

for (const selector of ['#help-open', '#cta-how-btn', '#footer-help-btn', '#mobile-help-open']) {
  document.querySelector(selector)?.addEventListener('click', () => {
    closeDrawer();
    helpDialog.showModal();
  });
}
document.querySelector('#help-close').addEventListener('click', () => helpDialog.close());

function setModeUI(mode) {
  for (const btn of modeButtons) {
    const active = btn.dataset.mode === mode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
}

function openAgentSpec() {
  closeDrawer();
  setModeUI('agent');
  if (!agentDialog.open) agentDialog.showModal();
}

function closeAgentSpec() {
  if (agentDialog.open) agentDialog.close();
  setModeUI('human');
}

agentDialog.addEventListener('close', () => setModeUI('human'));
document.querySelector('#agent-close').addEventListener('click', closeAgentSpec);
document.querySelector('#agent-back-human').addEventListener('click', closeAgentSpec);

for (const selector of ['#open-agent-top', '#header-agent-btn', '#footer-agent-btn', '#mobile-agent-open']) {
  document.querySelector(selector)?.addEventListener('click', openAgentSpec);
}

for (const btn of modeButtons) {
  btn.addEventListener('click', () => {
    if (btn.dataset.mode === 'agent') openAgentSpec();
    else closeAgentSpec();
  });
}

document.querySelector('#copy-curl-btn').addEventListener('click', async event => {
  const btn = event.currentTarget;
  const snippet = `curl -X POST https://your-distill-app.vercel.app/api/summarize \\\n  -H "Content-Type: application/json" \\\n  -d '{"url":"https://en.wikipedia.org/wiki/Overview_effect"}'`;
  try {
    await navigator.clipboard.writeText(snippet);
    btn.querySelector('span').textContent = 'Copied cURL!';
    window.setTimeout(() => { btn.querySelector('span').textContent = 'Copy cURL example'; }, 1800);
  } catch {
    btn.querySelector('span').textContent = 'Clipboard unavailable';
  }
});

/* =========================================================
   Hero Dot-Matrix Canvas (Coframe Halftone Atmosphere)
   ========================================================= */
const canvas = document.querySelector('#hero-dots');
if (canvas && !reducedMotion) {
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let pointer = { x: -999, y: -999 };
  let tick = 0;

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener('resize', resizeCanvas, { passive: true });
  resizeCanvas();

  document.querySelector('#hero').addEventListener('pointermove', event => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
  }, { passive: true });

  function drawDots() {
    ctx.clearRect(0, 0, width, height);
    const gap = 22;
    const speed = busy ? 0.055 : 0.018;
    tick += speed;

    for (let x = gap * 0.5; x < width; x += gap) {
      for (let y = gap * 0.5; y < height; y += gap) {
        const wave = Math.sin(x * 0.012 + tick) * Math.cos(y * 0.014 - tick * 0.7);
        const dx = x - pointer.x;
        const dy = y - pointer.y;
        const dist = Math.hypot(dx, dy);
        const proximity = dist < 170 ? (1 - dist / 170) : 0;

        const baseAlpha = 0.07 + Math.max(0, wave) * 0.11 + proximity * 0.34;
        const radius = 1 + Math.max(0, wave) * 0.5 + proximity * 1.1;

        ctx.fillStyle = proximity > 0.25
          ? `rgba(199, 212, 154, ${baseAlpha.toFixed(3)})`
          : `rgba(255, 255, 255, ${baseAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    window.requestAnimationFrame(drawDots);
  }
  window.requestAnimationFrame(drawDots);
}

/* =========================================================
   Interactive 4-Step Pipeline Walkthrough
   ========================================================= */
const stageData = [
  {
    label: '01 / URL & SOCKET GUARD',
    badge: 'VERIFIED',
    rows: [
      ['Protocol', 'HTTPS / HTTP (standard ports only)', 'ok'],
      ['DNS Unicast Check', 'Public IP pinned to socket', 'ok'],
      ['Redirect Policy', 'Revalidated per hop (max 5)', ''],
      ['Download Ceiling', '3.0 MiB / 14s timeout', '']
    ]
  },
  {
    label: '02 / DOM NOISE REMOVAL',
    badge: 'CLEANED',
    rows: [
      ['<script>, <style>, <noscript>', 'Stripped before parse', 'muted'],
      ['<nav>, <footer>, <aside>', 'Dropped from DOM tree', 'muted'],
      ['Forms, iframes, hidden nodes', 'Excluded automatically', 'muted'],
      ['Core document structure', 'Preserved in Linkedom', 'ok']
    ]
  },
  {
    label: '03 / READABILITY & SAMPLING',
    badge: 'EXTRACTED',
    rows: [
      ['Article Extractor', 'Mozilla Readability + main fallback', 'ok'],
      ['Minimum Length', '80+ readable characters', ''],
      ['Sampling Budget', '48,000 chars across 8 slices', 'ok'],
      ['Title Resolution', 'Up to 240 chars normalized', '']
    ]
  },
  {
    label: '04 / GEMINI DISTILLATION',
    badge: 'SYNTHESIZED',
    rows: [
      ['Prompt Boundary', 'Source isolated as untrusted input', 'ok'],
      ['Output Length', '≤ 100 words (1–2 paragraphs)', 'ok'],
      ['Formatting', 'Clean plain text, zero markdown', ''],
      ['Model Timeout', 'Bounded at 35s deadline', '']
    ]
  }
];

const stepItems = [...document.querySelectorAll('.step-item')];
const stepIndicator = document.querySelector('#stepper-indicator');
const stageLabel = document.querySelector('#stage-label');
const stageBadge = document.querySelector('#stage-badge');
const stageBody = document.querySelector('#stage-body');

function renderPipelineStep(index) {
  const data = stageData[index];
  if (!data) return;

  stepItems.forEach((btn, i) => {
    const active = i === index;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  if (stepIndicator) {
    stepIndicator.style.transform = `translateY(${index * 100}%)`;
  }
  if (stageLabel) stageLabel.textContent = data.label;
  if (stageBadge) stageBadge.textContent = data.badge;
  if (stageBody) {
    const card = el('div', '', 'stage-code-card');
    for (const [k, v, cls] of data.rows) {
      const row = el('div', '', 'stage-metric-row');
      row.append(el('span', k));
      row.append(el('strong', v, cls));
      card.append(row);
    }
    stageBody.replaceChildren(card);
  }
}

stepItems.forEach((btn, index) => {
  btn.addEventListener('click', () => renderPipelineStep(index));
});

/* =========================================================
   Dark Circuit Flow Illumination
   ========================================================= */
const circuitNodes = [...document.querySelectorAll('.circuit-node')];
if (circuitNodes.length && !reducedMotion) {
  let activeNode = 0;
  window.setInterval(() => {
    circuitNodes.forEach((n, idx) => n.classList.toggle('is-lit', idx === activeNode));
    activeNode = (activeNode + 1) % circuitNodes.length;
  }, 2200);
}

/* =========================================================
   Workspace Tabs (Brief vs Pipeline Log)
   ========================================================= */
function setWorkspaceTab(tab) {
  const showBrief = tab === 'brief';
  tabBrief.classList.toggle('is-active', showBrief);
  tabBrief.setAttribute('aria-selected', String(showBrief));
  tabDetails.classList.toggle('is-active', !showBrief);
  tabDetails.setAttribute('aria-selected', String(!showBrief));
  output.hidden = !showBrief;
  logPanel.hidden = showBrief;
}

tabBrief.addEventListener('click', () => setWorkspaceTab('brief'));
tabDetails.addEventListener('click', () => setWorkspaceTab('details'));
document.querySelector('#footer-log-link')?.addEventListener('click', () => setWorkspaceTab('details'));

/* =========================================================
   URL Input, Keyboard Shortcuts, Examples & Clipboard Paste
   ========================================================= */
function clearError() {
  errorBox.hidden = true;
  input.removeAttribute('aria-invalid');
}

input.addEventListener('input', clearError);

document.addEventListener('keydown', event => {
  if (event.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
    event.preventDefault();
    focusHeroInput();
  }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    focusHeroInput();
  }
});

pasteBtn?.addEventListener('click', async () => {
  try {
    const clip = (await navigator.clipboard.readText()).trim();
    if (clip) {
      input.value = clip;
      clearError();
      input.focus();
    }
  } catch {
    input.focus();
  }
});

for (const example of examples) {
  example.addEventListener('click', () => {
    input.value = example.dataset.url;
    clearError();
    input.focus();
  });
}

document.querySelector('#focus-hero-btn')?.addEventListener('click', focusHeroInput);
document.querySelector('#header-cta')?.addEventListener('click', event => {
  event.preventDefault();
  focusHeroInput();
});
document.querySelector('#nav-docked-cta')?.addEventListener('click', event => {
  event.preventDefault();
  focusHeroInput();
});
document.querySelector('#cta-focus-top')?.addEventListener('click', event => {
  event.preventDefault();
  focusHeroInput();
});

document.querySelector('#try-sample-btn')?.addEventListener('click', () => {
  input.value = 'https://en.wikipedia.org/wiki/Overview_effect';
  clearError();
  form.requestSubmit();
});

/* =========================================================
   Status, Loading, Result & Session History Rendering
   ========================================================= */
function setStatus(text, state) {
  statusPill.textContent = text;
  statusPill.dataset.state = state;
}

function clearLoadingTimers() {
  for (const id of loadingTimers) window.clearTimeout(id);
  loadingTimers = [];
}

function showLoading(targetUrl) {
  clearLoadingTimers();
  setWorkspaceTab('brief');
  chromeUrl.textContent = targetUrl;
  setStatus('Processing', 'loading');

  const stage = el('div', '', 'loading-stage');
  stage.append(
    el('div', '', 'spinner'),
    el('h3', 'Distilling webpage…'),
    el('p', 'Fetching HTML, stripping page clutter, and summarizing with Gemini.')
  );

  const steps = el('div', '', 'loading-steps');
  const s1 = el('div', '', 'loading-step is-active');
  s1.append(el('span', '', 'loading-step-dot'), el('span', '01 / Validating public URL & fetching HTML'));
  const s2 = el('div', '', 'loading-step');
  s2.append(el('span', '', 'loading-step-dot'), el('span', '02 / Stripping navigation & running Readability'));
  const s3 = el('div', '', 'loading-step');
  s3.append(el('span', '', 'loading-step-dot'), el('span', '03 / Synthesizing ≤100-word brief with Gemini'));
  steps.append(s1, s2, s3);
  stage.append(steps);
  output.replaceChildren(stage);

  loadingTimers.push(
    window.setTimeout(() => { s2.classList.add('is-active'); }, 900),
    window.setTimeout(() => { s3.classList.add('is-active'); }, 2200)
  );
}

function showErrorState(title, message) {
  clearLoadingTimers();
  setWorkspaceTab('brief');
  setStatus('Error', 'error');
  const stage = el('div', '', 'empty-stage');
  stage.append(
    el('h3', title),
    el('p', message)
  );
  const actions = el('div', '', 'empty-actions');
  const retryBtn = el('button', '', 'btn-secondary');
  retryBtn.type = 'button';
  retryBtn.append(el('span', 'Edit URL'), svgUse('icon-arrow-up'));
  retryBtn.addEventListener('click', focusHeroInput);
  actions.append(retryBtn);
  stage.append(actions);
  output.replaceChildren(stage);
}

function countWords(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function updateLogPanel(data, elapsedMs) {
  let host = 'Public URL';
  try { host = new URL(data.url).hostname; } catch { /* ignore */ }
  document.querySelector('#log-validation').textContent = `Resolved ${data.url} (${host})`;
  document.querySelector('#log-extraction').textContent = `Title: "${data.title}" · Extracted via Readability`;
  document.querySelector('#log-sampling').textContent = `Output: ${countWords(data.summary)} words plain-text brief`;
  document.querySelector('#log-model').textContent = elapsedMs
    ? `Completed in ${(elapsedMs / 1000).toFixed(2)}s`
    : 'Loaded from browser session history';
}

function showResult(data, elapsedMs = 0) {
  clearLoadingTimers();
  setWorkspaceTab('brief');
  chromeUrl.textContent = data.url;
  setStatus('Ready', 'ready');
  updateLogPanel(data, elapsedMs);

  const article = el('article', '', 'result-article');

  const metaBar = el('div', '', 'result-meta-bar');
  let hostname = data.url;
  try { hostname = new URL(data.url).hostname.replace(/^www\./, ''); } catch { /* ignore */ }
  const words = countWords(data.summary);

  metaBar.append(
    el('span', hostname, 'meta-badge'),
    el('span', `${words} words`, 'meta-badge is-highlight')
  );
  if (elapsedMs > 0) {
    metaBar.append(el('span', `${(elapsedMs / 1000).toFixed(1)}s`, 'meta-badge'));
  }

  const titleEl = el('h3', data.title);
  const summaryEl = el('p', data.summary, 'result-summary');

  const actions = el('div', '', 'result-actions');
  const sourceLink = el('a', '', 'action-link');
  sourceLink.href = data.url;
  sourceLink.target = '_blank';
  sourceLink.rel = 'noopener noreferrer';
  sourceLink.append(el('span', 'Open source'), svgUse('icon-external'));

  const btnGroup = el('div', '', 'result-action-group');

  const copyBtn = el('button', '', 'action-btn');
  copyBtn.type = 'button';
  copyBtn.append(svgUse('icon-copy'), el('span', 'Copy summary'));
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(data.summary);
      copyBtn.querySelector('span').textContent = 'Copied!';
      window.setTimeout(() => { copyBtn.querySelector('span').textContent = 'Copy summary'; }, 1800);
    } catch {
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(summaryEl);
      sel.removeAllRanges();
      sel.addRange(range);
      copyBtn.querySelector('span').textContent = 'Selected';
    }
  });

  const copyMdBtn = el('button', '', 'action-btn');
  copyMdBtn.type = 'button';
  copyMdBtn.append(el('span', 'Copy Markdown'));
  copyMdBtn.addEventListener('click', async () => {
    const md = `## ${data.title}\n\n${data.summary}\n\nSource: ${data.url}`;
    try {
      await navigator.clipboard.writeText(md);
      copyMdBtn.querySelector('span').textContent = 'Copied MD!';
      window.setTimeout(() => { copyMdBtn.querySelector('span').textContent = 'Copy Markdown'; }, 1800);
    } catch {
      copyMdBtn.querySelector('span').textContent = 'Unavailable';
    }
  });

  const anotherBtn = el('button', '', 'action-btn');
  anotherBtn.type = 'button';
  anotherBtn.append(svgUse('icon-arrow-up'), el('span', 'New URL'));
  anotherBtn.addEventListener('click', focusHeroInput);

  btnGroup.append(copyBtn, copyMdBtn, anotherBtn);
  actions.append(sourceLink, btnGroup);

  article.append(metaBar, titleEl, summaryEl, actions);
  output.replaceChildren(article);
}

function renderHistory() {
  if (!sessionHistory.length) {
    historyBar.hidden = true;
    historyList.replaceChildren();
    return;
  }
  historyBar.hidden = false;
  const nodes = sessionHistory.map(item => {
    const chip = el('button', '', 'history-chip');
    chip.type = 'button';
    chip.title = item.url;
    chip.append(el('span', item.title || item.url));
    chip.addEventListener('click', () => {
      input.value = item.url;
      clearError();
      showResult(item, 0);
    });
    return chip;
  });
  historyList.replaceChildren(...nodes);
}

historyClear?.addEventListener('click', () => {
  saveHistory([]);
});

renderHistory();

/* =========================================================
   Form Submission -> POST /api/summarize
   ========================================================= */
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  clearError();

  let parsedUrl;
  try {
    const raw = input.value.trim();
    if (!raw || /\s/.test(raw)) throw new Error();
    parsedUrl = new URL(/^[a-z][\w+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    if (
      !['https:', 'http:'].includes(parsedUrl.protocol) ||
      !parsedUrl.hostname.includes('.') ||
      parsedUrl.username ||
      parsedUrl.password
    ) {
      throw new Error();
    }
  } catch {
    errorBox.textContent = 'Enter a valid public webpage URL (e.g. https://example.com/article).';
    errorBox.hidden = false;
    input.setAttribute('aria-invalid', 'true');
    input.focus();
    return;
  }

  busy = true;
  input.value = parsedUrl.href;
  submit.disabled = true;
  input.readOnly = true;
  examples.forEach(b => { b.disabled = true; });
  submit.querySelector('span').textContent = 'Distilling…';

  // Smoothly scroll workspace into view so user watches live progress
  document.querySelector('#workspace').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' });
  showLoading(parsedUrl.href);

  const startedAt = performance.now();
  try {
    const response = await fetch('/api/summarize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: parsedUrl.href }),
      signal: AbortSignal.timeout(60000)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.summary) {
      throw new Error(data.error || 'The server could not complete this request. Please try again.');
    }
    const elapsedMs = Math.round(performance.now() - startedAt);
    showResult(data, elapsedMs);

    const deduped = sessionHistory.filter(item => item.url !== data.url);
    saveHistory([{ title: data.title, url: data.url, summary: data.summary }, ...deduped]);
  } catch (failure) {
    const message =
      failure.name === 'TimeoutError'
        ? 'The request timed out. Please try again.'
        : failure instanceof TypeError
          ? 'Could not reach the server. Check your connection and try again.'
          : failure.message;
    showErrorState('Couldn’t create a summary', message);
  } finally {
    busy = false;
    submit.disabled = false;
    input.readOnly = false;
    examples.forEach(b => { b.disabled = false; });
    submit.querySelector('span').textContent = 'Summarize';
  }
});

/* =========================================================
   Scroll-Driven Pixel Mosaic Dividers (Coframe Exact Match)
   ========================================================= */
function initPixelDividers() {
  const nodes = [...document.querySelectorAll('[data-pixel-divider]')];
  if (!nodes.length || reducedMotion) return;

  const easeOutCubic = q => 1 - Math.pow(1 - q, 3);
  const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
  const hash = (i, seed) => {
    let k = Math.imul((i + 1) ^ Math.imul(seed + 7, 2654435761), 2246822519);
    k ^= k >>> 13;
    k = Math.imul(k, 3266489917);
    k ^= k >>> 16;
    return (k >>> 0) / 4294967296;
  };

  const FADE = 0.22;
  const DAMP = 0.2;
  const MIN_TILE_SCALE = 0.15;

  const controllers = nodes.map(node => {
    const canvasEl = document.createElement('canvas');
    node.appendChild(canvasEl);
    const ctx = canvasEl.getContext('2d');
    const fromColor = node.dataset.from || '#FDFCFC';
    const seed = Number(node.dataset.seed || 1);

    let grid = null;
    let current = null;
    let lastDrawn = -1;
    let lastTs = null;
    let rafId = 0;

    function measure() {
      const w = node.clientWidth;
      const vw = window.innerWidth;
      const band = vw >= 768 ? 48 : 36;
      if (!w || band < 16 || !ctx) {
        grid = null;
        canvasEl.style.display = 'none';
        return;
      }

      const tileTarget = vw >= 1024 ? 8 : vw >= 768 ? 7 : 6;
      const cols = Math.ceil(w / tileTarget);
      const cellW = w / cols;
      const rows = Math.max(1, Math.floor(band / cellW + 0.15));
      const cellH = Math.min(cellW, band / rows);
      const heightPx = Math.round(rows * cellH);

      const spread = rows <= 2 ? 1.2 : Math.max(2, rows * 0.6);
      const denom = Math.max(rows - 1 + spread, 1);
      const delays = new Float32Array(cols * rows);
      let maxDelay = 0;

      for (let i = 0; i < delays.length; i++) {
        const row = Math.floor(i / cols);
        const d = (rows - 1 - row + hash(i, seed) * spread) / denom;
        delays[i] = d;
        if (d > maxDelay) maxDelay = d;
      }

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvasEl.width = Math.round(w * dpr);
      canvasEl.height = Math.round(heightPx * dpr);
      canvasEl.style.height = `${heightPx}px`;

      const xs = [];
      const ys = [];
      for (let c = 0; c <= cols; c++) xs.push(Math.round(c * cellW * dpr));
      for (let r = 0; r <= rows; r++) ys.push(Math.round((r * heightPx / rows) * dpr));

      const bandTop = node.getBoundingClientRect().top + window.scrollY;
      grid = { cols, rows, delays, total: maxDelay + FADE, xs, ys, bandTop, cw: canvasEl.width, ch: canvasEl.height };
      lastDrawn = -1;
    }

    function targetProgress() {
      if (!grid) return 0;
      const vh = window.innerHeight || 800;
      const start = grid.bandTop - vh * 0.95;
      const end = grid.bandTop - vh * 0.45;
      return clamp((window.scrollY - start) / (end - start));
    }

    function draw(progress) {
      if (!grid || progress >= 1) {
        canvasEl.style.display = 'none';
        return;
      }
      canvasEl.style.display = 'block';
      const { cols, rows, delays, total, xs, ys, cw, ch } = grid;

      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, cw, ch);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = fromColor;
      ctx.fillRect(0, 0, cw, ch);

      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000';
      const t = progress * total;

      for (let r = 0; r < rows; r++) {
        const y0 = ys[r];
        const h = ys[r + 1] - y0;
        for (let c = 0; c < cols; c++) {
          const p = clamp((t - delays[r * cols + c]) / FADE);
          if (p <= 0) continue;
          const x0 = xs[c];
          const w = xs[c + 1] - x0;
          if (p >= 1) {
            ctx.globalAlpha = 1;
            ctx.fillRect(x0, y0, w, h);
            continue;
          }
          const scale = MIN_TILE_SCALE + (1 - MIN_TILE_SCALE) * easeOutCubic(p);
          const sw = w * scale;
          const sh = h * scale;
          ctx.globalAlpha = Math.min(1, p * 1.4);
          ctx.fillRect(x0 + (w - sw) / 2, y0 + (h - sh) / 2, sw, sh);
        }
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    function tick(now) {
      rafId = 0;
      if (!grid) return;
      const dt = lastTs == null ? 0.016 : Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const target = targetProgress();
      if (current == null) current = target;
      current += (target - current) * (1 - Math.exp(-dt / DAMP));
      if (Math.abs(target - current) < 8e-4) current = target;

      if (current !== lastDrawn) {
        draw(current);
        lastDrawn = current;
      }
      if (current !== target) {
        rafId = requestAnimationFrame(tick);
      } else {
        lastTs = null;
      }
    }

    function schedule() {
      if (!rafId && grid) rafId = requestAnimationFrame(tick);
    }

    function rebuild() {
      measure();
      if (!grid) return;
      current = targetProgress();
      draw(current);
      lastDrawn = current;
    }

    rebuild();
    return { schedule, rebuild };
  });

  window.addEventListener('scroll', () => controllers.forEach(c => c.schedule()), { passive: true });
  window.addEventListener('resize', () => controllers.forEach(c => c.rebuild()), { passive: true });
  window.addEventListener('load', () => controllers.forEach(c => c.rebuild()));
}

initPixelDividers();
