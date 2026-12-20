// 화면 시험을 크롬 하나에 탭 여러 개로 동시에 돌림. 로컬 서버를 직접 띄워(빈 포트) 다른 폴더와 겹치지 않음.
// 사용: node test/headless/run-cases.mjs <폴더> [probe|deep|all] [--only 정규식] [--update] [--quiet]
//   probe: test/cases.json의 한 줄 기대값 비교
//   deep : 모든 재현 페이지에서 1차 → 700ms → 2차로 채운 뒤 칸별 값·표시·인식·규칙 id·지문·단계 순서를 golden-deep/과 비교
// 시험 페이지에서 127.0.0.1 밖으로 요청이 나가면 실패
import { engineFiles } from './engine-files.mjs';
import fs from 'fs'; import http from 'http'; import os from 'os'; import path from 'path'; import { spawn } from 'child_process';
const argv = process.argv.slice(2), dir = path.resolve(argv[0] || '.'), mode = /^(probe|deep|all)$/.test(argv[1] || '') ? argv[1] : 'all';
const val = k => { const i = argv.indexOf(k); return i < 0 ? null : argv[i + 1]; };
const only = val('--only') ? new RegExp(val('--only')) : null, update = argv.includes('--update'), quiet = argv.includes('--quiet'), par = +(val('--par') || 8);
const cases = JSON.parse(fs.readFileSync(path.join(dir, 'test/cases.json'), 'utf8'));
const ENGINE_FILES = engineFiles(dir);
const GOLD = path.join(dir, 'test/headless/golden-deep');
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, s) => fs.readFile(path.join(dir, decodeURIComponent(q.url.split('?')[0])), (e, b) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': TYPE[path.extname(q.url.split('?')[0])] || 'application/octet-stream', 'cache-control': 'no-store' }); s.end(b); }));
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const host = `127.0.0.1:${srv.address().port}`;
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'pubfill-cases-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${prof}`, '--window-size=1280,2000', '--no-first-run', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
let buf = '', id = 0; const pend = {}, outside = {}; const sleep = ms => new Promise(r => setTimeout(r, ms));
chrome.stdio[4].on('data', d => { buf += d; let i; while ((i = buf.indexOf('\0')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); if (m.method === 'Network.requestWillBeSent') { const u = m.params.request.url; if (/^(https?|wss?):/.test(u) && !/^(https?|wss?):\/\/(127\.0\.0\.1|localhost)[:/]/.test(u)) (outside[m.sessionId] ||= []).push(u); } if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; } } });
const send = (method, params = {}, sessionId) => new Promise(r => { pend[++id] = r; chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); });
const DEEP = `(async () => {
  const trace1 = [], trace2 = [], S = window.SAMPLE, slim = r => r && { filled: r.filled, check: r.check, missing: r.missing, nochoice: r.nochoice, addrSearch: r.addrSearch, done: r.addressSearchDone, reason: r.addressSearchReason, rs: (r.rsTargets || []).map(x => x.field + '=' + x.value), ti: (r.tiTargets || []).map(x => x.label + '=' + x.value), photo: r.photo };
  const snap = () => { const out = [], walk = (d, pre) => { [...d.querySelectorAll('input,select,textarea,button,[role=radio],[role=listbox]')].forEach((el, i) => {
    const k = pre + i + ':' + el.tagName.toLowerCase() + ':' + (el.name || el.id || ''), box = /^(radio|checkbox)$/.test(el.type);
    const v = el.tagName === 'BUTTON' ? (el.textContent || '').trim().slice(0, 40) : box ? (el.checked ? '✓' : '') : el.type === 'file' ? String(el.files.length) : el.tagName === 'SELECT' ? (el.selectedIndex > 0 ? el.value : '') : el.getAttribute('role') ? el.getAttribute('aria-checked') : el.value;
    const m = (el.dataset && el.dataset.pubfill) || ''; if (v || m || el.__pubfillFingerprint) out.push([k, v || '', m, el.__pubfillFingerprint || ''].join(' ¦ ')); });
    [...d.querySelectorAll('iframe,frame')].forEach((f, j) => { try { if (f.contentDocument) walk(f.contentDocument, pre + 'f' + j + '/'); } catch {} }); }; walk(document, ''); return out; };
  const recs = () => window.__pubRecords().map(({ 구조, ...r }) => r.근거 === 'age' ? { ...r, 칸설명: '' } : r);
  const a = await window.__pubFill(S, { trace: trace1 }); const s1 = snap(), r1 = recs(); await new Promise(r => setTimeout(r, 700));
  const b = await window.__pubFill(S, { overwrite: false, keepMarks: true, trace: trace2 }); await new Promise(r => setTimeout(r, 500));
  return JSON.stringify({ first: slim(a), second: slim(b), trace1, trace2, 값1: s1, 값2: snap(), 인식1: r1, 인식2: recs() }, null, 1);
})()`;
const jobs = [];
if (mode !== 'deep') for (const c of cases.probe) if (!only || only.test(c.id)) jobs.push({ ...c, kind: 'probe', expr: fs.readFileSync(path.join(dir, c.probe), 'utf8') });
if (mode !== 'probe') for (const p of cases.deep) if (!only || only.test(p)) jobs.push({ kind: 'deep', id: p, page: p, expr: DEEP });
const fails = [], got = {};
async function one(j) {
  const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
  const { result: { sessionId: s } } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Emulation.setFocusEmulationEnabled', { enabled: true }, s); await send('Network.enable', {}, s);
  await send('Page.navigate', { url: `http://${host}${j.page}` }, s); await sleep(1500);
  // 엔진이나 가짜 프로필을 불러오지 않는 페이지에는 직접 넣음
  if (j.kind === 'deep' || j.inject) {
    const has = async x => (await send('Runtime.evaluate', { expression: `typeof window.${x} !== 'undefined'`, returnByValue: true }, s)).result.result.value;
    const put = async f => send('Runtime.evaluate', { expression: fs.readFileSync(path.join(dir, f), 'utf8') + '\n;0' }, s);
    if (!await has('SAMPLE')) await put('test/sample.js');
    if (!await has('__pubFill')) for (const f of ENGINE_FILES) await put(f);
  }
  const r = await Promise.race([send('Runtime.evaluate', { expression: j.expr, awaitPromise: true, returnByValue: true }, s), sleep(45000).then(() => ({ error: { message: '45초 안에 끝나지 않음' } }))]);
  let v = r.error ? 'ERR ' + r.error.message : r.result.exceptionDetails ? 'EXC ' + JSON.stringify(r.result.exceptionDetails).slice(0, 300) : typeof r.result.result.value === 'string' ? r.result.result.value : JSON.stringify(r.result.result.value);
  await send('Target.closeTarget', { targetId });
  v = v.split(host).join('{host}'); const ext = outside[s];
  if (ext) fails.push(`${j.kind} ${j.id}: 외부 요청 ${[...new Set(ext)].slice(0, 2).join(' ')}`);
  if (j.kind === 'probe') { v = v.split('\n').pop(); got[j.id] = v; if (j.want == null) { if (!update) fails.push(`probe ${j.id}: 기대값 없음`); } else if (v !== j.want) fails.push(`probe ${j.id}\n   기대 ${j.want.slice(0, 400)}\n   실제 ${v.slice(0, 400)}`); return; }
  // 만 나이는 날짜에 따라 바뀌므로 가림
  v = v.replace(/(¦? ?)(\d+:input:(?:age|.*[Aa]ge)\b[^"]*? ¦ )\d+/g, '$1$2(나이)');
  const f = path.join(GOLD, j.page.replace('/test/', '').replace(/[^\w.-]+/g, '_') + '.json');
  if (update) { fs.mkdirSync(GOLD, { recursive: true }); fs.writeFileSync(f, v + '\n'); return; }
  if (!fs.existsSync(f)) { fails.push(`deep ${j.page}: 정답 파일 없음`); return; }
  const A = fs.readFileSync(f, 'utf8').trimEnd().split('\n'), B = v.split('\n');
  if (A.join('\n') !== B.join('\n')) { const n = A.findIndex((l, i) => l !== B[i]); fails.push(`deep ${j.page} (${n + 1}번째 줄부터 다름)\n   정답 ${(A[n] || '').trim().slice(0, 260)}\n   실제 ${(B[n] || '').trim().slice(0, 260)}`); }
}
const q = [...jobs]; await Promise.all(Array.from({ length: par }, async () => { while (q.length) await one(q.shift()); }));
if (update) { for (const c of cases.probe) if (c.want == null && got[c.id]) c.want = got[c.id]; fs.writeFileSync(path.join(dir, 'test/cases.json'), JSON.stringify(cases, null, 1) + '\n'); }
if (!quiet) for (const f of fails) console.log('FAIL', f); else console.log(fails.map(f => f.split('\n')[0]).join('; ').slice(0, 300));
console.log(`합계 ${jobs.length} 실패 ${fails.length}`);
chrome.kill(); srv.close(); await sleep(300); fs.rmSync(prof, { recursive: true, force: true }); process.exit(fails.length ? 1 : 0);
