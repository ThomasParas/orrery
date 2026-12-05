// Review screenshots of interactive states: headless Chrome, driven over the DevTools
// protocol, loads a page, evaluates optional JavaScript in it, waits, and saves a PNG.
//
//   node scripts/shoot.ts <url> <out.png> [script] [waitMs] [widthxheight]
//
// e.g. node scripts/shoot.ts "http://localhost:5180/orrery/?date=2026-12-05" docs/review/x.png \
//        "__orrery.selector.selectBody('jupiter')" 2500
// The script runs once the page has loaded; `__orrery` is the DEV handle. Local only.
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const [url, out, script = '', waitArg = '2500', sizeArg = '1280x800'] = process.argv.slice(2);
if (!url || !out) {
  console.error('usage: node scripts/shoot.ts <url> <out.png> [script] [waitMs] [widthxheight]');
  process.exit(1);
}
const [width, height] = sizeArg.split('x').map(Number);
const port = 9300 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(tmpdir(), 'orrery-shoot-'));
const chrome = spawn(CHROME, [
  '--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--window-size=${width},${height}`, 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function targetSocket(): Promise<string> {
  for (let i = 0; i < 50; i++) {
    try {
      const list = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()) as { type: string; webSocketDebuggerUrl: string }[];
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* not up yet */ }
    await sleep(100);
  }
  throw new Error('Chrome did not start');
}

try {
  const ws = new WebSocket(await targetSocket());
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0;
  const pending = new Map<number, (v: unknown) => void>();
  const events: ((m: { method: string }) => void)[] = [];
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(String(e.data)) as { id?: number; result?: unknown; error?: unknown; method?: string };
    if (msg.id !== undefined) pending.get(msg.id)?.(msg.error ? Promise.reject(msg.error) : msg.result);
    else if (msg.method) events.forEach((f) => f(msg as { method: string }));
  });
  const send = (method: string, params: object = {}) =>
    new Promise<unknown>((resolve) => {
      const n = ++id;
      pending.set(n, resolve);
      ws.send(JSON.stringify({ id: n, method, params }));
    });

  await send('Page.enable');
  await send('Runtime.enable');
  const errors: string[] = [];
  events.push((m) => {
    const p = (m as unknown as { params?: { type?: string; args?: { value?: unknown; description?: string }[] } }).params;
    if (m.method === 'Runtime.consoleAPICalled' && p?.type === 'error') errors.push(p.args?.map((a) => a.value ?? a.description).join(' ') ?? '');
    if (m.method === 'Runtime.exceptionThrown') errors.push(JSON.stringify(p));
  });
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  const loaded = new Promise<void>((r) => events.push((m) => m.method === 'Page.loadEventFired' && r()));
  await send('Page.navigate', { url });
  await loaded;
  await sleep(1500);
  if (script) {
    const result = (await send('Runtime.evaluate', { expression: script, awaitPromise: true })) as { exceptionDetails?: unknown };
    if (result.exceptionDetails) errors.push(JSON.stringify(result.exceptionDetails));
  }
  await sleep(Number(waitArg));
  const shot = (await send('Page.captureScreenshot', { format: 'png' })) as { data: string };
  writeFileSync(out, Buffer.from(shot.data, 'base64'));
  console.log(`saved ${out}${errors.length ? `\nconsole errors:\n${errors.join('\n')}` : ''}`);
  ws.close();
} finally {
  chrome.kill();
}
