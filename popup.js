const out = document.getElementById('out');

// 엔진 주입·채우기 흐름은 fillflow.js(팝업과 단축키가 함께 씀)
const inject = tabId => PubFillFlow.inject(tabId);
async function activeTab() { const [t] = await chrome.tabs.query({ active: true, currentWindow: true }); return t; }

const passEl = document.getElementById('pass');
const unlockBox = document.getElementById('unlockBox');

const kcBtn = document.getElementById('kcUnlock');
let kcReady = false;
(async () => {
  const st = await PubVault.state();
  if (st === 'locked') {
    unlockBox.style.display = 'block';
    const ks = (chrome.runtime.sendNativeMessage ? await PubVault.keychainStatus() : { ok: false });
    kcReady = !!(ks.ok && ks.hasKey);
    if (kcReady) { kcBtn.style.display = 'block'; out.textContent = 'Touch ID(또는 Mac 암호)로 잠금을 풀거나, 잠금 암호를 입력해 주세요.'; }
    else { out.textContent = '잠금 암호를 입력하고 채우기를 눌러 주세요.'; passEl.focus(); }
  }
  else if (st !== 'unlocked') out.textContent = '먼저 "내 정보 설정"에서 잠금 암호를 정하고 정보를 저장해 주세요.';
})();
// 키체인 잠금 해제는 백그라운드에서 처리 (Touch ID 창 때문에 팝업이 닫혀도 완료됨)
kcBtn.onclick = async () => {
  out.textContent = 'Touch ID 또는 Mac 암호를 확인해 주세요… (이 창이 닫히면 확인 후 다시 열어 주세요)';
  const r = await chrome.runtime.sendMessage({ type: 'keychainUnlock' });
  if (r && r.ok) { unlockBox.style.display = 'none'; kcBtn.style.display = 'none'; out.textContent = '잠금이 풀렸습니다. 이 페이지 채우기를 눌러 주세요.'; }
  else out.textContent = '키체인 잠금 해제 실패: ' + ((r && r.error) || '알 수 없음');
};
passEl.addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('fill').click(); });

document.getElementById('fill').onclick = async () => {
  try {
    const st = await PubVault.state();
    if (st === 'empty' || st === 'legacy') { out.textContent = '먼저 "내 정보 설정"에서 잠금 암호를 정하고 정보를 저장해 주세요.'; return; }
    if (st === 'locked' && !passEl.value && kcReady) { kcBtn.click(); return; }
    if (st === 'locked') {
      out.textContent = '잠금 해제 중...';
      if (!(await PubVault.unlock(passEl.value))) { out.textContent = '잠금 암호가 맞지 않습니다.'; return; }
      passEl.value = ''; unlockBox.style.display = 'none';
    }
    out.textContent = '채우는 중...';
    const profile = await PubVault.load();
    if (!profile || !Object.keys(profile).length) { out.textContent = '먼저 "내 정보 설정"에서 정보를 저장해 주세요.'; return; }
    const { fieldMappings = {} } = await chrome.storage.local.get('fieldMappings');
    const tab = await activeTab();
    const r = await PubFillFlow.run({
      tab, profile, fieldMappings, overwrite: document.getElementById('overwrite').checked,
      call: msg => chrome.runtime.sendMessage(msg),
      status: t => { out.textContent = t; },
      copyText: t => navigator.clipboard.writeText(t),
    });
    const msg = r.msg;
    out.textContent = msg;
  } catch (e) {
    out.textContent = '이 페이지에서는 실행할 수 없습니다.\n(' + e.message + ')';
  }
};

document.getElementById('teach').onclick = async () => {
  try {
    const tab = await activeTab();
    await inject(tab.id);
    const { fieldMappings = {} } = await chrome.storage.local.get('fieldMappings');
    const res = await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      func: (m) => (window.__pubTeachStart ? window.__pubTeachStart(m) : { ok: false }),
      args: [fieldMappings]
    });
    const started = res.some(r => r.result && r.result.ok);
    out.textContent = started
      ? '지원서 화면의 파란 테두리 칸을 눌러 넣을 항목을 고르세요.\n여러 칸을 이어서 알려 줄 수 있고, Esc로 마칩니다.\n이 팝업은 닫아도 됩니다.'
      : '이 화면에서 알려 줄 수 있는 칸을 찾지 못했습니다.';
  } catch (e) {
    out.textContent = '이 페이지에서는 실행할 수 없습니다.\n(' + e.message + ')';
  }
};

document.getElementById('scan').onclick = async () => {
  try {
    const tab = await activeTab();
    await inject(tab.id);
    const res = await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, func: () => (window.__pubScan ? window.__pubScan() : []) });
    const rows = res.flatMap(r => r.result || []);
    // 못 알아본·제외·노란 칸은 값을 뺀 칸 구조를 함께 붙임(제보 한 번으로 재현할 수 있게)
    const shapes = rows.filter(r => r.구조).map(r => `[${r.인식}] ${r.name || ''} ${r.칸설명 || ''}\n  ${r.구조}`);
    const text = `페이지: ${new URL(tab.url).host} · 확장 ${chrome.runtime.getManifest().version}\n` + rows.map(r => [r.인식, r.구역 || '', r.종류, r.name, r.칸설명, r.근거 ? '근거:' + r.근거 : ''].join('\t').replace(/\t+$/, '')).join('\n')
      + (shapes.length ? `\n\n--- 못 알아봤거나 확인이 필요한 칸의 구조 (값 제외) ---\n` + shapes.join('\n') : '');
    await navigator.clipboard.writeText(text);
    out.textContent = `칸 ${rows.length}개의 구조를 복사했습니다.\n입력값은 포함하지 않습니다.`;
  } catch (e) {
    out.textContent = '복사하지 못했습니다.\n(' + e.message + ')';
  }
};

document.getElementById('opts').onclick = () => chrome.runtime.openOptionsPage();

// 동의 항목 모두 체크: 이 버튼을 누를 때만, 지금 화면의 동의 체크박스·'동의함' 버튼을 체크
document.getElementById('agree').onclick = async () => {
  try { out.textContent = (await PubFillFlow.agreeAll((await activeTab()).id)).msg; }
  catch (e) { out.textContent = '이 페이지에서는 실행할 수 없습니다.\n(' + e.message + ')'; }
};
