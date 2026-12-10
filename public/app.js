const form = document.querySelector('#source-form');
const input = document.querySelector('#url');
const submit = document.querySelector('#submit');
const error = document.querySelector('#url-error');
const output = document.querySelector('#output');
const status = document.querySelector('#status');
const examples = [...document.querySelectorAll('[data-url]')];
const help = document.querySelector('#help');
let busy = false;

document.querySelector('#help-open').addEventListener('click', () => help.showModal());
document.querySelector('#help-close').addEventListener('click', () => help.close());
help.addEventListener('click', event => {
  const box = help.getBoundingClientRect();
  if (event.target === help && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) help.close();
});

function clearError() {
  error.hidden = true;
  input.removeAttribute('aria-invalid');
}
input.addEventListener('input', clearError);
for (const example of examples) {
  example.addEventListener('click', () => {
    input.value = example.dataset.url;
    clearError();
    input.focus();
  });
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function setStatus(text, state) {
  status.textContent = text;
  status.dataset.state = state;
}

function showMessage(title, description, loading) {
  const panel = element('div', '', 'empty');
  if (loading) panel.append(element('div', '', 'spinner'));
  panel.append(element('h3', title), element('p', description));
  output.replaceChildren(panel);
}

function showResult(data) {
  const result = element('div', '', 'result');
  const actions = element('div', '', 'result-actions');
  const source = element('a', 'Open source');
  source.href = data.url;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  const copy = element('button', 'Copy summary');
  copy.type = 'button';
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(data.summary);
      copy.textContent = 'Copied!';
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(result.querySelector('p'));
      selection.removeAllRanges();
      selection.addRange(range);
      copy.textContent = 'Text selected';
    }
  });
  actions.append(source, copy);
  result.append(element('h3', data.title), element('p', data.summary), actions);
  output.replaceChildren(result);
  setStatus('Ready', 'ready');
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  clearError();
  let url;
  try {
    const raw = input.value.trim();
    if (!raw || /\s/.test(raw)) throw new Error();
    url = new URL(/^[a-z][\w+.-]*:/i.test(raw) ? raw : 'https://' + raw);
    if (!['https:', 'http:'].includes(url.protocol) || !url.hostname.includes('.') || url.username || url.password) throw new Error();
  } catch {
    error.textContent = 'Enter a valid public webpage URL.';
    error.hidden = false;
    input.setAttribute('aria-invalid', 'true');
    input.focus();
    return;
  }
  busy = true;
  input.value = url.href;
  submit.disabled = true;
  input.readOnly = true;
  examples.forEach(button => { button.disabled = true; });
  submit.querySelector('span').textContent = 'Loading…';
  setStatus('Processing', 'loading');
  showMessage('Preparing your summary', 'Reading the page and summarizing it with Gemini…', true);
  try {
    const response = await fetch('/api/summarize', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: url.href }), signal: AbortSignal.timeout(60000)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.summary) throw new Error(data.error || 'The server could not complete this request. Please try again.');
    showResult(data);
  } catch (failure) {
    setStatus('Error', 'error');
    const message = failure.name === 'TimeoutError' ? 'The request timed out. Please try again.' :
      failure instanceof TypeError ? 'Could not reach the server. Check your connection and try again.' : failure.message;
    showMessage('Couldn’t create a summary', message, false);
  } finally {
    busy = false;
    submit.disabled = false;
    input.readOnly = false;
    examples.forEach(button => { button.disabled = false; });
    submit.querySelector('span').textContent = 'Summarize';
  }
});
