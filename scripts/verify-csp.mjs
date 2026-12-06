#!/usr/bin/env node
/**
 * Pre-deploy CSP / inline-content check.
 *
 * Verifies that the built HTML has no inline scripts or event handlers except
 * the structured-data block, that the structured-data hash is present in the
 * CSP, and that local script references exist in dist.
 *
 * Usage: npm run verify:csp
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = process.cwd();
const dist = path.join(root, 'dist');
const htmlPath = path.join(dist, 'index.html');
const headersPath = path.join(dist, '_headers');

const fail = (message) => {
  console.error(`✘ ${message}`);
  process.exitCode = 1;
};

const ok = (message) => console.log(`✓ ${message}`);

if (!fs.existsSync(htmlPath)) {
  fail('dist/index.html is missing; run npm run build first.');
  process.exit(1);
}
if (!fs.existsSync(headersPath)) {
  fail('dist/_headers is missing.');
  process.exit(1);
}

const html = fs.readFileSync(htmlPath, 'utf8');
const headers = fs.readFileSync(headersPath, 'utf8');
const cspLine = headers.split('\n').find(line => /^\s*Content-Security-Policy:/i.test(line));
if (!cspLine) {
  fail('No Content-Security-Policy header found in dist/_headers.');
  process.exit(1);
}

const csp = cspLine.replace(/^\s*Content-Security-Policy:\s*/i, '').trim();
const directives = Object.fromEntries(
  csp.split(';').map(part => {
    const [name, ...values] = part.trim().split(/\s+/);
    return [name, values];
  }).filter(([name]) => name)
);

const scriptSrc = directives['script-src'] || [];
if (scriptSrc.includes("'unsafe-inline'")) {
  fail("script-src contains 'unsafe-inline'.");
} else {
  ok("script-src does not allow unsafe-inline.");
}

const styleSrc = directives['style-src'] || [];
const hasInlineStyle = /<style[\s>]/i.test(html);
if (hasInlineStyle && !styleSrc.includes("'unsafe-inline'")) {
  fail('Inline CSS is present but style-src lacks unsafe-inline.');
} else if (hasInlineStyle) {
  ok('Inline critical CSS is covered by style-src unsafe-inline.');
}

const inlineHandlers = [...html.matchAll(/\son[a-z]+\s*=/gi)];
if (inlineHandlers.length) {
  fail(`Found ${inlineHandlers.length} inline event handler(s) in index.html.`);
} else {
  ok('No inline event handlers in index.html.');
}

const inlineScripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(match => !/\bsrc\s*=/i.test(match[1]))
  .map(match => ({ attrs: match[1], body: match[2] }));

const structuredData = inlineScripts.filter(script => /type=["']application\/ld\+json["']/i.test(script.attrs));
const executableInline = inlineScripts.filter(script => !/type=["']application\/ld\+json["']/i.test(script.attrs));

if (executableInline.length) {
  fail(`Found ${executableInline.length} executable inline script(s).`);
} else {
  ok('No executable inline scripts in index.html.');
}

for (const script of structuredData) {
  const hash = `'sha256-${crypto.createHash('sha256').update(script.body).digest('base64')}'`;
  if (!scriptSrc.includes(hash)) {
    fail(`Structured-data hash missing from script-src: ${hash}`);
  } else {
    ok(`Structured-data hash is allowed: ${hash.slice(0, 24)}…`);
  }
}

const localScripts = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)].map(m => m[1]);
for (const src of localScripts) {
  if (src.startsWith('http://') || src.startsWith('https://')) continue;
  const file = path.join(dist, src.replace(/^\//, ''));
  if (!fs.existsSync(file)) {
    fail(`Local script does not exist: ${src}`);
  }
}

const connectSrc = directives['connect-src'] || [];
for (const origin of ['https://archive.org', 'https://*.archive.org', 'https://api.allorigins.win']) {
  if (!connectSrc.includes(origin)) {
    fail(`connect-src is missing ${origin}.`);
  }
}
ok(`connect-src includes the app's remote MIDI origins.`);

const fontSrc = directives['font-src'] || [];
if (!fontSrc.includes("'self'")) {
  fail("font-src does not include 'self'.");
} else {
  ok('font-src includes self.');
}

console.log(`\nCSP: ${csp}`);
if (!process.exitCode) console.log('\nCSP verification passed.');
