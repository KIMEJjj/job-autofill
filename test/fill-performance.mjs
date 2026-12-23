// 실제 엔진과 팝업 흐름을 빈 화면 및 버튼 하나짜리 모의 문서에서 실행한다.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';

function page() {
  const metrics = { clicks: 0, scans: 0, waits: [], records: 0 };
  const empty = {
    querySelectorAll: () => [], querySelector: () => null, getElementById: () => null,
    innerText: '', textContent: '', children: []
  };
  const doc = { ...empty, body: empty, documentElement: empty, createTreeWalker: () => ({ nextNode: () => null }) };
  const ctx = vm.createContext({
    document: doc, location: { host: 'example.invalid', hostname: 'example.invalid' },
    NodeFilter: { SHOW_ELEMENT: 1, SHOW_TEXT: 4 }, getComputedStyle: () => ({ visibility: 'visible' }),
    setTimeout(fn, ms) { metrics.waits.push(ms); return setTimeout(fn, ms); },
    chrome: { scripting: { executeScript: async ({ func, args }) => {
      if (!func) return [];
      const result = await func(...(args || []));
      if (result?.records) metrics.records++;
      return [{ frameId: 0, result }];
    } } }
  });
  ctx.self = ctx.window = ctx.top = ctx;
  const run = file => vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
  run('engine/files.js');
  ctx.PUBFILL_ENGINE_FILES.forEach(run);
  run('result-message.js');
  run('fillflow.js');
  const label = { ...empty, cloneNode() { return this; }, innerText: '성별' };
  const parentElement = { ...empty, previousElementSibling: label };
  const buttons = ['남', '여'].map((innerText, i) => ({
    ...empty, innerText, offsetWidth: 1, parentElement, ownerDocument: doc, tagName: 'BUTTON',
    style: {}, dataset: {}, className: i ? '' : 'selected', getAttribute: () => null, closest: () => null,
    click() { metrics.clicks++; buttons.forEach(b => { b.className = ''; }); this.className = 'selected'; }
  }));
  doc.querySelectorAll = selector => {
    if (selector === 'input,select,textarea') metrics.scans++;
    return selector === ctx.PubFillEngine.BTN_SEL ? buttons : [];
  };
  const fill = (gender, overwrite = false) => ctx.PubFillFlow.run({ tab: { id: 1 }, profile: { gender }, overwrite });
  return { metrics, buttons, fill, ctx };
}

for (const [gender, overwrite, expected] of [['남', false, 0], ['여', false, 0], ['여', true, 1]]) {
  test('기존 선택 ' + (gender === '남' ? '일치' : '불일치') + ' overwrite=' + overwrite, async () => {
    const { metrics, fill, buttons } = page();
    const start = performance.now();
    const result = await fill(gender, overwrite);
    console.log({ ...metrics, filled: result.filled, ms: Math.round(performance.now() - start) });
    assert.equal(metrics.clicks, expected);
    assert.equal(result.filled, expected);
    assert.equal(buttons[expected].className, 'selected');
    assert.equal(metrics.records, 0);
    if (!expected) {
      assert.deepEqual(metrics.waits, []);
      assert.equal(metrics.scans, 1);
    } else {
      assert.deepEqual(metrics.waits, [400, 700]);
    }
  });
}

test('진단 API는 결과 유지', async () => {
  const { ctx } = page();
  assert.ok((await ctx.__pubFill({})).records.length);
  assert.ok(ctx.__pubRecords().length);
});

test('잠금 해제 후 저장 실패 시 편집을 유지하고 오류 안내', async () => {
  const src = fs.readFileSync('options.js', 'utf8');
  const helpers = src.slice(src.indexOf('let edit = {}'), src.indexOf('let pendingSave = null'));
  const fn = helpers + src.slice(src.indexOf('async function showApp()'), src.indexOf("$('gateBtn').onclick"));
  const draft = { draft: true };
  const ctx = vm.createContext({
    pendingSave: draft, $: () => ({ classList: { add() {}, remove() {} } }), refreshKc() {},
    flash(msg) { ctx.notice = msg; }, render(x) { ctx.ui = x; }, ui: draft,
    PubVault: { async save() { throw Error('test'); }, async load() { return {}; } }
  });
  await vm.runInContext(fn + '\nshowApp()', ctx);
  assert.equal(ctx.ui, draft);
  assert.ok(ctx.notice);
});

test('일반 선택 버튼의 클릭이 무시되면 성공 0, 직접 확인 1', async () => {
  const { metrics, buttons, fill } = page();
  buttons[0].className = '';
  buttons[1].click = () => { metrics.clicks++; };
  const r = await fill('여');
  assert.equal(r.filled, 0);
  assert.equal(r.check, 1);
  assert.equal(metrics.clicks, 1);
  assert.equal(buttons[1].dataset.pubfill, 'check');
});

test('명시적 미선택 표시와 충돌하는 클래스는 성공 근거가 아니다', async () => {
  const { buttons, fill } = page();
  buttons[0].className = '';
  buttons[1].getAttribute = k => k === 'aria-pressed' ? 'false' : null;
  const r = await fill('여');
  assert.equal(r.filled, 0);
  assert.equal(r.check, 1);
});

test('같은 버튼을 두 번째 채우기에서 또 누르지 않는다', async () => {
  const { ctx, metrics, buttons } = page();
  buttons[0].className = '';
  buttons[1].click = () => { metrics.clicks++; };
  await ctx.__pubFill({ gender: '여' });
  const r = await ctx.__pubFill({ gender: '여' }, { keepMarks: true });
  assert.equal(metrics.clicks, 1);
  assert.equal(r.filled, 0);
  assert.equal(r.check, 1);
});

test('1차 뒤 해제된 선택은 합계에서 빼고 다시 클릭하지 않는다', async () => {
  const { buttons, fill, metrics, ctx } = page();
  const timer = ctx.setTimeout;
  ctx.setTimeout = (fn, ms) => timer(() => {
    if (ms === 700) buttons[1].className = '';
    fn();
  }, ms);
  const r = await fill('여', true);
  assert.equal(metrics.clicks, 1);
  assert.equal(r.filled, 0);
  assert.equal(r.check, 1);
});

test('늦게 반영되는 선택은 실제 상태가 바뀌면 성공 한 건', async () => {
  const { buttons, fill } = page();
  buttons[0].className = '';
  const click = buttons[1].click.bind(buttons[1]);
  buttons[1].click = () => setTimeout(click, 100);
  const r = await fill('여');
  assert.equal(r.filled, 1);
  assert.equal(r.check, 0);
});
