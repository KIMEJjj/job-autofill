// 백그라운드: 키체인 잠금 해제를 여기서 처리 (Touch ID 창이 뜨면 팝업이 닫혀도 끝까지 진행되도록)
importScripts('vault.js');
importScripts('schema.js');
importScripts('engine/files.js'); // 채우기 엔진 파일 목록
importScripts('result-message.js'); // 결과 문구
importScripts('shapecopy.js'); // 화면 구조 복사
importScripts('debugger-fill.js'); // 크롬 디버거로 하는 실제 키 입력·선택 목록
importScripts('fillflow.js'); // 채우기 흐름(팝업과 단축키가 함께 씀)

// ---------- 단축키(manifest commands) ----------
// 옵션(Alt)+1 키체인(Touch ID) 잠금 해제 · 옵션+2 지금 탭 채우기(팝업 없이, 빈 칸만) · 옵션+3 동의 항목 모두 체크 · 옵션+Shift+A 팝업 열기.
// 단축키는 chrome://extensions/shortcuts 에서 바꿀 수 있음.
// 결과는 확장 아이콘의 배지(채운 칸 수, 확인할 칸이 있으면 노란색)와 아이콘에 마우스를 올리면 보이는 글로 알림. 단축키를 누르면 크롬이 그 탭에만 activeTab을 줌(아이콘을 누른 것과 같음)
chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'unlock-keychain') shortcutUnlock(tab);
  else if (command === 'fill-page') shortcutFill(tab);
  else if (command === 'agree-all') shortcutAgree(tab);
});
async function currentTab(tab) {
  if (tab && tab.id) return tab;
  const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
  return t;
}
// 옵션+1: 팝업의 'Touch ID · 키체인으로 잠금 해제'와 같은 일. 키체인에 열쇠가 없으면 팝업을 열어 잠금 암호를 받음
async function shortcutUnlock(tab) {
  tab = await currentTab(tab); const tabId = tab && tab.id;
  const st = await PubVault.state();
  if (st === 'unlocked') { if (tabId) await badge(tabId, '열림', '#22a35a', '지원서 자동입력: 이미 잠금이 풀려 있습니다.'); return { ok: true, already: true }; }
  if (st !== 'locked') { if (tabId) await badge(tabId, '설정', '#f2b705', '지원서 자동입력: 먼저 내 정보 설정에서 정보를 저장해 주세요.'); return { ok: false, reason: st }; }
  const ks = await PubVault.keychainStatus().catch(() => ({}));
  if (!(ks && ks.ok && ks.hasKey)) {
    if (tabId) await badge(tabId, '잠김', '#f2b705', '지원서 자동입력: 키체인에 저장된 열쇠가 없습니다. 팝업에서 잠금 암호를 입력해 주세요.');
    try { await chrome.action.openPopup(); } catch {}
    return { ok: false, reason: 'no-keychain' };
  }
  if (tabId) await badge(tabId, '…', '#59636e', '지원서 자동입력: Touch ID 확인 중');
  const r = await PubVault.keychainUnlock().catch(e => ({ ok: false, error: e.message }));
  if (tabId) await badge(tabId, r && r.ok ? '열림' : '실패', r && r.ok ? '#22a35a' : '#c0392b', r && r.ok ? '지원서 자동입력: 잠금이 풀렸습니다. 옵션+2로 채우세요.' : '지원서 자동입력: 키체인 잠금 해제 실패 ' + ((r && r.error) || ''));
  return r;
}
// 옵션+3: 동의 항목 모두 체크(팝업 버튼과 같음). 내용은 직접 읽어 주세요
async function shortcutAgree(tab) {
  tab = await currentTab(tab); if (!tab || !tab.id) return { ok: false };
  try {
    const r = await PubFillFlow.agreeAll(tab.id);
    await badge(tab.id, '✓' + r.checked, r.disabled || !(r.checked + r.already) ? '#f2b705' : '#22a35a', '지원서 자동입력 (옵션+3)\n' + r.msg);
    return { ok: true, ...r };
  } catch (e) { await badge(tab.id, '×', '#c0392b', '지원서 자동입력: 이 페이지에서는 실행할 수 없습니다. (' + e.message + ')'); return { ok: false, error: e.message }; }
}
async function badge(tabId, text, color, title) {
  try {
    await chrome.action.setBadgeText({ tabId, text });
    await chrome.action.setBadgeBackgroundColor({ tabId, color });
    await chrome.action.setTitle({ tabId, title: title || '지원서 자동입력' });
  } catch {}
}
// 백그라운드 안에서 부르는 디버거 일(팝업에서는 메시지로 부름)
function backgroundCall(msg) {
  if (msg.type === 'reactSelect') return reactSelectFill(msg.tabId, msg.targets.slice(0, 20));
  if (msg.type === 'trustedInput') return trustedInputFill(msg.tabId, msg.targets.slice(0, 25), typeof msg.origin === 'string' ? msg.origin : '');
  return Promise.resolve({ ok: false });
}
async function shortcutFill(tab) {
  tab = await currentTab(tab);
  if (!tab || !tab.id) return { ok: false, reason: 'no-tab' };
  try {
    let st = await PubVault.state();
    // 잠겨 있으면 키체인(Touch ID)이 설정된 경우 그걸로 풀고, 아니면 팝업을 열어 잠금 암호를 받음
    if (st === 'locked') {
      const ks = await PubVault.keychainStatus().catch(() => ({}));
      if (ks && ks.ok && ks.hasKey) {
        await badge(tab.id, '…', '#59636e', '지원서 자동입력: Touch ID 확인 중');
        const r = await PubVault.keychainUnlock().catch(() => null);
        if (r && r.ok) st = 'unlocked';
      }
    }
    if (st !== 'unlocked') {
      await badge(tab.id, st === 'locked' ? '잠김' : '설정', '#f2b705', st === 'locked' ? '지원서 자동입력: 잠겨 있어 채우지 못했습니다. 아이콘을 눌러 잠금을 풀어 주세요.' : '지원서 자동입력: 먼저 내 정보 설정에서 정보를 저장해 주세요.');
      try { await chrome.action.openPopup(); } catch {}
      return { ok: false, reason: st };
    }
    const profile = await PubVault.load();
    if (!profile || !Object.keys(profile).length) { await badge(tab.id, '설정', '#f2b705', '지원서 자동입력: 먼저 내 정보 설정에서 정보를 저장해 주세요.'); return { ok: false, reason: 'empty' }; }
    await badge(tab.id, '…', '#59636e', '지원서 자동입력: 채우는 중');
    const { fieldMappings = {} } = await chrome.storage.local.get('fieldMappings');
    const r = await PubFillFlow.run({ tab, profile, fieldMappings, overwrite: false, call: backgroundCall });
    await badge(tab.id, String(r.filled), r.check ? '#f2b705' : '#22a35a', '지원서 자동입력 (단축키)\n' + r.msg);
    return { ok: true, filled: r.filled, check: r.check };
  } catch (e) {
    await badge(tab.id, '×', '#c0392b', '지원서 자동입력: 이 페이지에서는 실행할 수 없습니다. (' + e.message + ')');
    return { ok: false, error: e.message };
  }
}
self.__pubShortcutFill = shortcutFill; self.__pubShortcutAgree = shortcutAgree; self.__pubShortcutUnlock = shortcutUnlock; // 시험(real-ext.mjs)에서 단축키 동작을 부를 때만 씀

const FIELD_PATHS = new Set([
  ...globalThis.PUBFILL_SCHEMA.SCALAR.flatMap(g => g.fields.map(f => f.key)),
  ...globalThis.PUBFILL_SCHEMA.LISTS.flatMap(l => l.fields.map(f => l.key + '.' + f.key))
]);

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  (async () => {
    if (msg && msg.type === 'keychainUnlock') reply(await PubVault.keychainUnlock());
    else if (msg && msg.type === 'keychainStatus') reply(await PubVault.keychainStatus());
    else if (msg && msg.type === 'saveFieldMapping') {
      let page = null;
      try { page = new URL(sender.url || ''); } catch {}
      if (!page || !/^https?:$/.test(page.protocol)) {
        try { page = new URL((sender.tab && sender.tab.url) || ''); } catch { page = null; }
      }
      if (!page || !/^https?:$/.test(page.protocol) || page.host !== msg.host ||
          typeof msg.fingerprint !== 'string' || !msg.fingerprint || msg.fingerprint.length > 4000 ||
          typeof msg.item !== 'string' || !(FIELD_PATHS.has(msg.item) || msg.item === '__skip__' || msg.item === '__clear__')) {
        reply({ ok: false }); return;
      }
      const { fieldMappings = {} } = await chrome.storage.local.get('fieldMappings');
      const site = fieldMappings[msg.host] && typeof fieldMappings[msg.host] === 'object' ? fieldMappings[msg.host] : {};
      if (!Object.prototype.hasOwnProperty.call(site, msg.fingerprint) && Object.keys(site).length >= 500) {
        reply({ ok: false }); return;
      }
      const nextSite = { ...site };
      if (msg.item === '__clear__') delete nextSite[msg.fingerprint]; else nextSite[msg.fingerprint] = msg.item;
      await chrome.storage.local.set({ fieldMappings: { ...fieldMappings, [msg.host]: nextSite } });
      reply({ ok: true });
    }
    else if (msg && msg.type === 'reactSelect') {
      // 팝업(확장 페이지)에서 온 요청만 받음. 페이지 스크립트·콘텐츠 스크립트 요청은 거절
      if (sender.id !== chrome.runtime.id || sender.tab || !Number.isInteger(msg.tabId) || !Array.isArray(msg.targets)) { reply({ ok: false }); return; }
      reply(await reactSelectFill(msg.tabId, msg.targets.slice(0, 20)));
    }
    else if (msg && msg.type === 'trustedInput') {
      // JS 입력이 거부된 일반 입력칸을 크롬 디버거 실제 키 입력(isTrusted:true)으로 재시도. 팝업 요청만 수락
      if (sender.id !== chrome.runtime.id || sender.tab || !Number.isInteger(msg.tabId) || !Array.isArray(msg.targets)) { reply({ ok: false }); return; }
      reply(await trustedInputFill(msg.tabId, msg.targets.slice(0, 25), typeof msg.origin === 'string' ? msg.origin : ''));
    }
    else if (msg && msg.type === 'copyShapeLater') {
      // 팝업 요청만. 목록을 펼칠 시간(5초) 뒤 복사
      if (sender.id !== chrome.runtime.id || sender.tab || !Number.isInteger(msg.tabId)) { reply({ ok: false }); return; }
      reply({ ok: true }); await copyShapeLater(msg.tabId, 5);
    }
    else reply({ ok: false, error: '알 수 없는 요청' });
  })().catch(() => reply({ ok: false, error: '요청 처리 실패' }));
  return true; // 비동기 응답
});

// 펼친 목록까지 복사: 남은 초를 배지로 세고, 그 탭에서 복사함. 페이지가 복사를 막으면 팝업을 열 때 복사되도록 잠깐(크롬이 켜져 있는 동안) 둠
async function copyShapeLater(tabId, seconds) {
  try {
    for (let s = seconds; s > 0; s--) { await badge(tabId, String(s), '#59636e', '지원서 자동입력: 목록을 펼쳐 두세요'); await new Promise(r => setTimeout(r, 1000)); }
    const profile = (await PubVault.state()) === 'unlocked' ? await PubVault.load() : null;
    const r = await PubShapeCopy.collect(await chrome.tabs.get(tabId), profile);
    const [w] = await chrome.scripting.executeScript({ target: { tabId }, func: t => navigator.clipboard.writeText(t).then(() => true, () => false), args: [r.text] });
    if (w && w.result) await badge(tabId, '복사', '#22a35a', `지원서 자동입력: 화면 구조 ${r.rows}줄, 펼친 창 ${r.layers}개를 복사했습니다. 붙여 넣으세요.`);
    else { await chrome.storage.session.set({ shapeText: r.text }); await badge(tabId, '클릭', '#f2b705', '지원서 자동입력: 아이콘을 한 번 누르면 복사됩니다.'); }
    return { ok: true, copied: !!(w && w.result), layers: r.layers };
  } catch (e) { await badge(tabId, '×', '#c0392b', '지원서 자동입력: 복사하지 못했습니다. (' + e.message + ')'); return { ok: false, error: e.message }; }
}
self.__pubCopyShapeLater = copyShapeLater; // 시험(real-ext.mjs)에서만 씀
