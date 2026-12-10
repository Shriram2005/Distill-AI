import test from 'node:test';
import assert from 'node:assert/strict';
import https from 'node:https';
import { Readable } from 'node:stream';
import { EventEmitter } from 'node:events';
import handler from '../api/summarize.js';
import { validateUrl, extractPage } from '../lib/scrape.js';

const paragraph = 'Researchers observing marine habitats recorded changes in the timing of seasonal migrations. Their article describes the observations and discusses how the results could guide future surveys.';
const html = '<html><head><title>Marine survey</title></head><body><nav>Account settings</nav><article><h1>Marine survey</h1><p>' + paragraph + '</p></article><footer>Subscribe now</footer></body></html>';

async function request(body, method = 'POST') {
  const res = { code: 200, headers: {}, setHeader(k,v) { this.headers[k] = v; }, status(code) { this.code = code; return this; }, json(data) { this.data = data; } };
  await handler({ method, headers: { 'content-type': 'application/json' }, body }, res);
  return res;
}

function mockPage(t, code = 200, headers = { 'content-type': 'text/html' }) {
  t.mock.method(https, 'get', (_url, _options, resolve) => {
    const response = Readable.from([Buffer.from(html)]);
    Object.assign(response, { statusCode: code, headers });
    queueMicrotask(() => resolve(response));
    return new EventEmitter();
  });
}

test('accepts public HTTPS and rejects non-public targets and nonstandard ports', () => {
  assert.equal(validateUrl('https://example.org/read#part').href, 'https://example.org/read');
  for (const url of ['file:///article', 'http://localhost', 'http://127.0.0.1', 'http://[::1]', 'https://example.org:8080', 'https://user@example.org']) {
    assert.throws(() => validateUrl(url), { status: 400 });
  }
});

test('extracts article prose and drops navigation and footer', () => {
  const page = extractPage(html, 'text/html', 'https://example.org/');
  assert.equal(page.title, 'Marine survey');
  assert.ok(page.text.includes(paragraph));
  assert.doesNotMatch(page.text, /Account settings|Subscribe now/);
  assert.throws(() => extractPage('Too short', 'text/plain', page.url), { status: 422 });
});

test('validates method and body', async () => {
  assert.equal((await request({}, 'GET')).code, 405);
  assert.equal((await request('{')).code, 400);
  assert.equal((await request({})).code, 400);
});

test('reports missing server key', async t => {
  const key = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  t.after(() => { if (key !== undefined) process.env.GEMINI_API_KEY = key; });
  assert.equal((await request({ url: 'https://example.org/' })).code, 503);
});

function keyFixture(t) {
  const saved = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'fixture';
  t.after(() => { if (saved === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = saved; });
}

test('passes the extracted text to Gemini and returns the generated summary', async t => {
  keyFixture(t);
  mockPage(t);
  const summary = 'The survey documents changes in the timing of marine migrations.';
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.match(url, /:generateContent$/);
    assert.equal(options.headers['x-goog-api-key'], 'fixture');
    const payload = JSON.parse(options.body);
    assert.match(payload.contents[0].parts[0].text, /seasonal migrations/);
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: summary }] } }] });
  });
  const res = await request({ url: 'https://example.org/article' });
  assert.equal(res.code, 200);
  assert.deepEqual(res.data, { title: 'Marine survey', url: 'https://example.org/article', summary });
});

test('checks the destination on redirects', async t => {
  keyFixture(t);
  mockPage(t, 302, { location: 'http://127.0.0.1/' });
  assert.equal((await request({ url: 'https://example.org/' })).code, 400);
});

test('propagates Gemini quota exhaustion', async t => {
  keyFixture(t);
  mockPage(t);
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 429 }));
  assert.equal((await request({ url: 'https://example.org/' })).code, 429);
});
