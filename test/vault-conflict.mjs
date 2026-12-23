// 두 설정 문서가 같은 가짜 저장소를 사용한다. 실제 저장소와 키체인은 접근하지 않는다.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';

async function editors() {
  const shared = vm.createContext({});
  shared.window = shared;
  vm.runInContext(readFileSync('test/chrome-stub.js', 'utf8'), shared);
  const { chrome } = shared;
  const source = readFileSync('vault.js', 'utf8');
  async function open(first) {
    const ctx = vm.createContext({ chrome, crypto, TextEncoder, TextDecoder, btoa, atob, navigator, structuredClone });
    vm.runInContext(source, ctx);
    const vault = ctx.PubVault;
    if (first) await vault.create('test-only-42', { a: 'original', b: 'keep' });
    const edit = {};
    const draft = await vault.load(edit);
    edit.form = { ...draft };
    return { draft, vault, save: () => vault.save(draft, edit) };
  }
  return [await open(true), await open(false), chrome.storage.local];
}

for (const parallel of [false, true]) {
  test('서로 다른 편집을 보존 ' + (parallel ? '동시 저장' : '순차 저장'), async () => {
    const [x, y, local] = await editors();
    x.draft.a = 'edit-A';
    delete y.draft.b;
    y.draft.c = 'edit-C';
    if (parallel) await Promise.all([x.save(), y.save()]);
    else { await x.save(); await y.save(); }
    assert.deepEqual({ ...await x.vault.load() }, { a: 'edit-A', c: 'edit-C' });
    assert.doesNotMatch(JSON.stringify(local._m), /edit-A|edit-C/);
  });
}

test('같은 항목의 충돌은 이전 저장을 보존한다', async () => {
  const [x, y] = await editors();
  x.draft.a = 'first';
  y.draft.a = 'second';
  await x.save();
  await assert.rejects(y.save(), /conflict/);
  assert.equal((await x.vault.load()).a, 'first');
});

test('병합 직후 최신 폼을 표시하지 못한 상태에서 재저장해도 다른 편집 유지', async () => {
  const [x, y] = await editors();
  x.draft.a = 'external';
  await x.save();
  y.draft.b = 'mine';
  await y.save();
  y.draft.c = 'more';
  await y.save();
  assert.deepEqual({ ...await x.vault.load() }, { a: 'external', b: 'mine', c: 'more' });
});

test('같은 목록의 다른 변경은 줄을 섞지 않고 충돌로 처리', async () => {
  const [x, y] = await editors();
  x.draft.education = [{ type: 1 }];
  y.draft.education = [{ type: 2 }];
  const saved = await Promise.allSettled([x.save(), y.save()]);
  assert.equal(saved.filter(s => s.status === 'fulfilled').length, 1);
  assert.equal(saved.find(s => s.status === 'rejected').reason.message, 'conflict');
});
