const out = document.getElementById('out');

// 엔진 주입·채우기 흐름은 fillflow.js(팝업과 단축키가 함께 씀)
async function loadActions() {
  await Promise.all([import('./engine/files.js'), import('./result-message.js'), import('./fillflow.js'),
    import('./schema.js').then(() => import('./shapecopy.js'))]);
}
async function activeTab() { const [t] = await chrome.tabs.query({ active: true, currentWindow: true }); return t; }

const passEl = document.getElementById('pass');
const unlockBox = document.getElementById('unlockBox');

const kcBtn = document.getElementById('kcUnlock');
let kcReady = false;
let interacted = false;
document.addEventListener('click', () => { interacted = true; }, { once: true, capture: true });
passEl.addEventListener('input', () => { interacted = true; }, { once: true });
(async () => {
  const st = await PubVault.state();
  if (st === 'locked') {
    unlockBox.style.display = 'block';
    if (!interacted) { out.textContent = '잠금 암호를 입력하고 채우기를 눌러 주세요.'; passEl.focus(); }
    if (!chrome.runtime.sendNativeMessage) return;
    let timer;
    const timeout = new Promise(resolve => { timer = setTimeout(() => resolve({ ok: false }), 2000); });
    const ks = await Promise.race([PubVault.keychainStatus(), timeout]).finally(() => clearTimeout(timer));
    if (unlockBox.style.display !== 'block') return;
    kcReady = !!(ks.ok && ks.hasKey);
    if (kcReady) { kcBtn.style.display = 'block'; if (!interacted) out.textContent = 'Touch ID(또는 Mac 암호)로 잠금을 풀거나, 잠금 암호를 입력해 주세요.'; }
  }
  else if (st !== 'unlocked' && !interacted) out.textContent = '먼저 "내 정보 설정"에서 잠금 암호를 정하고 정보를 저장해 주세요.';
})().catch(() => { if (!interacted && unlockBox.style.display !== 'block') out.textContent = '잠금 상태를 확인하지 못했습니다. 채우기를 누르면 다시 확인합니다.'; });
// 키체인 잠금 해제는 백그라운드에서 처리 (Touch ID 창 때문에 팝업이 닫혀도 완료됨)
kcBtn.onclick = async () => {
  out.textContent = 'Touch ID 또는 Mac 암호를 확인해 주세요… (이 창이 닫히면 확인 후 다시 열어 주세요)';
  const r = await chrome.runtime.sendMessage({ type: 'keychainUnlock' });
  if (r && r.ok) { unlockBox.style.display = 'none'; kcBtn.style.display = 'none'; out.textContent = '잠금이 풀렸습니다. 이 페이지 채우기를 눌러 주세요.'; }
  else out.textContent = '키체인 잠금 해제 실패: ' + ((r && r.error) || '알 수 없음');
};
passEl.addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('fill').click(); });

const fillBtn = document.getElementById('fill');
fillBtn.onclick = async () => {
  if (fillBtn.disabled) return;
  fillBtn.disabled = true;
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
    await loadActions();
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
  } finally { fillBtn.disabled = false; }
};

document.getElementById('teach').onclick = async () => {
  try {
    const tab = await activeTab();
    await loadActions();
    await PubFillFlow.inject(tab.id);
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

// 화면 구조 복사: 아는 단어 밖의 글자와 숫자를 가린 모양만. 잠금이 풀려 있으면 내 정보와 같은 글자가 남았는지 한 번 더 대조
document.getElementById('scan').onclick = async () => {
  try {
    await loadActions();
    const profile = (await PubVault.state()) === 'unlocked' ? await PubVault.load() : null;
    const r = await PubShapeCopy.collect(await activeTab(), profile);
    await navigator.clipboard.writeText(r.text);
    out.textContent = `화면 구조 ${r.rows}줄을 복사했습니다. 그대로 붙여 넣으세요.\n적은 값은 담지 않고, 모르는 글자와 숫자는 ■로 가렸습니다.`;
  } catch (e) {
    out.textContent = '복사하지 못했습니다.\n(' + e.message + ')';
  }
};
// 팝업을 누르면 열려 있던 목록이 닫히는 사이트가 많아, 5초 동안 목록을 펼칠 시간을 준 뒤 백그라운드가 복사
document.getElementById('scanOpen').onclick = async () => {
  const tab = await activeTab();
  chrome.runtime.sendMessage({ type: 'copyShapeLater', tabId: tab.id });
  out.textContent = '지금 지원서 화면에서 안 되는 목록이나 창을 펼쳐 두세요.\n5초 뒤 복사되고, 확장 아이콘에 "복사"가 뜹니다.';
};
// 페이지에서 복사가 막혔던 경우: 팝업을 열면 이어서 복사
chrome.storage.session.get('shapeText').then(async ({ shapeText }) => {
  if (!shapeText) return;
  try { await navigator.clipboard.writeText(shapeText); await chrome.storage.session.remove('shapeText'); out.textContent = '펼친 화면의 구조를 복사했습니다. 그대로 붙여 넣으세요.'; } catch {}
}).catch(() => {});

document.getElementById('opts').onclick = () => chrome.runtime.openOptionsPage();

// 동의 항목 모두 체크: 이 버튼을 누를 때만, 지금 화면의 동의 체크박스·'동의함' 버튼을 체크
document.getElementById('agree').onclick = async () => {
  try { await loadActions(); out.textContent = (await PubFillFlow.agreeAll((await activeTab()).id)).msg; }
  catch (e) { out.textContent = '이 페이지에서는 실행할 수 없습니다.\n(' + e.message + ')'; }
};
