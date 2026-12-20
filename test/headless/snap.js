// 회귀 시험용 칸별 결과: 채운 수/확인 필요 수와 함께, 값이 들어간 칸마다 '칸 이름=값'을 화면 순서대로 돌려줌.
// 개수만 비교하면 엉뚱한 칸에 들어가도 통과하므로, test/headless/golden/<페이지>.txt의 정답과 한 줄로 비교함.
// 값은 test/sample.js의 가짜 프로필 값만 들어감.
(async () => {
  const r = await window.__pubFill(window.SAMPLE, {});
  const skipType = new Set(['hidden', 'submit', 'button', 'file', 'image', 'reset']);
  const out = [];
  const walk = (doc, pre) => {
    [...doc.querySelectorAll('input,select,textarea')].forEach((el, i) => {
      if (skipType.has(el.type)) return;
      const k = pre + (el.name || el.id || '#' + i);
      if (el.type === 'checkbox' || el.type === 'radio') { if (el.checked) out.push(k + '=✓' + (el.value || '')); return; }
      const v = el.tagName === 'SELECT' ? (el.selectedIndex > 0 ? el.value : '') : el.value;
      if (v) out.push(k + '=' + v);
    });
    [...doc.querySelectorAll('iframe,frame')].forEach((f, j) => { try { if (f.contentDocument) walk(f.contentDocument, pre + 'f' + j + '/'); } catch {} });
  };
  walk(document, '');
  return r.filled + '/' + r.check + ' | ' + out.join(' | ');
})()
