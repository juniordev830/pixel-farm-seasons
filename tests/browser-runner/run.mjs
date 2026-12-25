// Real-time, isolated browser regression. No external requests or personal data.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { chromium } from 'playwright-core';

const files = new Map([
  ['/tests/web-browser.html', 'text/html; charset=utf-8'],
  ['/index.html', 'text/html; charset=utf-8'],
  ['/game.js', 'application/javascript; charset=utf-8'],
  ['/style.css', 'text/css; charset=utf-8'],
]);

const server = createServer(async (request, response) => {
  const type = files.get(request.url);
  if (!type || request.method !== 'GET') {
    response.writeHead(404).end();
    return;
  }
  try {
    const source = await readFile(new URL('../..' + request.url, import.meta.url));
    response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(source);
  } catch {
    response.writeHead(500).end();
  }
});
let browser;
let page;
try {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    timeout: 20_000,
    args: ['--disable-gpu', '--disable-background-networking'],
  });
  console.log('Browser:', browser.version());
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.route('**/*', route =>
    route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
  page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400 && response.url() !== origin + '/favicon.ico') {
      errors.push(response.status() + ' ' + new URL(response.url()).pathname);
    }
  });
  await page.goto(origin + '/tests/web-browser.html', { timeout: 20_000 });
  await page.waitForFunction(() => ['passed', 'failed'].includes(document.body.dataset.result), null, { timeout: 20_000 });
  const result = await page.locator('#result').textContent({ timeout: 1000 });
  console.log(result);
  assert.equal(await page.locator('body').getAttribute('data-result'), 'passed', result);
  assert.deepEqual(errors, [], 'Browser runtime errors');
} catch (error) {
  if (page) {
    try {
      console.error('Fixture status:', await page.locator('#result').textContent({ timeout: 1000 }));
    } catch { /* navigation may never have completed */ }
  }
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
