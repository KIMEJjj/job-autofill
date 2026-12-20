// 칸 모양 등록표(WIDGETS). 칸 목록 복사·칸 알려 주기·칸별 결과 기록·채우기가 모두 이 표 하나를 봄
// 모양 하나의 정의(한 파일에 모음):
//   kind · find(c) 대상 찾기 · anchor(t) 겹쳐 세지 않을 요소 · statusEl(t) 초록·노랑 표시가 붙는 요소
//   scanRow(t) 칸 목록 한 줄(값 없음) · teachTarget(t) 칸 알려 주기 대상
//   when + fill(ctx) 채우기. when: 'main' 글자 칸 다음 · 'open' 본 단계 뒤 열고 닫는 칸 · 'last' 뒤처리의 마지막. ctx: { profile, opts, items, done, maps }, 결과 { n, check, missing, schoolSearch }
// 글자 칸(input)은 여러 칸이 한 값을 나눠 받고 줄을 함께 세야 해서 engine/fields.js가 채움
(PF => {
  if (PF.has('registry')) return;
  const {
    analyze, fieldShape, groupTitle, isHardSkip, pathOf, BUTTONS_WIDGET, DROPDOWN_WIDGET, ARK_WIDGET, visible, visualLabel, textOf, ARIA_RADIO_WIDGET,
    ARIA_LISTBOX_WIDGET, state
  } = PF;

  const WIDGETS = [
    { kind: 'input', find: c => analyze(c.maps), anchor: x => x.el, statusEl: x => x.el.type === 'radio' ? (x.el.closest('td,dd,li,div') || x.el) : x.el,
      scanRow: x => ({
        // 못 알아봤거나 제외했거나 노란 칸으로 남은 칸만 구조를 담음
        구조: (!x.m || x.skip || x.el.dataset.pubfill === 'check') ? fieldShape(x.el) : '',
        칸설명: (x.desc || ((x.el.tagName === 'SELECT' || x.el.type === 'radio') ? '[질문] ' + groupTitle(x.el.closest('label') || x.el, 160) : '')).slice(0, 80), 구역: x.section, 인식: x.m ? (x.m.list ? x.m.list + '.' : '') + x.m.field.key : (x.skip ? '(제외)' : '-'),
        종류: x.el.tagName.toLowerCase() + (x.el.type ? ':' + x.el.type : ''), name: x.el.name || x.el.id || '', 근거: x.rule || ''
      }),
      teachTarget: x => isHardSkip(x.desc) ? null : { el: x.el.type === 'radio' ? (x.el.closest('td,dd,li,div') || x.el) : x.el, fp: x.el.__pubfillFingerprint, now: x.m ? pathOf(x.m.list, x.m.field) : (x.skip ? '__skip__' : '') } },
    BUTTONS_WIDGET,
    DROPDOWN_WIDGET,
    ARK_WIDGET,
    // 일반 input 외 커스텀 선택 목록(앞 모양이 잡지 못한 것)의 값 없는 구조
    { kind: 'custom-combobox', anchor: c => c,
      find: c => [...document.querySelectorAll('[role="combobox"],[class*="combobox"]')].filter(e => {
        if (!visible(e) || c.seen.has(e) || e.closest('[data-scope]')) return false;
        if (e.parentElement && e.parentElement.closest('[role="combobox"],[class*="combobox"]')) return false;
        if ([...c.seen].some(s => s && s.nodeType === 1 && e.contains(s))) return false; // cl-combobox 안 버튼을 이미 목록으로 잡았으면 바깥 상자는 다시 세지 않음
        return true;
      }).slice(0, 20),
      scanRow: e => ({ 구조: fieldShape(e), 칸설명: (visualLabel(e) || groupTitle(e, 30) || '').slice(0, 80), 구역: null, 인식: '-', 종류: 'custom:combobox', name: e.id || '' }) },
    // 주소·검색 버튼의 값 없는 구조
    { kind: 'search-button', anchor: b => b,
      find: c => [...document.querySelectorAll('button,a,[role="button"],input[type="button"]')].filter(b => {
        if (!visible(b) || c.seen.has(b)) return false;
        const hint = [b.id, b.className, b.title, b.getAttribute('aria-label'), b.tagName === 'INPUT' ? b.value : textOf(b)].join(' ');
        return /우편|주소|검색|zip|addr|search/i.test(hint) && (b.tagName === 'INPUT' ? (b.value || '').length <= 20 : textOf(b).length <= 20);
      }).slice(0, 8),
      scanRow: b => ({ 구조: fieldShape(b), 칸설명: (visualLabel(b) || (b.tagName === 'INPUT' ? b.value : textOf(b)) || b.title || '').slice(0, 60), 구역: null, 인식: '검색버튼', 종류: 'btn:search', name: b.id || '' }) },
    ARIA_RADIO_WIDGET,
    ARIA_LISTBOX_WIDGET,
  ];
  // 그 때(when)에 채울 모양을 차례로 채우고 결과를 합침
  async function fillWidgets(when, ctx) {
    const sum = { n: 0, check: 0, missing: [], schoolSearch: false };
    for (const w of WIDGETS) {
      if (w.when !== when) continue;
      const r = await w.fill(ctx); if (!r) continue;
      sum.n += r.n || 0; sum.check += r.check || 0; sum.missing.push(...(r.missing || [])); sum.schoolSearch = sum.schoolSearch || !!r.schoolSearch;
    }
    return sum;
  }
  // 등록표 전체를 차례로 훑어 [{ w, t }] 목록을 돌려줌
  function widgetScan(maps) {
    const seen = new Set(), out = [];
    state.ariaCache = null;
    for (const w of WIDGETS) {
      const ts = w.find({ maps, seen });
      for (const t of ts) { const a = w.anchor && w.anchor(t); if (a) seen.add(a); out.push({ w, t }); }
    }
    state.ariaCache = null;
    return out;
  }
  window.__pubScan = function () {
    return widgetScan({}).map(({ w, t }) => w.scanRow(t));
  };
  // ---------- 칸별 결과 기록 ----------
  // 채우기가 끝난 뒤 등록표의 모든 대상에 대해 '무엇으로 알아봤고(인식·근거) 어떻게 됐는지(결과)'를 한 줄씩 남김. 입력값은 담지 않음.
  // 결과: 채움(초록) · 확인 필요(노랑: 값이 안 남았거나 고르지 못함) · 제외(민감·사람이 판단할 칸) · 못 알아봄 · 대상 아님(구조만 모으는 모양)
  // 앞으로 '문제 보고서'와 로컬 모델의 판정이 이 기록을 바탕으로 동작함
  function fieldRecords(maps) {
    return widgetScan(maps).map(({ w, t }) => {
      const row = w.scanRow(t);
      const se = w.statusEl && w.statusEl(t);
      const st = se && se.dataset ? se.dataset.pubfill : '';
      const 결과 = !w.statusEl ? '대상 아님' : st === 'ok' ? '채움' : st === 'check' ? '확인 필요' : row.인식 === '(제외)' ? '제외' : (row.인식 === '-' ? '못 알아봄' : '건드리지 않음');
      return { 모양: w.kind, 종류: row.종류, name: row.name, 인식: row.인식, 근거: row.근거 || '', 결과, 칸설명: row.칸설명, 구조: row.구조 || '' };
    });
  }
  window.__pubRecords = () => fieldRecords(state.curMappings);

  PF.add('registry', {
    WIDGETS, fillWidgets, widgetScan, fieldRecords
  });
})(window.PubFillEngine);
