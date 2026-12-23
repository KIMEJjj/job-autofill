// 학교를 검색해서 고르는 학력 화면: 학교명 검색(치면 목록이 뜸), 학교 묶음 안의 버튼(졸업구분·주야간·학위·입학·본교)
(PF => {
  if (PF.has('school')) return;
  const {
    sleep, norm, textOf, visible, choiceMemo, LISTS, variants, listValue, isEmpty, schoolBlocks, schoolItem, nativeSet, fireAt0, mark,
    buttonGroups, isOn, analyze, state, eduItemByAttr, SIDO, sendFocus, pressEnter,
    emit, setPlain
  } = PF;

  // 검색어와 목록의 표기 차이: '○○고' = '○○고등학교'
  const schoolKey = s => norm(s).replace(/고등학교$/, '고').replace(/대학교$/, '대');
  const shortName = s => String(s).trim().replace(/고등학교$/, '고').replace(/대학교$/, '대');

  // 학교명을 치고, 새로 뜬 목록에서 이름이 같은 것 하나만 누름. '○○ 등록하기'(직접 등록)와 비슷한 이름은 누르지 않음
  async function pickSchool(el, name) {
    const want = schoolKey(name), near = e => { const a = el.getBoundingClientRect(), b = e.getBoundingClientRect(); return b.right >= a.left - 60 && b.left <= a.right + 200 && b.bottom >= a.top - 400 && b.top <= a.bottom + 500; };
    const list = () => [...document.querySelectorAll('li,button,a,p,span,div,[role="option"]')].filter(e => !e.contains(el) && visible(e) && near(e) && textOf(e).length <= 60);
    fireAt0(el); if (el.focus) el.focus();
    const before = new Set(list());
    for (const query of [...new Set([String(name).trim(), shortName(name)])]) {
      nativeSet(el, query);
      emit(el, new Event('input', { bubbles: true }));
      for (const type of ['keydown', 'keyup']) emit(el, new KeyboardEvent(type, { key: query.slice(-1), bubbles: true }));
      for (let t = 0, seen = 0; t < 14 && seen < 3; t++) {
        await sleep(200);
        const fresh = list().filter(e => !before.has(e));
        if (fresh.length) seen++; // 목록이 떴는데 같은 이름이 없으면 조금 더 보고 그만둠
        const same = fresh.filter(e => schoolKey(textOf(e)) === want);
        const hits = same.filter(e => !same.some(x => x !== e && e.contains(x)));
        if (!hits.length) continue;
        if (hits.length > 1) return false; // 같은 이름이 여러 개면 사용자가 고름
        fireAt0(hits[0].closest('button,a,[role="option"]') || hits[0]); await sleep(350);
        return true;
      }
    }
    return false;
  }
  // 학교 묶음마다 내 학력의 맞는 줄로 학교명을 고름
  async function fillSchools(profile, overwrite) {
    let n = 0, check = 0;
    for (const b of schoolBlocks()) {
      const item = schoolItem(b.input, profile), name = item && item.school;
      if (!name || (!overwrite && !isEmpty(b.input)) || choiceMemo.get(b.input) === name) continue;
      const ok = await pickSchool(b.input, name);
      if (ok) choiceMemo.set(b.input, name); // 고른 뒤 칸을 비우고 이름표만 남기는 화면에서 2차 때 다시 고르지 않음
      mark(b.input, ok); if (ok) n++; else check++;
    }
    return { n, check };
  }

  // ---------- 검색 팝업에서만 고르는 학교명(읽기 전용 칸 + 옆 돋보기) ----------
  // 돋보기 → 화면 안에 새로 뜬 창의 글자 칸에 학교명 → 검색 → 이름이 똑같은 줄 하나만 누름. 같은 이름이 여럿이면 내 정보의 학교소재지로 가리고,
  // 그래도 하나가 아니면 창을 유지하고 사용자에게 맡김. 칸에 실제로 그 학교명이 들어왔는지 확인한 것만 채운 것으로 봄
  const OPEN_HINT = /search|srch|검색|찾기|조회|돋보기/i;
  const hintOf = b => [b.className, b.id, b.title, b.getAttribute('aria-label'), textOf(b)].join(' ');
  const editable = i => visible(i) && !i.disabled && !i.readOnly && /^(text|search|)$/.test((i.getAttribute('type') || '').toLowerCase());
  function popupOpener(el) {
    for (let box = el.parentElement, k = 0; box && k < 3; box = box.parentElement, k++) {
      if ([...box.querySelectorAll('input:not([type=hidden]),select')].some(i => i !== el && visible(i))) return null; // 다른 칸의 버튼까지 올라가지 않음
      const b = [...box.querySelectorAll('a,button,[role="button"],input[type="button"]')].find(x => visible(x) && OPEN_HINT.test(hintOf(x)));
      if (b) return b;
    }
    return null;
  }
  async function until(f, ms) { for (let t = 0; t <= ms; t += 150) { const v = f(); if (v) return v; await sleep(150); } return null; }
  // 한 줄의 글자를 낱말로 나눠, 이름과 똑같은 낱말이 하나 있고 나머지가 다른 학교·캠퍼스를 뜻하지 않으면 같은 학교.
  // '테스트고등학교', '테스트고등학교 (서울)', '테스트고등학교 서울특별시 중구', '[서울] 테스트고등학교'. '북테스트고등학교', '테스트대학교 서울캠퍼스'는 다름
  const words = t => String(t || '').split(/[\s()\[\]（）［］,|/·:>-]+/).filter(Boolean);
  const OTHER_SCHOOL = /(학교|대학|대학원|캠퍼스|분교|부설|부속|방송통신|검색|결과)/;
  function sameSchool(text, want) {
    if (schoolKey(text) === want) return true;
    const ws = words(text), i = ws.findIndex(w => schoolKey(w) === want);
    return i >= 0 && !ws.some((w, k) => k !== i && OTHER_SCHOOL.test(w));
  }
  // 시·도가 생략된 결과는 단독으로 도를 알 수 있는 시 이름만 사용. 광주시처럼 모호한 약칭은 추정하지 않음.
  const cities = {
    경기: '수원 성남 의정부 안양 부천 광명 평택 동두천 안산 고양 과천 구리 남양주 오산 시흥 군포 의왕 하남 용인 파주 이천 안성 김포 화성 양주 포천 여주',
    강원: '춘천 원주 강릉 동해 태백 속초 삼척', 충북: '청주 충주 제천', 충남: '천안 공주 보령 아산 서산 논산 계룡 당진',
    전북: '전주 군산 익산 정읍 남원 김제', 전남: '목포 여수 순천 나주 광양',
    경북: '포항 경주 김천 안동 구미 영주 영천 상주 문경 경산', 경남: '창원 진주 통영 사천 김해 밀양 거제 양산', 제주: '서귀포'
  };
  const cityProvince = new Map(Object.entries(cities).flatMap(([area, names]) => names.split(' ').map(n => [n + '시', area])));
  function schoolProvince(text, want) {
    for (const w of words(text)) {
      if (schoolKey(w) === want || /학교|대학/.test(w)) continue;
      if (cityProvince.has(w)) return cityProvince.get(w);
      if (w === '광주시') continue;
      for (const [prefix, area] of SIDO) {
        if (!w.startsWith(prefix)) continue;
        const rest = w.slice(prefix.length);
        if (!rest || /^(특별자치도|특별자치시|특별시|광역시|도|시)(?:$|[가-힣]+[시군구]$)/.test(rest)) return area;
      }
    }
    return '';
  }
  const ambiguous = '이름이 같은 학교가 여럿이라 직접 골라 주세요.';
  function chooseSchoolRow(rows, item, want) {
    const area = schoolProvince(item.region, want);
    if (!area) return rows.length === 1 ? { picked: rows[0] } : { reason: ambiguous };
    const matches = [], unknown = [];
    for (const pair of rows) {
      const [row, target] = pair;
      const parts = [...row.querySelectorAll('*')].filter(e => !e.children.length && visible(e)).map(textOf);
      // 결과에 표시되거나 지역으로 명시된 속성만 비교. 링크 코드나 임의 속성은 해석하지 않음.
      const hints = [target, row].flatMap(e => ['data-region', 'data-sido', 'data-location', 'data-schl-lctn-nm', 'aria-label', 'title'].map(k => e.getAttribute(k)));
      const found = schoolProvince([textOf(row), ...parts, ...hints].join(' '), want);
      if (!found) unknown.push(pair);
      else if (found === area) matches.push(pair);
    }
    if (matches.length === 1 && !unknown.length) return { picked: matches[0] };
    if (unknown.length && !matches.length) return { unknown, area };
    if (unknown.length) return { reason: '검색 결과에서 학교 소재지를 구분할 수 없어 직접 선택해 주세요.' };
    return { reason: matches.length ? ambiguous : '학교명은 같지만 소재지가 일치하지 않습니다.' };
  }
  // 같은 학력의 이름·코드·소재지를 한 묶음으로 확인.
  // 반복 학력의 다른 줄이나 기존 선택값은 복원 대상으로 삼지 않음.
  function schoolFields(el) {
    const suffix = el.name.match(/(?:schlNm|schoolName|school_name)$/i);
    if (!suffix) return null;
    const prefix = el.name.slice(0, -suffix[0].length).toLowerCase();
    const inputs = [...document.querySelectorAll('input[name]')].filter(i => i.form === el.form);
    const field = names => {
      const found = inputs.filter(i => names.some(n => i.name.toLowerCase() === prefix + n));
      return found.length === 1 ? found[0] : null;
    };
    const area = field(['schllctnnm', 'schoolregion', 'schoollocation', 'school_region', 'school_location']);
    const code = field(['schlcd', 'schoolcode', 'school_code']);
    if (!area || !area.readOnly || !visible(area) || !code || code.type !== 'hidden') return null;
    const fields = [el, code, area];
    const empty = () => fields.every(i => i.isConnected && !i.value);
    const initial = fields.map(i => i.value);
    const hadValue = code.hasAttribute('value');
    const write = async values => {
      if (!fields.every(i => i.isConnected)) return false;
      fields.forEach((i, k) => setPlain(i, values[k]));
      if (!hadValue && !values[1]) code.removeAttribute('value');
      await sleep(150);
      return fields.every((i, k) => i.isConnected && i.value === values[k]);
    };
    return { area, code, empty, restore: () => write(initial), clear: () => write(['', '', '']) };
  }

  function matchesApplied(el, fields, want, area) {
    return el.isConnected && fields.area.isConnected && fields.code.isConnected && !!fields.code.value &&
      sameSchool(el.value, want) && schoolProvince(fields.area.value, want) === area;
  }
  const mismatch = '지원서의 학교명 또는 소재지가 내 정보와 일치하지 않습니다.';
  // 목록의 지역 표기는 우선순위만 정함. 본문에 반영된 값이 안정된 후에만 성공 처리.
  async function verifySchoolChoice(el, fields, want, dialog, area, retry) {
    const fail = reason => ({ ok: false, reason, open: dialog.isConnected && visible(dialog) });
    const applied = await until(() => el.value && fields.area.value && fields.code.value, 2500);
    if (applied) await sleep(700);
    if (applied && matchesApplied(el, fields, want, area)) return { ok: true };
    const actual = schoolProvince(fields.area.value, want);
    if (!await fields.restore()) return fail('학교 칸을 복원하지 못했습니다. 학교명과 소재지를 직접 확인해 주세요.');
    if (!applied || !actual || visible(dialog)) return fail('학교 선택 후 소재지를 확인하지 못했습니다.');
    return { retry: retry + 1 };
  }
  async function pickSchoolPopup(el, item) {
    const trial = { index: 0, order: null };
    while (true) {
      const r = await searchSchoolPopup(el, item, trial);
      if (!r || !r.retry) return r;
      trial.index = r.retry;
    }
  }
  async function searchSchoolPopup(el, item, trial) {
    const opener = popupOpener(el); if (!opener) return null;
    const shown = new Set([...document.querySelectorAll('body *')].filter(visible)), want = schoolKey(item.school);
    const btns = box => [...box.querySelectorAll('button,a,[role="button"],input[type="button"]')].filter(visible);
    const label = b => (b.tagName === 'INPUT' ? b.value : textOf(b)).replace(/\s/g, '');
    fireAt0(opener);
    let search = null, dialog = null;
    // 새로 뜬 것 가운데 검색 칸을 품은 가장 바깥 상자 = 창. 뜬 뒤에 안의 내용을 갈아 끼우는 사이트가 있어 검색할 때마다 다시 찾음
    const find = async ms => {
      search = await until(() => [...document.querySelectorAll('input')].find(i => editable(i) && !shown.has(i)), ms); if (!search) return false;
      dialog = search.parentElement; for (let e = dialog; e && e !== document.body; e = e.parentElement) if (!shown.has(e)) dialog = e;
      return true;
    };
    if (!await find(3000)) return { ok: false, reason: '검색 창에서 학교명을 적을 칸을 찾지 못했습니다.' };
    await sleep(300); // 창이 다 뜬 뒤 검색 칸을 비우는 사이트
    const same = e => sameSchool(textOf(e), want);
    const rowsOf = () => {
      const hits = [...dialog.querySelectorAll('li,tr,td,a,button,p,span,strong,em,b,div,label,[role="option"]')].filter(e => visible(e) && !e.contains(search) && textOf(e).length <= 80 && same(e));
      const leaves = hits.filter(e => !hits.some(x => x !== e && e.contains(x))), rows = new Map();
      // 하나의 링크 안에서 이름을 여러 번 표시해도 선택 대상은 하나. 서로 다른 링크는 합치지 않음.
      const targets = [...new Set(leaves.map(e => e.closest('button,a,[role="option"]') || e))];
      for (const target of targets) {
        if (!dialog.contains(target)) continue;
        let row = target.closest('li,tr,[role="option"]');
        if (row && dialog.contains(row)) {
          if (target.matches('a,button') && targets.some(x => x !== target && row.contains(x))) row = target;
        } else {
          const parent = target.parentElement;
          row = parent.contains(search) || targets.some(x => x !== target && parent.contains(x))
            || parent.querySelectorAll('a,button,[role="option"]').length > 1 ? target : parent;
        }
        if (!rows.has(row)) rows.set(row, target);
      }
      return [...rows];
    };
    let picked = null, reason = '검색 결과에서 이름이 같은 학교를 찾지 못했습니다.';
    const full = String(item.school).trim(), queries = [...new Set([full, shortName(item.school)])];
    for (let q = 0, again = false; q < queries.length; q++) {
      const query = queries[q];
      if (!search.isConnected && !await find(1500)) { reason = '검색 창이 도중에 닫혔습니다.'; break; }
      sendFocus(search); nativeSet(search, query);
      emit(search, new Event('input', { bubbles: true })); emit(search, new Event('change', { bubbles: true }));
      emit(search, new KeyboardEvent('keyup', { key: query.slice(-1), bubbles: true }));
      const go = btns(dialog).find(b => /^(검색|조회|찾기)(하기)?$/.test(label(b))) || popupOpener(search);
      if (go) fireAt0(go); else pressEnter(search);
      let rows = await until(() => { const x = rowsOf(); return x.length ? x : null; }, 3000);
      if (!rows) { if (!search.isConnected && !again) { again = true; q--; } continue; } // 검색하는 사이에 창 내용이 바뀌었으면 같은 말로 한 번 더
      await sleep(300); rows = rowsOf(); // 결과가 다 그려진 뒤 다시 셈
      if (!rows.length) { reason = '검색 결과가 갱신되어 일치하는 학교를 찾지 못했습니다.'; continue; }
      const decision = chooseSchoolRow(rows, item, want);
      const expected = schoolProvince(item.region, want);
      if (expected && (decision.unknown || decision.picked || trial.order)) {
        const fields = schoolFields(el);
        if (!fields || !fields.empty()) {
          reason = '학교명·학교 코드·소재지를 함께 확인할 수 없어 직접 선택해 주세요.';
          break;
        }
        // 표시와 실제 반영값이 다르면 나머지 동명이교도 실제 결과로 판별.
        if (!trial.order) {
          const first = decision.picked ? [decision.picked] : decision.unknown;
          trial.order = [...first, ...rows.filter(pair => !first.includes(pair))].map(pair => rows.indexOf(pair));
        }
        if (trial.order.length !== rows.length || trial.index >= rows.length) {
          reason = trial.order.length !== rows.length ? '검색 결과가 바뀌어 직접 선택해 주세요.' : '확인한 학교 중 소재지가 일치하는 곳이 없습니다.';
          break;
        }
        const [row, candidate] = rows[trial.order[trial.index]];
        const radio = row.querySelector('input[type="radio"],input[type="checkbox"]');
        const inner = btns(row).find(b => /^(선택|적용)(하기)?$/.test(label(b)));
        const target = radio || inner || candidate;
        const confirms = btns(dialog).filter(b => /^(학교)?(확인|선택|적용)(하기|완료)?$/.test(label(b))
          && !b.matches('button:not([type="button"])') && !rows.some(([r]) => r.contains(b)));
        const confirm = confirms.length === 1 && confirms[0];
        if (target.matches('button:not([type="button"])') || (decision.unknown && (!confirm ||
            !candidate.matches('a,button,[role="option"],li') || !sameSchool(textOf(candidate), want)))) {
          reason = '소재지를 안전하게 확인할 수 없어 직접 선택해 주세요.';
          break;
        }
        fireAt0(target);
        if (confirm) {
          await sleep(150);
          if (fields.empty() && confirm.isConnected && visible(confirm) && !confirm.disabled) fireAt0(confirm);
        }
        return verifySchoolChoice(el, fields, want, dialog, expected, trial.index);
      }
      picked = decision.picked;
      if (!picked) reason = decision.reason;
      break;
    }
    const got = () => !isEmpty(el) && sameSchool(el.value, want);
    if (picked) {
      const [row, leaf] = picked, radio = row.querySelector('input[type="radio"],input[type="checkbox"]');
      const inner = btns(row).find(b => /^(선택|적용)(하기)?$/.test(label(b)));
      fireAt0(radio || inner || leaf.closest('button,a,[role="option"]') || leaf);
      if (!await until(got, 900)) { const ok = btns(dialog).find(b => b !== inner && !row.contains(b) && /^(학교)?(선택|확인|적용|등록|입력)(하기|완료)?$/.test(label(b))); if (ok) { fireAt0(ok); await until(got, 1500); } }
      if (!got()) reason = '학교를 눌렀지만 지원서 칸에 들어가지 않았습니다.';
    }
    if (got() && search.isConnected && visible(search)) { const x = btns(dialog).find(b => /^(닫기|취소|창닫기)$/.test(label(b)) || /(^|[\s_-])close/i.test(b.className)); if (x) fireAt0(x); await until(() => !visible(search), 1200); }
    return got() ? { ok: true } : { ok: false, reason, open: dialog.isConnected && visible(dialog) };
  }
  const popupTried = new WeakMap(); // 방금 못 고른 칸을 두 번째 채우기(keepMarks)에서 다시 열지 않음
  // 마지막 디버거 작업까지 마친 뒤에도 확인. 실제 값은 확장 실행 결과로 내보내지 않음.
  let finalChecks = [];
  function checkSchoolResults() {
    let failed = 0;
    for (const { el, want, area } of finalChecks) {
      const fields = schoolFields(el);
      if (fields && matchesApplied(el, fields, want, area)) continue;
      failed++;
      mark(el, false);
      if (fields) mark(fields.area, false);
    }
    finalChecks = [];
    return failed;
  }
  async function fillSchoolPopups(profile, opts) {
    let n = 0, ord = 0, reason = '', solved = 0, invalid = 0, open = false;
    if (!opts.keepMarks) finalChecks = [];
    if (!profile.education?.some(item => item?.school)) return { n, solved, reason, open, invalid, verify: false };
    const schools = analyze(state.curMappings).filter(x => x.m && x.m.list === 'education' && x.m.field.key === 'school' && x.el.tagName === 'INPUT' && x.el.readOnly && visible(x.el));
    for (const { el } of schools) {
      const arr = profile.education || [], byAttr = eduItemByAttr(el, arr), item = byAttr !== undefined ? byAttr : arr[ord]; ord++;
      if (!item || !item.school || !popupOpener(el)) continue;
      const want = schoolKey(item.school), area = schoolProvince(item.region, want), fields = schoolFields(el);
      const existing = !isEmpty(el);
      if (existing) {
        if (!area || !fields || !sameSchool(el.value, want) || matchesApplied(el, fields, want, area)) continue;
        if (!opts.overwrite || !await fields.clear()) {
          const preserved = !opts.overwrite || await fields.restore();
          mark(el, false); mark(fields.area, false); invalid++;
          reason = mismatch + (preserved ? ' 기존 값을 유지했습니다. 학교를 직접 다시 선택해 주세요.' : ' 기존 선택을 복원할 수 없어 직접 확인해 주세요.');
          continue;
        }
      } else if (opts.keepMarks && popupTried.get(el) === item.school) continue;
      popupTried.set(el, item.school);
      let r;
      try { r = await pickSchoolPopup(el, item); }
      finally {
        if (existing && !r?.ok && !await fields.restore()) {
          r = { ok: false, reason: '기존 학교를 복원하지 못했습니다. 직접 확인해 주세요.' };
        }
      }
      if (!r) continue;
      mark(el, r.ok);
      if (fields) mark(fields.area, r.ok && !!fields.area.value);
      if (r.ok) {
        n++;
        if (!existing) solved += fields && fields.area.value ? 2 : 1;
        if (area && fields) finalChecks.push({ el, want, area });
      } else {
        if (existing) invalid++;
        reason = r.reason;
        if (r.open) { open = true; break; }
      }
    }
    return { n, solved, reason, open, invalid, verify: finalChecks.length > 0 };
  }

  const ALT = { 신입학: ['입학', '신입'], 편입학: ['편입'], 재입학: ['재입'] };
  const CHOICES = LISTS.find(l => l.key === 'education').fields.filter(f => ['status', 'dayNight', 'degree', 'campus', 'admission'].includes(f.key));
  // 학교 묶음 안의 버튼: 보기 글자로 항목을 알아봄('학교정보' 한 이름표 아래 주간/야간과 본교/분교가 함께 있음)
  function fillSchoolButtons(profile) {
    let n = 0;
    const words = v => [...new Set([...variants(v), ...(ALT[v] || [])])];
    for (const [, bs] of buttonGroups()) {
      const item = schoolItem(bs[0], profile); if (!item) continue;
      const ts = bs.map(b => norm(textOf(b)));
      const field = CHOICES.find(f => f.choices.filter(Boolean).filter(c => words(c).some(w => ts.includes(w))).length >= 2);
      const v = field && listValue('education', item, field); if (!v) continue;
      const b = words(v).map(w => bs.find(x => norm(textOf(x)) === w)).find(Boolean); if (!b) continue;
      if (isOn(b)) { mark(b, true); continue; }
      fireAt0(b); mark(b, true); n++;
    }
    return n;
  }

  PF.add('school', { fillSchools, fillSchoolButtons, fillSchoolPopups, checkSchoolResults });
})(window.PubFillEngine);
