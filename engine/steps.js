// 채우기 뒤처리 단계(POST_STEPS): 시간이 걸리는 일(목록 열기·달력·주소 검색 창 등). 순서가 곧 동작
(PF => {
  if (PF.has('steps')) return;
  const {
    comboPick, mark, fillSchoolButtons, fillSchools, fillSchoolPopups, sleep, calendarInputs, nativeSet, emit, pickCalendar, visible, norm, textOf, fireAt0, analyze,
    state, calIcon, calPicked, maskBox, postRowValue, maskTyped, dateParts, refocus, sendBlur, typeIntoMask, pickTitleCalendar, fillAddresses,
    fillEmergencyPhoneDropdowns, fillBirthDateDropdowns, fillEmailDomainDropdowns, fillWidgets
  } = PF;

  // ---------- 채우기 뒤처리 단계 ----------
  // 칸 묶음별 채우기가 끝난 뒤 시간이 걸리는 일(목록 열기·달력·주소 검색 창 등)을 이 순서대로 하나씩 함.
  // 각 단계는 ctx.res(채운 수·확인 필요 수 등)를 고쳐 다음 단계로 넘김. 새 뒤처리는 __pubFill을 고치지 않고 알맞은 자리에 단계 하나를 넣음.
  // ctx: { res, profile, opts, comboAsync(검색형 목록 대기열), done(이미 다룬 칸) }
  function countChoices(fill) {
    return async ctx => {
      const { n, check } = await fill(ctx.profile);
      ctx.res.filled += n;
      ctx.res.check += check;
    };
  }

  const POST_STEPS = [
    { id: 'search-combo', why: '검색형 목록(Ashby Location): 글자를 넣고 뜬 목록에서 고름', run: async ctx => {
      let { res } = ctx; const { profile, opts, comboAsync, done } = ctx;
      try {
        for (const c of comboAsync) {
          const ok = await comboPick(c.el, c.value);
          mark(c.el, ok);
          res = ok ? { ...res, filled: res.filled + 1 } : { ...res, check: res.check + 1 };
        }
      } finally { ctx.res = res; }
    } },
    { id: 'school-pick', why: '학교를 검색해 고르는 묶음: 버튼(졸업구분·학위 등) → 학교명. 고르면 새 칸이 나타날 수 있어 목록보다 먼저', run: async ctx => {
      const { profile, opts } = ctx;
      const buttons = fillSchoolButtons(profile), r = await fillSchools(profile, opts.overwrite);
      ctx.res = { ...ctx.res, filled: ctx.res.filled + buttons + r.n, check: ctx.res.check + r.check };
      const p = await fillSchoolPopups(profile, opts);
      if (p.open) ctx.res.schoolPopupOpen = true;
      if (p.verify) ctx.res.verifySchools = true;
      ctx.res = { ...ctx.res, filled: ctx.res.filled + p.n, check: Math.max(0, ctx.res.check - p.solved) + p.invalid, ...(p.reason ? { schoolSearchReason: p.reason } : {}) };
    } },
    { id: 'calendar-ymd', why: '연도→월→일 달력 칸과 복무 개월 버튼', run: async ctx => {
      let { res } = ctx; const { profile, opts, comboAsync, done } = ctx;
      try {
        // 앞에서 입력한 경우만 연동 목록 활성화와 지연된 값 삭제를 기다린다.
        if (res.filled || ctx.comboAsync.length || ctx.attemptedText || ctx.buttonChecks.some(a => a.accepted && !a.verified)) await sleep(400);
        // 연도·월·일을 눌러 고르는 달력: 글자로 넣은 값은 사이트가 인정하지 않아 달력으로 다시 고름
        for (const { inp, key } of calendarInputs()) {
          const v = profile[key]; if (!v || (profile.militaryMonths && inp.dataset.pubfillMonths === '1')) continue;
          // 앞 단계에서 '시작 ~ 끝'처럼 잘못 들어간 글자는 지우고 달력으로 다시 고름
          if (/~/.test(inp.value)) { nativeSet(inp, ''); emit(inp, new Event('input', { bubbles: true })); }
          const ok = await pickCalendar(inp, v); mark(inp, ok);
        }
        if (profile.militaryMonths) {
          // 사용자 결정(2026-11-20): 개월 버튼을 정해 두었으면 버튼을 누르고, 사이트가 그 개월 수에 맞춰 바꾼 날짜(예: 제대일 2014.03.25)를 그대로 둠
          const mb = [...document.querySelectorAll('button')].find(b => visible(b) && parseInt(norm(textOf(b)), 10) === +profile.militaryMonths && /개월$/.test(norm(textOf(b))));
          if (mb) {
            fireAt0(mb); await sleep(400);
            for (const { inp } of calendarInputs()) if (inp.value) { mark(inp, true); inp.dataset.pubfillMonths = '1'; } // 두 번째 채우기 때 다시 고르지 않도록
            mark(mb, true);
          }
        }
      } finally { ctx.res = res; }
    } },
    { id: 'calendar-icon-date', why: '달력 아이콘이 있는 한 개짜리 날짜(생년월일 등)를 달력으로 다시 고름', run: async ctx => {
      let { res } = ctx; const { profile, opts, comboAsync, done } = ctx;
      try {
        // 달력 아이콘 + YYYY.MM.DD 칸(생년월일 등 한 개짜리 날짜): 글자로 넣은 값은 칸에 보여도 사이트가 인정하지 않을 수 있음
        // (국민대 recruiter 생년월일: 글자는 남지만 "생년월일을 입력해주세요.") → 글자를 지우고 병역 날짜와 같은 연도→월→일 달력으로 고름.
        // 달력이 열리지 않는 사이트(글자 입력이 맞는 화면)는 원래 글자를 되돌려 놓음
        { const calSet = new Set(calendarInputs().map(c => c.inp));
          if (!document.querySelector('input[placeholder*="yyyy" i]')) return;
          for (const x of analyze(state.curMappings)) {
            const el = x.el;
            if (!x.m || x.m.list || x.m.field.type !== 'date' || el.readOnly || el.dataset.scope || calSet.has(el) || !visible(el)) continue;
            if (!/Y{4}/i.test(el.placeholder || '') || !calIcon(el)) continue;
            const v = profile[x.m.field.key]; if (!v) continue;
            if (el.value && calPicked.get(el) === el.value) continue; // 두 번째 채우기: 이미 달력으로 고름
            const wasDone = done.has(el), before = el.value;
            if (before) { nativeSet(el, ''); emit(el, new Event('input', { bubbles: true })); await sleep(80); }
            const ok = await pickCalendar(el, v);
            if (ok) { calPicked.set(el, el.value); mark(el, true); if (!wasDone) res = { ...res, filled: res.filled + 1 }; continue; }
            // 달력으로 못 골랐으면: 열린 달력을 닫고 원래 글자를 되돌림. 원래 글자도 없었으면 확인 필요로 셈
            for (const t of [document.activeElement, document]) t && emit(t, new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
            if (before && !el.value) { nativeSet(el, before); emit(el, new Event('input', { bubbles: true })); emit(el, new Event('change', { bubbles: true })); }
            if (!el.value) { mark(el, false); res = { ...res, filled: res.filled - (wasDone ? 1 : 0), check: res.check + 1 }; }
          } }
      } finally { ctx.res = res; }
    } },
    { id: 'mask-retype', why: '입력 틀 칸(날짜·우편번호·전화)에 한 글자씩 다시 침', run: async ctx => {
      let { res } = ctx; const { profile, opts, comboAsync, done } = ctx;
      try {
        if (![...document.querySelectorAll('input')].some(maskBox)) return;
        // 입력 틀 칸(날짜·우편번호·전화 등 EditMask/MaskEdit/DateInput): 통째로 넣은 값이 내부 모델에 안 들어갔을 수 있어 한 글자씩 다시 침
        { const ord = {}; let waited = false;
          for (const x of analyze(state.curMappings)) {
            if (!x.m || x.el.tagName !== 'INPUT' || x.el.readOnly || !visible(x.el) || !maskBox(x.el)) continue;
            const isDateMask = ['date', 'month'].includes(x.m.field.type);
            const isNumMask = !x.m.list && (['zip', 'phone', 'tel'].includes(x.m.field.key) || x.m.field.type === 'phone');
            if (!isDateMask && !isNumMask) continue;
            // 앞 단계 값 넣기가 보낸 늦은 초점 신호(focusPulse: 약 0.5초 뒤 blur)가 끝난 뒤에 시작(중간에 오면 틀이 지워짐)
            if (!waited) { await sleep(600); waited = true; }
            let v;
            if (x.m.list) v = postRowValue(x, ord, profile);
            else v = profile[x.m.field.key];
            if (!v) continue;
            const el = x.el;
            // 칸에 글자가 보여도 사이트 내부 값에 들어갔는지 알 수 없음(숭의여대 생년월일·연성대 우편번호 EditMask) → 한 글자씩 다시 침. 두 번째 채우기는 건너뜀
            if (el.value && maskTyped.get(el) === el.value) continue;
            const wasDone = done.has(el);
            let ok;
            if (isDateMask) {
              const [y, mo, d] = dateParts(v); if (!/^\d{4}$/.test(y) || !mo) continue;
              const want = y + String(mo).padStart(2, '0') + (x.m.field.type === 'date' && d ? String(d).padStart(2, '0') : '');
              // 틀의 칸 수(년도-월-일 = 3, 년도-월 = 2)에 맞춰 글자 수를 정함
              await refocus(el); const parts = (el.value || '').split(/[-./]/).length; sendBlur(el); await sleep(50);
              ok = await typeIntoMask(el, parts >= 3 ? want : want.slice(0, 6));
            } else {
              const wantStr = (el.value && /\d/.test(el.value)) ? el.value : String(v);
              if (!/\d/.test(wantStr)) continue;
              ok = await typeIntoMask(el, wantStr, true);
            }
            if (ok === null) continue;
            if (ok) maskTyped.set(el, el.value);
            mark(el, ok);
            if (ok && !wasDone) res = { ...res, filled: res.filled + 1 };
            if (!ok) res = { ...res, filled: res.filled - (wasDone ? 1 : 0), check: res.check + 1 };
          } }
      } finally { ctx.res = res; }
    } },
    { id: 'readonly-calendar', why: '읽기 전용 달력 칸이 비었으면 달력에서 고름', run: async ctx => {
      let { res } = ctx; const { profile, opts, comboAsync, done } = ctx;
      try {
        if (!document.querySelector('input[readonly],textarea[readonly]')) return;
        // 읽기 전용 달력칸: 아직 비어 있으면 달력에서 고름
        { const ord = {};
          for (const x of analyze(state.curMappings)) {
            if (!x.m || !['date', 'month'].includes(x.m.field.type) || !x.el.readOnly || !visible(x.el)) continue;
            let v;
            if (x.m.list) v = postRowValue(x, ord, profile); // 이미 찬 줄도 세어야 둘째 줄이 첫째 값을 받지 않음
            else v = profile[x.m.field.key];
            if (!v || x.el.value) continue;
            const ok = await pickTitleCalendar(x.el, v); mark(x.el, ok);
            if (ok) res = { ...res, filled: res.filled + 1 };
          } }
      } finally { ctx.res = res; }
    } },
    { id: 'address', why: '주소 검색 창(현주소·주민등록지). 방식과 순서는 engine/address/index.js', run: async ctx => { ctx.res = await fillAddresses(ctx.profile, ctx.opts, ctx.res); } },
    { id: 'emergency-prefix', why: '비상연락처 앞자리 목록', run: countChoices(fillEmergencyPhoneDropdowns) },
    { id: 'birth-dropdowns', why: '생년월일 월·일 목록', run: countChoices(fillBirthDateDropdowns) },
    { id: 'email-domain', why: '이메일 도메인 목록', run: countChoices(fillEmailDomainDropdowns) },
    { id: 'dropdowns', why: '버튼으로 여는 목록 등 마지막에 채우는 칸 모양(등록표 when: last)', run: async ctx => {
      const r = await fillWidgets('last', ctx);
      ctx.res = { ...ctx.res, filled: ctx.res.filled + r.n, check: ctx.res.check + r.check, ...(r.missing.length ? { missing: [...new Set([...(ctx.res.missing || []), ...r.missing])] } : {}) };
    } },
  ];

  PF.add('steps', { POST_STEPS });
})(window.PubFillEngine);
