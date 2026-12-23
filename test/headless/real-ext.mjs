// 실제 확장 검사: 진짜 크롬(헤드리스)에 확장을 올리고 가짜 정보(test/sample.js)로
//  ① 설정 화면: 잠금 암호 정하기 → 증명사진 저장 → 잠갔다 다시 열어도 남는지
//  ② 팝업: '칸 알려 주기'가 시작되는지(파란 표시), '이 페이지 채우기'가 채우는지(지원 기록은 2026-11-20에 기능을 빼서 남기지 않아야 함)
// 사용: node test/headless/real-ext.mjs <확장폴더> [실제 Greenhouse 지원서 주소...]   (로컬 서버 필요: 포트는 WEB, 기본 8765)
//  ③ 주소를 주면: 실제 공개 지원서에서 팝업 채우기 → 선택 목록(chrome.debugger 경로)이 골라졌는지. 제출은 누르지 않습니다.
// 확장은 고치지 않은 그대로 올리고(배포 제외 파일만 뺀 복사본), 팝업은 CDP Extensions.triggerAction으로
// 실제 툴바 버튼을 눌러 엽니다(activeTab 권한도 실제와 같게 생김).
import fs from 'fs'; import os from 'os'; import path from 'path'; import { spawn, execFileSync } from 'child_process';
const [,, dir, ...ghUrls] = process.argv;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'realext-'));
const ext = path.join(tmp, 'ext');
const SKIP = new Set(['test', 'native', 'dist', 'guide', 'demo', '발표자료', '.git', '.github', 'node_modules']);
fs.cpSync(dir, ext, { recursive: true, filter: src => { const rel = path.relative(dir, src); return !rel || !SKIP.has(rel.split(path.sep)[0]) && !/\.(md|sh)$/.test(rel); } });
// 사진: 안내서 그림 하나를 JPEG로(가짜 그림)
const jpg = path.join(tmp, 'photo.jpg');
execFileSync('sips', ['-s', 'format', 'jpeg', path.join(dir, 'guide/images/01-extensions.png'), '--out', jpg], { stdio: 'ignore' });

const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', `--user-data-dir=${path.join(tmp, 'prof')}`, '--window-size=1280,1200', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
const pipeOut = chrome.stdio[3], pipeIn = chrome.stdio[4];
let buf = '', id = 0; const pend = {}; const errs = [], cspErrs = [];
const names = {};
pipeIn.on('data', d => {
  buf += d; let i;
  while ((i = buf.indexOf('\0')) >= 0) {
    const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
    if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; continue; }
    const who = names[m.sessionId] || '?';
    if (m.method === 'Log.entryAdded' && /violates|javascript url/i.test(m.params.entry.text)) cspErrs.push(`${who}: ${m.params.entry.text}`.slice(0, 160));
    if (m.method === 'Runtime.exceptionThrown') { const x = m.params.exceptionDetails || {}; errs.push(`${who}: ${(x.exception && x.exception.description) || x.text}`.slice(0, 300)); }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push(`${who}: ${m.params.args.map(a => a.value ?? a.description ?? '').join(' ')}`.slice(0, 300));
  }
});
const send = (method, params = {}, sessionId) => new Promise(r => { const i = ++id; pend[i] = r; pipeOut.write(JSON.stringify({ id: i, method, params, sessionId }) + '\0'); });
async function open(url, name) {
  const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
  const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });
  names[sessionId] = name;
  await send('Runtime.enable', {}, sessionId); await send('Page.enable', {}, sessionId); await send('DOM.enable', {}, sessionId);
  await send('Page.navigate', { url }, sessionId);
  return { sessionId, targetId };
}
const ev = async (s, expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true }, s);
  if (r.error) return { error: r.error.message };
  return r.result.exceptionDetails ? { error: (r.result.exceptionDetails.exception || {}).description || r.result.exceptionDetails.text } : r.result.result.value;
};
async function waitFor(s, expr, ms = 15000) { const t = Date.now(); while (Date.now() - t < ms) { const v = await ev(s, expr); if (v && !v.error) return v; await sleep(250); } return null; }

let EXTID = '';
// 실제 툴바 버튼 누르기 → 열린 팝업에 붙기
async function popupFor(pageUrl) {
  const tabs = (await send('Target.getTargets', { filter: [{ type: 'tab' }] })).result.targetInfos;
  const tab = tabs.find(x => x.url.startsWith(pageUrl));
  if (!tab) throw new Error('탭 없음: ' + pageUrl);
  const before = new Set((await send('Target.getTargets')).result.targetInfos.map(x => x.targetId));
  const tr = await send('Extensions.triggerAction', { id: EXTID, targetId: tab.targetId });
  if (tr.error) throw new Error('툴바 버튼 실패: ' + tr.error.message);
  let info; for (let i = 0; i < 40 && !info; i++) { await sleep(150); info = (await send('Target.getTargets')).result.targetInfos.find(x => !before.has(x.targetId) && x.url.endsWith('/popup.html')); }
  if (!info) throw new Error('팝업이 열리지 않음');
  const { result: { sessionId } } = await send('Target.attachToTarget', { targetId: info.targetId, flatten: true });
  names[sessionId] = 'popup'; await send('Runtime.enable', {}, sessionId);
  await waitFor(sessionId, `document.readyState === 'complete' && !!window.PubVault`);
  return { s: sessionId, close: () => send('Target.closeTarget', { targetId: info.targetId }) };
}
const R = { ok: false, steps: {} };
try {
  const load = await send('Extensions.loadUnpacked', { path: ext });
  if (load.error) throw new Error('확장 올리기 실패: ' + load.error.message);
  EXTID = load.result.id; const EXT = `chrome-extension://${EXTID}`;
  const PASS = 'fake-pass-' + Date.now(); // 시험용 임시 잠금 암호(저장하지 않음)

  // ① 설정 화면: 잠금 암호 정하기
  const o = (await open(`${EXT}/options.html`, 'options')).sessionId;
  await waitFor(o, `!document.getElementById('gate').classList.contains('hidden')`);
  await ev(o, `pass1.value = pass2.value = ${JSON.stringify(PASS)}; gateBtn.click(); true`);
  R.steps.create = !!(await waitFor(o, `!document.getElementById('app').classList.contains('hidden') && document.querySelectorAll('section').length > 2`, 30000));
  // 가짜 정보 넣기(시험용 sample.js)
  await ev(o, fs.readFileSync(path.join(dir, 'test/sample.js'), 'utf8') + '\n;true');
  await ev(o, `PubVault.save(window.SAMPLE).then(() => location.reload(), e => String(e))`);
  await sleep(1500);
  await waitFor(o, `!document.getElementById('app').classList.contains('hidden') && !!document.querySelector('#photoBox')`, 20000);
  // 증명사진 고르기(파일 칸에 그림 넣기 → 화면이 450×600 JPEG로 만듦)
  const { result: { root } } = await send('DOM.getDocument', { depth: -1 }, o);
  const q = await send('DOM.querySelector', { nodeId: root.nodeId, selector: 'section input#photoFile' }, o);
  await send('DOM.setFileInputFiles', { files: [jpg], nodeId: q.result.nodeId }, o);
  R.steps.photoPicked = !!(await waitFor(o, `/^data:image\\/jpeg;base64,/.test(document.querySelector('[data-key="photo"]').value)`));
  // 저장
  await ev(o, `save.click(); true`);
  await sleep(1500);
  // 잠갔다가 설정 화면을 새로 열어 잠금 해제 → 남아 있는지
  await ev(o, `lock.click(); true`); await sleep(500);
  await send('Page.navigate', { url: `${EXT}/options.html` }, o);
  await waitFor(o, `!document.getElementById('gate').classList.contains('hidden') && document.getElementById('gateTitle').textContent === '잠금 해제'`);
  await ev(o, `pass1.value = ${JSON.stringify(PASS)}; gateBtn.click(); true`);
  const kept = await waitFor(o, `PubVault.load().then(p => { if (document.getElementById('app').classList.contains('hidden')) return null; const img = document.querySelector('#photoBox img'); return img ? { photo: true, twitter: !!p.twitter } : null; })`, 30000);
  R.steps.reopen = kept;
  R.steps.photoKept = !!(kept && kept.photo);
  R.steps.twitterKept = !!(kept && kept.twitter);

  // ② 팝업: 칸 알려 주기, 채우기
  const page = (await open(`http://127.0.0.1:${process.env.WEB || 8765}/test/form.html`, 'form')).sessionId;
  await waitFor(page, `document.readyState === 'complete'`);
  let pp = await popupFor(`http://127.0.0.1:${process.env.WEB || 8765}/test/form.html`); const pop = pp.s;
  await ev(pop, `document.getElementById('teach').click(); true`);
  const teachMsg = await waitFor(pop, `/파란 테두리|찾지 못했습니다|실행할 수 없습니다/.test(out.textContent) ? out.textContent : null`);
  const marked = await ev(page, `[...document.querySelectorAll('input,select,textarea,td,dd,li,div,button')].filter(e => /31, 94, 255/.test(e.style.boxShadow)).length`);
  R.steps.teach = { started: /파란 테두리/.test(teachMsg || ''), marked };
  await pp.close();
  // 칸 알려 주기 끝내기(Esc) → 팝업 다시 열어 채우기
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }, page);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }, page);
  await sleep(300);
  pp = await popupFor(`http://127.0.0.1:${process.env.WEB || 8765}/test/form.html`);
  await ev(pp.s, `out.textContent = ''; document.getElementById('fill').click(); true`);
  const fillMsg = await waitFor(pp.s, `/채운 칸|실행할 수 없습니다/.test(out.textContent) ? out.textContent : null`, 30000);
  const filled = await ev(page, `[...document.querySelectorAll('input:not([type=hidden]):not([type=file]),select,textarea')].filter(e => e.type === 'checkbox' || e.type === 'radio' ? e.checked : !!e.value).length`);
  await sleep(800);
  const rec = await ev(pp.s, `PubVault.load().then(p => !!p.applications)`);
  R.steps.fill = { message: (fillMsg || '').split('\n')[0], filled, noRecord: rec === false };
  await pp.close();

  // ②-b. 신뢰 입력(isTrusted:true) 전용 폼: JS 합성 입력이 거부된 칸을 chrome.debugger 실제 키 입력으로 채우는지 확인
  const tiTab = await open(`http://127.0.0.1:${process.env.WEB || 8765}/test/trusted-input.html`, 'trusted');
  await waitFor(tiTab.sessionId, `document.readyState === 'complete' && !!document.getElementById('ti_name')`);
  const tp = await popupFor(`http://127.0.0.1:${process.env.WEB || 8765}/test/trusted-input.html`);
  await ev(tp.s, `out.textContent = ''; document.getElementById('fill').click(); true`);
  await waitFor(tp.s, `/채운 칸|실행할 수 없습니다/.test(out.textContent) ? out.textContent : null`, 30000);
  await sleep(500);
  const tiRes = await ev(tiTab.sessionId, `({ name: ti_name.dataset.trusted || '', zip: ti_zip.dataset.trusted || '', email: ti_email.dataset.trusted || '', pw: ti_pw.value || '' })`);
  R.steps.trustedInput = tiRes;
  await tp.close(); await send('Target.closeTarget', { targetId: tiTab.targetId });

  // ②-b2. React 선택 목록(Greenhouse형): 팝업 → 백그라운드(debugger-fill.js)가 실제 키 입력으로 열고 고름. 제출은 누르지 않음
  const rsUrl = `http://127.0.0.1:${process.env.WEB || 8765}/test/react-select.html`;
  const rsTab = await open(rsUrl, 'react-select');
  await waitFor(rsTab.sessionId, `document.readyState === 'complete' && !!document.getElementById('school--0')`);
  const rsp = await popupFor(rsUrl);
  await ev(rsp.s, `out.textContent = ''; document.getElementById('fill').click(); true`);
  await waitFor(rsp.s, `/채운 칸|실행할 수 없습니다/.test(out.textContent) ? out.textContent : null`, 60000);
  R.steps.reactSelect = await ev(rsTab.sessionId, `({ picked: ['school--0', 'degree--0', 'start-month--0'].map(i => (document.getElementById(i).parentElement.querySelector('.select__single-value') || {}).textContent || '-').join(' / '), submits: window.submits })`);
  await rsp.close(); await send('Target.closeTarget', { targetId: rsTab.targetId });

  // ②-b3. 화면 구조 복사: 채운 뒤에도 가짜 프로필 값이 하나도 나오지 않는지(팝업과 같은 길), 5초 뒤 복사가 끝나는지
  const shUrl = `http://127.0.0.1:${process.env.WEB || 8765}/test/form.html?shape=1`;
  const shTab = await open(shUrl, 'shape');
  await waitFor(shTab.sessionId, `document.readyState === 'complete'`);
  const shp = await popupFor(shUrl);
  await ev(shp.s, `out.textContent = ''; document.getElementById('fill').click(); true`);
  await waitFor(shp.s, `/채운 칸|실행할 수 없습니다/.test(out.textContent) ? out.textContent : null`, 30000);
  R.steps.shape = await ev(shp.s, `(async () => {
    const p = await PubVault.load(), tab = await activeTab(), raw = await PubShapeCopy.collect(tab, null), r = await PubShapeCopy.collect(tab, p);
    const vals = []; const walk = v => { if (typeof v === 'string' && !/^data:/.test(v)) vals.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); }; walk(p);
    const leak = t => [...new Set(vals)].filter(v => v.length >= 4 && t.includes(v) && !PubShapeCopy.LABELS.has(v));
    return { rows: r.rows, size: r.text.length, leakRaw: leak(raw.text), leak: leak(r.text), digits: (r.text.split('\\n').slice(2).join(' ').replace(/(name|id|class|maxlength|size|tabindex)="[^"]*"/g, '').match(/\\d{3,}/g) || []).length, scrub: PubShapeCopy.scrub('a 홍길동 b 서울특별시', { name: '홍길동' }).text };
  })()`);
  await shp.close();
  { const bi = (await send('Target.getTargets')).result.targetInfos.find(x => x.type === 'service_worker' && x.url.startsWith(EXT)); const { result: { sessionId: s3 } } = await send('Target.attachToTarget', { targetId: bi.targetId, flatten: true }); names[s3] = 'background'; R.steps.shapeLater = await ev(s3, `(async () => { const ts = await chrome.tabs.query({}); const t = ts.find(x => (x.url || '').includes('form.html?shape=1')); const r = await self.__pubCopyShapeLater(t.id, 1); return { ok: r.ok, error: r.error, badge: await chrome.action.getBadgeText({ tabId: t.id }) }; })()`); }
  await send('Target.closeTarget', { targetId: shTab.targetId });

  // ②-b4. javascript: 링크로 된 버튼: 확장이 눌러도 크롬이 막지 않고(확장 오류 목록에 남지 않음) 사이트 함수가 실제로 불리는지
  R.steps.jsLink = {};
  for (const kind of ['void', 'code', 'afterConfirm', 'afterFill', 'stale']) {
    const variant = kind === 'stale' ? 'bare=1&same=1&js=code&stale=1'
      : kind === 'afterFill' ? 'bare=1&same=1&js=code&afterFill=1'
      : kind === 'afterConfirm' ? 'bare=1&same=1&js=code' : 'text=1&js=' + kind;
    const u = `http://127.0.0.1:${process.env.WEB || 8765}/test/school-popup.html?opt=a&${variant}`, jt = await open(u, 'js-' + kind);
    await send('Log.enable', {}, jt.sessionId);
    await waitFor(jt.sessionId, `document.readyState === 'complete'`);
    const jp = await popupFor(u);
    // 임시 시험용 팝업에만 가짜 학력의 지역을 지정. 디스크의 가짜 프로필은 그대로 둠.
    if (['afterConfirm', 'afterFill', 'stale'].includes(kind)) await ev(jp.s, `(() => {
      const load = PubVault.load.bind(PubVault);
      PubVault.load = async () => { const p = await load(); p.education[0].region = '경남'; return p; };
    })()`);
    await ev(jp.s, `out.textContent = ''; document.getElementById('fill').click(); true`);
    const why = await waitFor(jp.s, `/채운 칸|실행할 수 없습니다/.test(out.textContent) ? out.textContent : null`, 40000);
    R.steps.jsLink[kind] = { ...(await ev(jt.sessionId, `({ school: !!document.getElementById('school-name').value, submitted: log.submitted,
      warned: document.getElementById('school-name').dataset.pubfill === 'check' && document.getElementById('school-area').dataset.pubfill === 'check',
      verified: log.confirms === 2 && log.dirty === 0 && document.querySelector('.schlCd').value === 'C3' && document.getElementById('school-area').value === '경상남도' })`)), why: ((why || '').match(/학교 검색 창: .*/) || [''])[0] };
    await jp.close(); await send('Target.closeTarget', { targetId: jt.targetId });
  }
  R.steps.jsLink.blocked = cspErrs;

  // ②-c. 단축키(Alt+Shift+F): 팝업 없이 백그라운드가 바로 채우고 아이콘 배지에 채운 칸 수를 표시.
  // 시험용 크롬에서는 키를 보낼 수 없어, 툴바 버튼으로 그 탭에 activeTab을 받은 뒤(단축키를 누를 때와 같은 권한) 단축키가 부르는 함수를 그대로 부름
  const scTab = await open(`http://127.0.0.1:${process.env.WEB || 8765}/test/form.html?shortcut=1`, 'shortcut');
  await waitFor(scTab.sessionId, `document.readyState === 'complete'`);
  const sp = await popupFor(`http://127.0.0.1:${process.env.WEB || 8765}/test/form.html?shortcut=1`); await sp.close();
  const swInfo = (await send('Target.getTargets')).result.targetInfos.find(x => x.type === 'service_worker' && x.url.startsWith(EXT));
  let shortcut = { error: '백그라운드를 찾지 못함' };
  if (swInfo) {
    const { result: { sessionId: sw } } = await send('Target.attachToTarget', { targetId: swInfo.targetId, flatten: true });
    names[sw] = 'background'; await send('Runtime.enable', {}, sw);
    shortcut = await ev(sw, `(async () => { const ts = await chrome.tabs.query({}); const t = ts.find(x => (x.url || '').includes('shortcut=1')); if (!t) return { error: 'no tab' }; const r = await self.__pubShortcutFill(t); return { ...r, badge: await chrome.action.getBadgeText({ tabId: t.id }) }; })()`);
  }
  const scFilled = await ev(scTab.sessionId, `[...document.querySelectorAll('input:not([type=hidden]):not([type=file]),select,textarea')].filter(e => e.type === 'checkbox' || e.type === 'radio' ? e.checked : !!e.value).length`);
  R.steps.shortcut = { ...shortcut, filledOnPage: scFilled };
  await send('Target.closeTarget', { targetId: scTab.targetId });
  // ②-d. 옵션+3(동의 모두 체크)·옵션+1(키체인 잠금 해제, 이미 열려 있으면 '열림'): 같은 방식으로 단축키 함수를 부름
  const agTab = await open(`http://127.0.0.1:${process.env.WEB || 8765}/test/agree.html?shortcut=1`, 'agree');
  await waitFor(agTab.sessionId, `document.readyState === 'complete'`);
  const ap = await popupFor(`http://127.0.0.1:${process.env.WEB || 8765}/test/agree.html?shortcut=1`); await ap.close();
  const sw2 = (await send('Target.getTargets')).result.targetInfos.find(x => x.type === 'service_worker' && x.url.startsWith(EXT));
  let agree = { error: '백그라운드를 찾지 못함' }, unlock = null;
  if (sw2) {
    const { result: { sessionId: s2 } } = await send('Target.attachToTarget', { targetId: sw2.targetId, flatten: true });
    names[s2] = 'background'; await send('Runtime.enable', {}, s2);
    agree = await ev(s2, `(async () => { const ts = await chrome.tabs.query({}); const t = ts.find(x => (x.url || '').includes('agree.html?shortcut=1')); if (!t) return { error: 'no tab' }; const r = await self.__pubShortcutAgree(t); return { ok: r.ok, checked: r.checked, badge: await chrome.action.getBadgeText({ tabId: t.id }) }; })()`);
    unlock = await ev(s2, `self.__pubShortcutUnlock().then(r => ({ ok: r.ok, already: !!r.already }))`);
  }
  R.steps.shortcutAgree = agree; R.steps.shortcutUnlock = unlock;
  await send('Target.closeTarget', { targetId: agTab.targetId });

  // ③ 실제 Greenhouse 지원서: 팝업 채우기(선택 목록은 background.js가 chrome.debugger로 고름). 제출은 누르지 않음
  R.steps.greenhouse = [];
  for (const u of ghUrls) {
    const g = await open(u, 'greenhouse'); const gh = g.sessionId;
    await waitFor(gh, `document.readyState === 'complete' && document.querySelectorAll('input').length > 5`, 30000); await sleep(3000);
    const gp = await popupFor(u);
    await ev(gp.s, `out.textContent = ''; document.getElementById('fill').click(); true`);
    const msg = await waitFor(gp.s, `/채운 칸|실행할 수 없습니다/.test(out.textContent) ? out.textContent : null`, 120000);
    await sleep(1500);
    const sel = await ev(gh, `[...document.querySelectorAll('[class*="select__control"]')].map(c => ({ id: (c.querySelector('input') || {}).id || '', v: (c.querySelector('[class*="single-value"]') || {}).textContent || '' }))`);
    const picked = Array.isArray(sel) ? sel.filter(x => x.v) : [];
    R.steps.greenhouse.push({ url: u, message: (msg || '').replace(/\n+/g, ' / ').slice(0, 240), selects: Array.isArray(sel) ? sel.length : sel, picked: picked.map(x => x.id + '=' + x.v) });
    await gp.close(); await send('Target.closeTarget', { targetId: g.targetId });
  }

  // 분리한 시험 프로필에서 같은 원본을 읽은 두 설정 탭을 실제로 저장한다.
  const left = await open(`${EXT}/options.html`, 'settings-left');
  const right = await open(`${EXT}/options.html`, 'settings-right');
  for (const tab of [left, right]) {
    await waitFor(tab.sessionId, `!!document.querySelector('section[data-scalar] [data-key="hobby"]')`);
  }
  const change = (tab, field, value) => ev(tab.sessionId, `(async () => {
    document.querySelector('section[data-scalar] [data-key="${field}"]').value = '${value}';
    await document.getElementById('save').onclick();
    return true;
  })()`);
  await Promise.all([change(left, 'hobby', 'demo-A'), change(right, 'talent', 'demo-D')]);
  R.steps.parallelSave = await ev(left.sessionId, `PubVault.load().then(d => d.hobby === 'demo-A' && d.talent === 'demo-D' && !!d.photo)`);
  await change(left, 'hobby', 'demo-B');
  await ev(right.sessionId, `window.alert = text => { window.conflictNotice = text; }; true`);
  await change(right, 'hobby', 'demo-C');
  R.steps.conflict = await ev(right.sessionId, `PubVault.load().then(d => d.hobby === 'demo-B' &&
    document.querySelector('section[data-scalar] [data-key="hobby"]').value === 'demo-C' &&
    /저장하지 않았습니다/.test(window.conflictNotice))`);
  for (const tab of [left, right]) await send('Target.closeTarget', { targetId: tab.targetId });

  R.siteErrors = errs.filter(e => e.startsWith('greenhouse:')).length;
  R.errors = errs.filter(e => !e.startsWith('greenhouse:'));
  R.ok = R.steps.parallelSave === true && R.steps.conflict === true && R.errors.length === 0 && (!ghUrls.length || R.steps.greenhouse.every(g => g.picked.length > 0)) && R.steps.create && R.steps.photoPicked && R.steps.photoKept && R.steps.twitterKept
    && R.steps.jsLink.stale.warned && !R.steps.jsLink.stale.school && R.steps.jsLink.stale.why && !R.steps.jsLink.stale.submitted
    && R.steps.jsLink.afterFill.warned && /최종 학교명/.test(R.steps.jsLink.afterFill.why) && !R.steps.jsLink.afterFill.submitted
    && R.steps.jsLink.afterConfirm.verified && !R.steps.jsLink.afterConfirm.why && !R.steps.jsLink.afterConfirm.submitted
    && R.steps.jsLink.void.school && R.steps.jsLink.code.school && !R.steps.jsLink.void.submitted && !R.steps.jsLink.blocked.length
    && R.steps.teach.started && R.steps.teach.marked > 0
    && R.steps.fill.filled > 10 && R.steps.fill.noRecord
    && !!(R.steps.shortcut && R.steps.shortcut.ok && R.steps.shortcut.filledOnPage > 10 && /^\d+$/.test(R.steps.shortcut.badge || ''))
    && !!(R.steps.shortcutAgree && R.steps.shortcutAgree.ok && R.steps.shortcutAgree.checked > 0 && /^✓\d+$/.test(R.steps.shortcutAgree.badge || ''))
    && !!(R.steps.shortcutUnlock && R.steps.shortcutUnlock.ok && R.steps.shortcutUnlock.already)
    && !!(R.steps.shape && R.steps.shape.rows > 10 && Array.isArray(R.steps.shape.leak) && !R.steps.shape.leak.length && !R.steps.shape.leakRaw.length && !R.steps.shape.digits && R.steps.shape.scrub === 'a ■ b 서울특별시')
    && !!(R.steps.shapeLater && R.steps.shapeLater.ok && /^(복사|클릭)$/.test(R.steps.shapeLater.badge))
    && !!(R.steps.reactSelect && R.steps.reactSelect.picked === "Test University / Bachelor's Degree / March" && R.steps.reactSelect.submits === 0)
    && !!(R.steps.trustedInput && R.steps.trustedInput.name === '홍길동' && R.steps.trustedInput.zip === '04524' && R.steps.trustedInput.email === 'testuser@gmail.com' && R.steps.trustedInput.pw === '');
} catch (e) { R.reason = String(e && e.message || e); R.errors = errs; }
console.log(JSON.stringify(R));
chrome.kill(); await new Promise(r => { chrome.on('exit', r); setTimeout(r, 3000); });
try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
process.exit(R.ok ? 0 : 1);
