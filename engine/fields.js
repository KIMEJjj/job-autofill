// 칸 채우기 본 단계: 칸을 항목별로 묶고, 여러 줄 항목의 줄을 정하고, 묶음마다 값을 정해 넣음
// 모든 함수는 run(이번 채우기의 상태: profile, opts, items, done, filled, check …)을 받아 고침
(PF => {
  if (PF.has('fields')) return;
  const {
    state, norm, siteHas, listValue, splitGrade, variants, blockName, isEmpty, xriaComboBtn, READONLY_OK, describe, needsAddrSearch, isSearchCombo,
    isReactSelect, eduItemByAttr, ghEduItem, rowItem, setText, pressEnter, mark, nativeSet, namePart, fillGroup, FOCUS_TYPES, hasFocusAlert,
    fillRadios, hasPostcodifyWidget, usesPostcodify, modalAddrOpener,
    schoolItem,
    emit, setPlain
  } = PF;

  // ---------- 묶기 ----------
  // 라디오는 name 묶음 단위로
  function groupRadios(run) {
    const radioGroups = new Map();
    for (const x of run.items) if (x.el.type === 'radio') {
      const k = x.el.name || x.desc; if (!radioGroups.has(k)) radioGroups.set(k, { x, els: [] }); radioGroups.get(k).els.push(x.el);
    }
    return radioGroups;
  }
  // 학교 검색 칸
  function fillSchoolSearch(run) {
    for (const x of run.items) {
      if (!x.m || x.m.field.key !== 'schoolSearch') continue;
      const arr = run.profile.education || [];
      const byAttr = eduItemByAttr(blockName(x.el), arr);
      const item = byAttr !== undefined ? byAttr : arr[0];
      run.done.add(x.el);
      if (schoolItem(x.el, run.profile) !== undefined) continue; // 치면 목록이 뜨는 칸은 뒤처리 단계 school-pick에서 고름
      if (!item || !item.school || (!run.opts.overwrite && !isEmpty(x.el))) continue;
      x.el.focus(); setText(x.el, item.school); pressEnter(x.el); mark(x.el, true); run.filled++; run.schoolSearch = true;
    }
  }
  // 같은 항목 + 같은 칸 묶음(td/dd/li)끼리 그룹
  function groupFields(run) {
    const groups = [];
    const gIndex = new Map();
    for (const x of run.items) {
      if (x.m && x.m.field.key === 'postcodifySearch') {
        run.done.add(x.el);
        continue;
      }
      if (!x.m || x.el.type === 'radio' || x.m.field.key === 'schoolSearch') continue;
      if (xriaComboBtn(x.el)) { run.done.add(x.el); continue; } // eXria 목록은 뒤의 목록 고르기 단계에서 버튼으로
      // 초점만 와도 경고를 띄우고 초점을 빼는 칸(경기대 zip1·juso: '우편번호찾기버튼을 누르세요'): 값을 넣지 않고 건드리지도 않음
      if (/alert\s*\(|this\.blur\s*\(/.test(x.el.getAttribute('onfocus') || '')) {
        run.done.add(x.el);
        // 우편번호·주소: 초점 없이 값만 넣음(초점 신호를 보내면 경고). 같은 칸의 숨은 우편번호(zip1 옆 zip)도 함께
        const v = !x.m.list && ['zip', 'address1'].includes(x.m.field.key) ? run.profile[x.m.field.key] : '';
        if (v && !x.el.value) {
          nativeSet(x.el, String(v)); emit(x.el, new Event('input', { bubbles: true })); emit(x.el, new Event('change', { bubbles: true }));
          if (x.m.field.key === 'zip') { const cell = x.el.closest('td,dd,li') || x.el.parentElement; const hz = cell && [...cell.querySelectorAll('input[type=hidden]')].find(h => h.name && x.el.name && x.el.name.startsWith(h.name) && !h.value); if (hz) setPlain(hz, String(v)); }
          mark(x.el, true); run.filled++;
        } else if (!x.el.value && ['zip', 'address1'].includes(x.m.field.key)) { run.addrSearch = true; mark(x.el, false); }
        continue;
      }
      if (x.addrPopup) {
        run.done.add(x.el);
        // 두 번째 채우기: 이미 주소 검색 창으로 들어갔으면 그대로
        if (/\d/.test(x.el.value)) { if (!x.el.readOnly) mark(x.el, true); continue; }
        run.addrSearch = true; if (!x.el.readOnly) mark(x.el, false); continue;
      }
      if (x.el.tagName === 'TEXTAREA' && !(x.m.field.key === 'duty')) continue;
      // 달력으로만 고르게 막아 둔(읽기 전용) 날짜 칸은 값 넣기 허용
      if (x.el.readOnly && !READONLY_OK.has(x.m.field.key) && !['date', 'month', 'period'].includes(x.m.field.type)) continue;
      let box = x.el.closest('td,dd,li') || x.el.parentElement;
      // 전화 3칸·년월일·기간처럼 칸마다 따로 감싼 경우 위로 올라가며 함께 묶음
      if (['phone', 'date', 'month', 'period'].includes(x.m.field.type)) {
        for (let k = 0; k < 3 && box.querySelectorAll('input,select').length === 1 && box.parentElement; k++) box = box.parentElement;
      }
      const id = (x.m.list || '') + '.' + x.m.field.key;
      const k = id + '|' + (x.layoutGroup ? x.layoutGroup : (gIndex.has(box) ? gIndex.get(box) : gIndex.set(box, gIndex.size).get(box)));
      let g = groups.find(g => g.k === k);
      if (!g) { g = { k, id, m: x.m, els: [] }; groups.push(g); }
      g.els.push(x.el);
    }
    return groups;
  }
  // 여러 줄 항목은 화면 순서대로 n번째 묶음에 n번째 값.
  // 글자·목록 칸 묶음과 버튼(라디오) 묶음을 화면 순서대로 함께 셈(학교마다 칸 모양이 섞여도 순서 유지)
  function numberRows(run) {
    const unitOrd = new Map();
    {
      const units = run.groups.filter(g => g.m.list).map(g => ({ key: g, el: g.els[0], id: g.id }))
        .concat([...run.radioGroups.values()].filter(r => r.x.m && r.x.m.list).map(r => ({ key: r, el: r.els[0], id: r.x.m.list + '.' + r.x.m.field.key })));
      units.sort((a, b) => a.el === b.el ? 0 : (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      const c = {}; for (const u of units) unitOrd.set(u.key, c[u.id] = (c[u.id] ?? -1) + 1);
    }
    return unitOrd;
  }

  // ---------- 값 정하기 ----------
  // 여러 줄 항목에서 이 칸이 받을 줄. byName: 자격증·어학은 같은 줄의 이름 칸에 적힌 것을 먼저 따름
  function pickRow(list, el, n, run, byName) {
    const arr = run.profile[list] || [];
    if (list === 'education') { const byBlock = schoolItem(el, run.profile); if (byBlock !== undefined) return byBlock; }
    let item = arr[n];
    if (list === 'education') { const byAttr = eduItemByAttr(el, arr); if (byAttr !== undefined) item = byAttr; }
    if (list === 'education') { const gh = ghEduItem(el, arr); if (gh !== undefined) item = gh; }
    if (byName && (list === 'certificates' || list === 'languages')) { const r = rowItem(el, list, arr, list === 'certificates' && (run.opts.requireCertificateName || siteHas('certificate-name-required'))); if (r !== undefined) item = r; }
    return item;
  }
  function listGroupValue(g, run) {
    const item = pickRow(g.m.list, g.els[0], run.unitOrd.get(g) ?? 0, run, true);
    g.els.forEach(e => state.rowOf.set(e, item || null));
    let value = listValue(g.m.list, item, g.m.field);
    if (g.m.list === 'education' && item && value) {
      const dsc = norm((g.els[0].placeholder || '') + ' ' + describe(g.els[0]));
      // 학교명 칸 안내가 '00대학(교) 00학과'처럼 학과까지 적게 하면 학교명 + 학과
      if (g.m.field.key === 'school' && /학과/.test(dsc) && item.major && !String(value).includes(item.major)) value = value + ' ' + item.major;
      // '학점(평점/만점)' 한 칸이면 3.85/4.5
      if (g.m.field.key === 'gpa' && /평점\/만점|평점\/총점/.test(dsc) && item.gpaMax && !String(value).includes('/')) value = value + '/' + item.gpaMax;
    }
    if (g.m.list === 'certificates' || g.m.list === 'languages') {
      const it = item || {}, nameKey = g.m.list === 'certificates' ? 'name' : 'test';
      const sg = splitGrade(it[nameKey] || '');
      const hasGradeCol = run.groups.some(x => x.id === g.m.list + '.grade');
      if (g.m.field.key === 'grade' && !it.grade) value = sg.grade;
      if (g.m.field.key === nameKey && hasGradeCol && !it.grade && sg.grade) value = sg.base;
      // 등급을 따로 저장했는데 사이트에 등급 칸이 없으면 이름 뒤에 붙여 넣음 (사회조사분석사 2급)
      if (g.m.field.key === nameKey && !hasGradeCol && it.grade && !splitGrade(it[nameKey] || '').grade && !/심화|기본/.test(it[nameKey] || '')) value = (it[nameKey] + ' ' + it.grade).trim();
    }
    return value; // 비어 있으면 내 정보에 없는 줄·칸이라 일부러 비워 둠
  }
  function scalarGroupValue(g, run) {
    let value = g.m.field.type === 'period' ? ((run.profile[g.m.field.from] || run.profile[g.m.field.to]) ? [run.profile[g.m.field.from], run.profile[g.m.field.to]] : '') : run.profile[g.m.field.key];
    if (!g.m.list && (g.m.field.key === 'name' || g.m.field.key === 'nameEn') && value) value = namePart(g.els[0], g.m.field.key, value, run.profile);
    return value;
  }

  // ---------- 특별한 묶음 ----------
  // 위에서부터 물어 true를 돌려주면 그 묶음은 끝난 것. 모두 지나가면 fillPlain이 채움. 새 예외는 여기에 하나 추가
  const GROUP_HANDLERS = [
    { id: 'address-dialog-only', run(g, value, targets, run) {
      // 주소가 한 칸 묶음에 (우편번호, 주소, 상세주소) 함께 있는 경우
      // 검색 버튼으로 넣는 주소칸: 값은 넣되(받아 주는 사이트도 있음), 검색 창 선택을 요구하는 사이트를 위해 알림
      // 화면 안 주소 검색 창으로 넣을 수 있는 사이트(코스트코 '우편번호', 그리팅 '주소 찾기'): 읽기 전용 주소칸에 값만 넣지 않고 뒤의 fillModalAddress에 맡김
      // (그리팅은 버튼을 누르기 전에는 검색 칸이 없음. 상자에서 검색 칸을 못 찾으면 fillModalAddress가 예전처럼 주소칸에 글자를 넣음)
      if (['zip', 'address1', 'address2'].includes(g.m.field.key) && g.els.every(e => e.readOnly) && !hasPostcodifyWidget() && modalAddrOpener()) {
        // 검색 상자가 끝내 주소를 넣지 못하면 팝업이 '주소 검색' 안내를 띄우도록 표시(성공하면 addressSearchDone이 덮음)
        run.addrSearch = true;
        g.els.forEach(e => run.done.add(e)); return true;
      }
    } },
    { id: 'address-search-hint', run(g, value, targets, run) {
      if (['zip', 'address1'].includes(g.m.field.key) && g.els.some(needsAddrSearch)) {
        run.addrSearch = true;
        g.els.map(needsAddrSearch).filter(Boolean).forEach(b => mark(b, false));
      }
    } },
    { id: 'address-in-one-cell', run(g, value, targets, run) {
      if (g.m.field.key === 'address1' && g.els.length >= 2) {
        const looksZip = el => /zip|post|우편/i.test((el.name || '') + (el.id || '') + (el.placeholder || '')) || (el.maxLength > 0 && el.maxLength <= 7) || (el.size > 0 && el.size <= 7);
        const rest = [run.profile.address1, run.profile.address2];
        g.els.forEach(el => {
          const v = looksZip(el) ? run.profile.zip : rest.shift();
          if (v && (run.opts.overwrite || isEmpty(el)) && setText(el, v)) { run.filled++; mark(el, true); }
          run.done.add(el);
        });
        return true;
      }
    } },
    { id: 'split-name', run(g, value, targets, run) {
      // 성·이름 칸이 한 묶음으로 잡히면 칸마다 따로 나눠 넣음
      if (!g.m.list && (g.m.field.key === 'name' || g.m.field.key === 'nameEn') && targets.length > 1) {
        const full = run.profile[g.m.field.key];
        let k = 0; for (const el of targets) { const v = namePart(el, g.m.field.key, full, run.profile); if (v) k += fillGroup([el], g.m.field, v, null) ? 1 : 0; else mark(el, false); }
        g.els.forEach(e => run.done.add(e)); if (k) run.filled++; return true;
      }
    } },
    { id: 'search-combo', run(g, value, targets, run) {
      // 검색형 목록(Ashby Location): 글자를 넣고 목록에서 골라야 저장됨 → 모아서 뒤에 처리
      const sc = targets.filter(isSearchCombo);
      if (sc.length && typeof value === 'string') {
        sc.forEach(el => { run.comboAsync.push({ el, value }); run.done.add(el); });
        if (sc.length === targets.length) { g.els.forEach(e => run.done.add(e)); return true; }
      }
    } },
    { id: 'react-select', run(g, value, targets, run) {
      // React 선택 목록(Greenhouse 등): 글자만 넣으면 선택되지 않아, 팝업이 크롬 디버거로 실제 키 입력해 고르도록 표시만 함
      const rs = targets.filter(isReactSelect);
      if (rs.length && typeof value === 'string') {
        rs.forEach(el => { const k = 'rs' + run.runTag + (run.rsTargets.length + 1); el.setAttribute('data-pubfill-rs', k); run.rsTargets.push({ key: k, value, alts: variants(value), field: (g.m.list ? g.m.list + '.' : '') + g.m.field.key }); run.done.add(el); });
        if (rs.length === targets.length) { g.els.forEach(e => run.done.add(e)); return true; }
      }
    } },
  ];
  function fillPlain(g, value, targets, run) {
    const n = fillGroup(targets, g.m.field, value, g.m.list);
    if (n > 0) {
      for (const el of targets) {
        if (el.tagName === 'INPUT' && FOCUS_TYPES.has((el.getAttribute('type') || '').toLowerCase()) && el.type !== 'password' && !el.readOnly && !hasFocusAlert(el)) {
          run.tiAttempted.push({ el, label: g.m.field.label });
        }
      }
    }
    run.filled += n;
    g.els.forEach(e => run.done.add(e));
  }
  function fillFieldGroup(g, run) {
    // Postcodify 검색으로 이미 다룬 주소 칸은 건너뜀. 상세주소는 다른 프레임에서 검색이 끝났다고 알려 온 경우에만 채움
    const addr = run.opts.addressState || {};
    if (addr.handled && usesPostcodify() && (['zip', 'address1'].includes(g.m.field.key) || (g.m.field.key === 'address2' && !addr.detail))) {
      g.els.forEach(e => run.done.add(e)); return;
    }
    const value = g.m.list ? listGroupValue(g, run) : scalarGroupValue(g, run);
    if (!value) {
      if (g.m.list) g.els.forEach(e => run.done.add(e));
      else if (!g.m.field.derived) run.missing.add(g.m.field.label);
      return;
    }
    const targets = run.opts.overwrite ? g.els : g.els.filter(isEmpty);
    if (!targets.length) { g.els.forEach(e => run.done.add(e)); return; }
    for (const h of GROUP_HANDLERS) if (h.run(g, value, targets, run)) return;
    fillPlain(g, value, targets, run);
  }
  function fillRadioGroup(rg, run) {
    const { x, els } = rg;
    if (!x.m) { mark(els[0], false); return; }
    let v;
    if (x.m.list) {
      const item = pickRow(x.m.list, els[0], run.unitOrd.get(rg) ?? 0, run, false);
      els.forEach(e => state.rowOf.set(e, item || null));
      v = listValue(x.m.list, item, x.m.field);
      if (!v) { els.forEach(e => run.done.add(e)); mark(els[0], false); return; }
      const rr = fillRadios(els, x.m.field, v);
      if (rr) { if (rr === 1) run.filled++; els.forEach(e => run.done.add(e)); } else { run.nochoice.add(x.m.field.label); mark(els[0], false); }
      return;
    }
    v = run.profile[x.m.field.key];
    if (!v) { if (!x.m.field.derived) run.missing.add(x.m.field.label); mark(els[0], false); return; }
    const rr = fillRadios(els, x.m.field, v);
    if (rr) { if (rr === 1) run.filled++; els.forEach(e => run.done.add(e)); }
    else { run.nochoice.add(x.m.field.label); mark(els[0], false); }
  }
  // 못 채운 빈 칸은 노란 표시
  function markBlanks(run) {
    for (const x of run.items) {
      if (run.done.has(x.el) || x.skip || x.el.type === 'radio') continue;
      if (x.el.tagName === 'TEXTAREA' && !(x.m && x.m.field.key === 'duty')) continue;
      if (isEmpty(x.el)) { mark(x.el, false); run.check++; }
    }
  }

  PF.add('fields', { groupRadios, fillSchoolSearch, groupFields, numberRows, fillFieldGroup, fillRadioGroup, markBlanks });
})(window.PubFillEngine);
