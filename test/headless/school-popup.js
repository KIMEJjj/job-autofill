// 검색 팝업에서 이름이 같은 학교 하나만 고르는지. 이름 같은 학교가 둘이면 소재지로 고르고, 소재지를 모르면 사용자에게 맡김
(async () => {
  const q = new URLSearchParams(location.search), E = window.SAMPLE.education, v = s => document.querySelector(s).value;
  const p = { ...window.SAMPLE, education: [{ ...E[0], school: q.get('none') ? '없는고등학교' : '테스트고등학교', region: q.get('region') || '' }] };
  const a = await window.__pubFill(p, { overwrite: q.has('replace') }); await new Promise(r => setTimeout(r, 700));
  // 실제 fillflow도 열린 선택 창이 있으면 2차 채우기를 시작하지 않음
  const b = a.schoolPopupOpen ? { check: '대기' } : await window.__pubFill(p, { overwrite: false, keepMarks: true });
  if (q.has('audit')) return [v('.schlCd'),v('#school-area'),log.confirms, log.submitted,
    document.querySelector('#school-name').dataset.pubfill, document.querySelector('#school-area').dataset.pubfill,
    !!(a.schoolSearchReason || b.schoolSearchReason)].join('|');
  if (q.has('bare')) return [v('#school-name'), v('.schlCd'), v('#school-area'), log.confirms, log.dirty, log.submitted,
    document.querySelector('#school-name').dataset.pubfill, !!a.schoolPopupOpen].join('|');
  return `school=${v('#school-name')}/${v('.schlCd')}/${v('#school-area')} mark=${document.querySelector('#school-name').dataset.pubfill} open=${document.querySelector('#schlPop').style.display === 'block'} opened=${log.opened} submitted=${log.submitted} check=${a.check}+${b.check} why=${a.schoolSearchReason || ''}`;
})()
