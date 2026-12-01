// 사용: node fps.mjs light|dark  (4초간 프레임 속도 측정)
import { spawn } from 'node:child_process';
const port = 9555;
const p = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, '--window-size=1400,820', '--use-angle=metal', '--enable-gpu', `--user-data-dir=/tmp/claude-shot-${port}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
await sleep(1500);
const tabs = await (await fetch(`http://localhost:${port}/json`)).json();
const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const wait = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) wait.get(m.id)(m.result); };
const send = (method, params = {}) => new Promise(r => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: process.argv[2] }] });
await send('Page.navigate', { url: 'http://localhost:8377/index.html' });
for (let i = 0; i < 40; i++) { await sleep(500); const r = await send('Runtime.evaluate', { expression: '!!window.__camp' }); if (r.result.value) break; }
await sleep(2000);
const r = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `new Promise(res=>{let n=0,t0=performance.now();const f=()=>{n++;if(performance.now()-t0<4000)requestAnimationFrame(f);else res((n/4).toFixed(1))};requestAnimationFrame(f)})` });
console.log(process.argv[2], 'fps', r.result.value);
p.kill(); process.exit(0);
