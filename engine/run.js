// 채우기 실행(__pubFill): 주소 검색 창을 먼저 다루고, 칸을 채우고, 뒤처리 단계를 차례로 부르고, 결과를 모음
(PF => {
  if (PF.has('run')) return;
  const {
    fillKliPostcodify, mark, visible, isEmpty, fieldRecords, state, clearMarks, analyze, groupRadios, fillSchoolSearch, groupFields, numberRows,
    fillFieldGroup, fillRadioGroup, fillWidgets, verifyButtons, markBlanks, attachPhoto, POST_STEPS, deriveProfile, fillAddressOnly, needsPostcodifyFirst
  } = PF;

  // 이번 채우기의 상태. 단계들이 이것 하나를 고쳐 나감
  function newRun(profile, opts, items) {
    return {
      profile, opts, items, filled: 0, check: 0, photo: 0, addrSearch: false, schoolSearch: false,
      done: new Set(),                        // 이미 다룬 칸
      missing: new Set(), nochoice: new Set(), // 내 정보에 없는 항목, 선택지를 못 찾은 항목
      comboAsync: [],                         // 검색형 목록: 뒤처리 단계에서 고름
      rsTargets: [], tiAttempted: [],         // 백그라운드(크롬 디버거)에 넘길 칸, 실제 키 입력 후보
      runTag: String(Date.now() % 1e6).padStart(6, '0') + String(Math.floor(Math.random() * 1e3)).padStart(3, '0'), // 표시 번호가 이전 채우기와 겹치지 않게 함
      radioGroups: null, groups: null, unitOrd: null,
    };
  }

  // ---------- 주소 검색 창을 먼저 다뤄야 하는 화면 ----------
  async function fillPostcodifyThenRest(profile, opts) {
    const address = document.querySelector('[name="currentAddress.address"]');
    const r = await fillKliPostcodify(profile);
    if (!r.handled) {
      const result = await fillPage(profile, { ...opts, addressState: { searched: true, handled: !!r.openRequested } });
      if (r.openRequested) result.addressSearchOpenRequested = true;
      return result;
    }
    const result = await fillPage(profile, { ...opts, addressState: { searched: true, handled: true } });
    if (r.success) {
      result.filled += r.filled;
      result.addrSearch = false;
      result.addressSearchDone = true;
      if (r.formAddress) mark(r.formAddress, true);
      if (r.formDetail && profile.address2) mark(r.formDetail, true);
    } else {
      result.addrSearch = true;
      result.addressSearchReason = r.reason || '';
      result.check++;
      mark(r.markTarget || address, false);
    }
    return result;
  }

  // JS 합성 이벤트(isTrusted:false)를 거부해 값이 지워진 일반 입력칸: 백그라운드가 실제 키 입력으로 재시도하도록 표시.
  // 초점이 나갈 때 지우는 사이트가 있어, 뒤처리 단계의 대기가 끝난 다음에 확인해야 함(test/blur-wipe.html)
  function collectTrusted(run, res) {
    const tiTargets = [];
    for (const a of run.tiAttempted) {
      const el = a.el;
      const want = el && el.__pubfillWant;
      if (el) delete el.__pubfillWant;
      if (!want || !el.isConnected || !visible(el) || el.disabled || el.readOnly || !isEmpty(el) || tiTargets.length >= 25) continue;
      const k = 'ti' + run.runTag + (tiTargets.length + 1);
      el.setAttribute('data-pubfill-ti', k);
      mark(el, false);
      tiTargets.push({ key: k, value: String(want), label: a.label });
      res = { ...res, filled: Math.max(0, res.filled - 1), check: res.check + 1 };
    }
    if (run.opts.records !== false) res = { ...res, records: fieldRecords(state.curMappings).map(({ 구조, ...r }) => r) }; // 칸별 결과(값 없음). 구조는 칸 목록 복사·보고서에서만
    return tiTargets.length ? { ...res, tiTargets } : res;
  }

  async function fillPage(profile, opts) {
    // 2차 채우기(keepMarks)는 1차에서 칠한 초록·노랑 표시를 지우지 않음
    if (!opts.keepMarks) clearMarks();
    const allMappings = opts.fieldMappings || {};
    const fieldMappings = allMappings[location.host] || allMappings;
    state.rowNameEls = null; state.curMappings = fieldMappings; state.rowOf = new WeakMap();
    const run = newRun(profile, opts, analyze(fieldMappings));
    document.querySelectorAll('[data-pubfill-rs],[data-pubfill-ti]').forEach(e => { e.removeAttribute('data-pubfill-rs'); e.removeAttribute('data-pubfill-ti'); });

    run.radioGroups = groupRadios(run);
    fillSchoolSearch(run);
    run.groups = groupFields(run);
    run.unitOrd = numberRows(run);
    for (const g of run.groups) fillFieldGroup(g, run);
    for (const rg of run.radioGroups.values()) fillRadioGroup(rg, run);
    const buttonChecks = [];
    run.filled += (await fillWidgets('main', { profile, opts, maps: fieldMappings, buttonChecks })).n;
    markBlanks(run);
    run.photo = attachPhoto(run);

    const { filled, check, missing, nochoice, addrSearch, schoolSearch, rsTargets, photo } = run;
    const open = await fillWidgets('open', { profile, opts, items: run.items, done: run.done, maps: fieldMappings });
    const ctx = { profile, opts, comboAsync: run.comboAsync, attemptedText: run.tiAttempted.length > 0, buttonChecks, done: run.done, maps: fieldMappings };
    ctx.res = { filled: filled + open.n, check: check + open.check, url: location.host, missing: [...new Set([...missing, ...open.missing])], nochoice: [...nochoice], addrSearch, schoolSearch: schoolSearch || open.schoolSearch, rsTargets, photo };
    for (const step of POST_STEPS) {
      if (opts.trace) opts.trace.push(step.id);
      await step.run(ctx);
      if (ctx.res.schoolPopupOpen) break; // 달력이나 주소 창이 학교 선택을 가리지 않게 함
    }
    verifyButtons(buttonChecks, ctx.res);
    return collectTrusted(run, ctx.res);
  }

  // opts: overwrite(이미 있는 값도 바꿈) · keepMarks(2차 채우기) · fieldMappings · addressOnly(주소 창 프레임) · addressState({ searched, handled, detail }: 프레임을 넘는 주소 검색 상태, fillflow.js가 줌)
  window.__pubFill = function (rawProfile, opts = {}) {
    const profile = deriveProfile(rawProfile);
    if (opts.addressOnly) return profile.address1 ? fillAddressOnly(profile) : { filled: 0, check: 0 };
    return needsPostcodifyFirst(profile, opts) ? fillPostcodifyThenRest(profile, opts) : fillPage(profile, opts);
  };

  PF.add('run', {});
})(window.PubFillEngine);
