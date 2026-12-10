// 사용: node shot.mjs <out.png> [dark] [eval-js]
import { spawn } from 'node:child_process';
const [out, mode = 'light', js = ''] = process.argv.slice(2);
const bin = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9400 + Math.floor(Math.random() * 400);
const p = spawn(bin, ['--headless=new', `--remote-debugging-port=${port}`, `--window-size=${process.env.SIZE ?? '1400,820'}`, '--use-angle=metal', '--enable-gpu', '--hide-scrollbars', `--user-data-dir=/tmp/claude-shot-${port}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
await sleep(1500);
const tabs = await (await fetch(`http://localhost:${port}/json`)).json();
const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const wait = new Map(); const logs = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) wait.get(m.id)(m.result); if (m.method === 'Runtime.exceptionThrown') logs.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') logs.push(m.params.args.map(a => a.value ?? a.description).join(' ')); };
const send = (method, params = {}) => new Promise(r => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
await send('Runtime.enable');
if (process.env.MOBILE) {
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
}
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: mode }] });
await send('Page.navigate', { url: process.env.URL ?? 'http://localhost:8377/index.html' });
for (let i = 0; i < 40; i++) { await sleep(500); const r = await send('Runtime.evaluate', { expression: '!!window.__camp' }); if (r.result.value) break; }
if (js) await send('Runtime.evaluate', { expression: js });
await sleep(Number(process.env.WAIT ?? 3500));
const { data } = await send('Page.captureScreenshot', { format: 'png' });
(await import('node:fs')).writeFileSync(out, Buffer.from(data, 'base64'));
console.log('saved', out, logs.length ? '\nERRORS:\n' + logs.join('\n') : '');
p.kill(); process.exit(0);
