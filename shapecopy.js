// 화면 구조 복사(팝업과 백그라운드가 함께 씀): 모든 프레임의 구조를 모으고, 내 정보와 같은 글자가 남았는지 확장 안에서 한 번 더 대조함
(function (root) {
  const digits = s => s.replace(/\D/g, '');
  // 저장된 값이 글에 그대로 있으면 ■로. 잠겨 있어 값을 모르면 건너뜀(1차 가림만으로도 아는 단어 밖의 글자는 남지 않음)
  function scrub(text, profile) {
    const vals = new Set(); const walk = v => { if (typeof v === 'string') { if (!/^data:/.test(v)) { vals.add(v.trim()); v.split(/[\s@,/()-]+/).forEach(x => vals.add(x)); } } else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
    walk(profile || {});
    let hit = 0;
    for (const v of [...vals].sort((a, b) => b.length - a.length)) {
      if (v.length < 3 && !(digits(v).length >= 3)) continue;
      if (/^[가-힣]+$/.test(v) && root.PubShapeCopy.LABELS.has(v)) continue; // 이름표에도 쓰는 말
      if (/^[a-z]+$/i.test(v) && v.length < 5) continue;
      if (text.includes(v)) { text = text.split(v).join('■'); hit++; }
    }
    return { text, hit };
  }
  async function collect(tab, profile) {
    await root.PubFillFlow.inject(tab.id);
    const res = await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, func: () => (window.__pubShape ? window.__pubShape() : null) });
    const got = res.filter(r => r.result && r.result.text);
    const u = new URL(tab.url), head = `화면 구조 · ${u.host}${u.pathname.replace(/\d{3,}/g, '■')} · 확장 ${chrome.runtime.getManifest().version}\n(아는 단어 밖의 글자와 숫자는 ■로 가림. 칸에 적은 값은 담지 않음)`;
    const body = got.map(r => (got.length > 1 ? `== 프레임 ${r.frameId ? '안쪽' : '바깥'} ==\n` : '') + r.result.text).join('\n');
    const s = scrub(body.slice(0, 40000), profile);
    return { text: head + '\n' + s.text, rows: got.reduce((n, r) => n + r.result.count, 0), layers: got.reduce((n, r) => n + r.result.layers, 0) };
  }
  // 이름표에 쓰이는 값과 같은 말(예: 특기·영어)은 대조에서 지우지 않음
  const S = root.PUBFILL_SCHEMA, LABELS = new Set(S ? [...S.SCALAR.flatMap(g => g.fields), ...S.LISTS.flatMap(l => l.fields)].flatMap(f => [f.label, ...(f.kw || [])]) : []);
  root.PubShapeCopy = { collect, scrub, LABELS };
})(typeof self !== 'undefined' ? self : this);
