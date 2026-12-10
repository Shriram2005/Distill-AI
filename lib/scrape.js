import http from 'node:http';
import https from 'node:https';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import ipaddr from 'ipaddr.js';
import { parseHTML } from 'linkedom';
import { Readability } from '@mozilla/readability';

export class ServiceError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const publicOnly = () => new ServiceError(400, 'Enter a public webpage URL using HTTP or HTTPS.');
const byteLimit = 3 * 1024 * 1024;

export function publicAddress(address) {
  const ip = ipaddr.parse(address);
  if (ip.range() !== 'unicast') return false;
  return ip.kind() === 'ipv4' || (ip.match(ipaddr.parse('2000::'), 3)
    && !ip.match(ipaddr.parse('2001::'), 23) && !ip.match(ipaddr.parse('3fff::'), 20));
}

export function validateUrl(value) {
  if (typeof value !== 'string' || value.length > 4096) throw publicOnly();
  let url;
  try { url = new URL(value); } catch { throw publicOnly(); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port) throw publicOnly();
  const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (isIP(host) ? !publicAddress(host) : !host.includes('.') || /\.(localhost|local|internal)$/i.test(host)) throw publicOnly();
  url.hash = '';
  return url;
}

// Supply the approved address directly to the socket so it cannot resolve a second time.
function publicLookup(host, options, callback) {
  lookup(host, { all: true }).then(addresses => {
    if (!addresses.length || addresses.some(({ address }) => !publicAddress(address))) return callback(publicOnly());
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  }, callback);
}

function getResponse(url, signal) {
  const client = url.protocol === 'https:' ? https : http;
  return new Promise((resolve, reject) => {
    client.get(url, {
      agent: false, lookup: publicLookup, signal,
      headers: {
        'User-Agent': 'Distill/1.0 (webpage summarizer)',
        Accept: 'text/html, application/xhtml+xml, text/plain;q=0.8',
        'Accept-Encoding': 'identity'
      }
    }, resolve).on('error', reject);
  });
}

export function extractPage(body, type, url) {
  let title = new URL(url).hostname;
  let content = body;
  if (type !== 'text/plain') {
    const { document } = parseHTML(body);
    title = document.querySelector('title')?.textContent.trim() || title;
    document.querySelectorAll('script,style,nav,footer,aside,form,noscript,template,svg,iframe,[hidden],[aria-hidden="true"]').forEach(el => el.remove());
    const article = new Readability(document.cloneNode(true)).parse();
    const main = document.querySelector('main,article,[role="main"]') || document.body;
    const fallback = main?.innerText || '';
    content = article?.textContent?.trim().length >= 120 ? article.textContent : fallback;
    title = article?.title?.trim() || title;
  }
  content = content.replace(/\s+/g, ' ').trim();
  if (content.length < 80) throw new ServiceError(422, 'This page has too little readable text. Try a public article that loads without signing in or running JavaScript.');
  // Sample the entire page when it exceeds the model input budget.
  if (content.length > 48000) {
    const chunks = Array.from({ length: 8 }, (_, i) => {
      const start = Math.round(i * (content.length - 6000) / 7);
      return content.slice(start, start + 6000);
    });
    content = chunks.join('\n[…]\n');
  }
  return { title: title.slice(0, 240), text: content, url: url.toString() };
}

export async function scrape(value) {
  let url = validateUrl(value);
  const signal = AbortSignal.timeout(14000);
  try {
    for (let hop = 0; hop <= 5; hop++) {
      const response = await getResponse(url, signal);
      try {
        if ([301,302,303,307,308].includes(response.statusCode) && response.headers.location) {
          url = validateUrl(new URL(response.headers.location, url).href);
          continue;
        }
        if (response.statusCode < 200 || response.statusCode >= 300) throw new ServiceError(422, 'The website declined the request or the page is unavailable. Try another public URL.');
        const type = response.headers['content-type']?.split(';')[0].trim().toLowerCase();
        if (!['text/html','application/xhtml+xml','text/plain'].includes(type)) throw new ServiceError(415, 'Choose a webpage or a plain-text article.');
        if (Number(response.headers['content-length']) > byteLimit) throw new ServiceError(413, 'This page is too large to process.');
        const chunks = [];
        let size = 0;
        for await (const chunk of response) {
          size += chunk.length;
          if (size > byteLimit) throw new ServiceError(413, 'This page is too large to process.');
          chunks.push(chunk);
        }
        const encoding = response.headers['content-type'].match(/charset=["']?([\w-]+)/i)?.[1];
        let decoder;
        try { decoder = new TextDecoder(encoding); } catch { decoder = new TextDecoder(); }
        return extractPage(decoder.decode(Buffer.concat(chunks)), type, url);
      } finally { response.destroy(); }
    }
    throw new ServiceError(422, 'This webpage redirects too many times.');
  } catch (error) {
    if (error instanceof ServiceError) throw error;
    if (signal.aborted) throw new ServiceError(504, 'The webpage took too long to respond. Try again.');
    throw new ServiceError(422, 'Could not read this webpage. Check the URL or try a different page.');
  }
}
