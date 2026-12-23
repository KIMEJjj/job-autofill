// 고르는 칸: 버튼 묶음, 눌러서 여는 목록(cl-combobox·eXria 포함), 검색형 목록, 이메일 도메인·비상연락처·생년월일 목록
(PF => {
  if (PF.has('choices')) return;
  const {
    norm, textOf, visible, SCALAR_FIELDS, groupTitle, fpButtons, isUserSkip, state, mappingFor, scoreField, dateParts, press, mark, variants,
    nativeSet, emit, sleep, schoolBlocks, LISTS, fpDropdown, precedingText, visualLabel, listValue, schoolItem, NEG, fireAt0, choiceMemo, describe,
    setText, analyze, phoneParts, birthInputPart, xriaComboBtn, fieldShape
  } = PF;

  // <button type="button">비대상</button><button type="button">대상</button> 형태
  const BTN_SEL = 'button[type="button"],[role="radio"],[role="button"],a[href^="#"],a[href^="javascript"]';
  const isOn = b => /\b(on|active|selected|checked|current)\b/i.test(b.className) || b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-checked') === 'true';
  function buttonGroups() {
    const byParent = new Map();
    document.querySelectorAll(BTN_SEL).forEach(b => {
      const t = norm(textOf(b));
      if (!t || t.length > 8 || !visible(b) || b.closest('label') || b.querySelector('input')) return;
      const p = b.parentElement; if (!byParent.has(p)) byParent.set(p, []); byParent.get(p).push(b);
    });
    // 버튼마다 상자로 한 겹 감싼 경우(트리니티항공 등): 혼자인 버튼은 한 단계 위에서 다시 묶음
    for (const [p, bs] of [...byParent.entries()]) {
      if (bs.length !== 1 || !p.parentElement) continue;
      const gp = p.parentElement; byParent.delete(p);
      if (!byParent.has(gp)) byParent.set(gp, []); byParent.get(gp).push(bs[0]);
    }
    // 화면에 보이지 않는 입력칸(숨은 라디오 등)은 묶음 판단에서 제외
    const hasVisibleInput = p => [...p.querySelectorAll('input:not([type=hidden]),select,textarea')].some(visible);
    return [...byParent.entries()].filter(([p, bs]) => bs.length >= 2 && bs.length <= 6 && !hasVisibleInput(p));
  }
  // 명시한 접근성 상태가 있으면 장식용 클래스보다 우선한다.
  function selected(b) {
    const flags = ['aria-pressed', 'aria-checked', 'aria-selected']
      .map(name => b.getAttribute(name)).filter(value => value != null);
    return flags.length ? flags.every(value => value === 'true') : isOn(b);
  }
  let buttonAttempts = new WeakMap();
  function fillButtonGroups(profile, { overwrite = false, keepMarks = false } = {}, checks) {
    if (!keepMarks) buttonAttempts = new WeakMap();
    let n = 0;
    const choiceFields = SCALAR_FIELDS.filter(f => f.type === 'select');
    for (const [p, bs] of buttonGroups()) {
      const d = norm(groupTitle(p));
      const gfp = fpButtons(p, bs); p.__pubfillFingerprint = gfp;
      if (isUserSkip(gfp, state.curMappings)) continue;
      const previous = buttonAttempts.get(p);
      if (previous && previous.fp === gfp) {
        // 다른 칸 때문에 2차가 실행돼도 같은 버튼은 다시 누르지 않는다.
        previous.group = bs;
        previous.target = bs.find(b => norm(textOf(b)) === previous.word) || previous.target;
        checks.push(previous);
        continue;
      }
      if (!overwrite && bs.some(selected)) continue;
      const mapped = mappingFor(gfp, state.curMappings);
      let f = choiceFields.map(f => [f, scoreField(f, d)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1])[0];
      if (mapped && !mapped.list) f = [mapped.field, 99];
      // 복무 개월 버튼(18 개월 / 21 개월 / 24 개월): 입대일·전역일로 개월 수를 계산해 같은 버튼을 누름 (트리니티항공)
      if (bs.every(b => /^\d+개월$/.test(norm(textOf(b))))) {
        // 내 정보에 '복무 개월 버튼'을 정해 두었으면 그 버튼을 누름 (예: 실제 복무가 며칠 길어도 24 개월)
        if (profile.militaryMonths) continue; // 정해 둔 개월 버튼은 날짜를 달력으로 고른 뒤에 누름
        const a = dateParts(profile.militaryStart || ''), e = dateParts(profile.militaryEnd || '');
        if (/^\d{4}$/.test(a[0]) && /^\d{4}$/.test(e[0]) && a[1] && e[1]) {
          // 사이트는 이 버튼을 누르면 전역일 기준으로 입대일을 다시 계산함 → 정확히 N개월일 때만 누름
          const ds = new Date(+a[0], +a[1] - 1, +(a[2] || 1)), de = new Date(+e[0], +e[1] - 1, +(e[2] || 1));
          const exact = n => { const t = new Date(ds); t.setMonth(t.getMonth() + n); t.setDate(t.getDate() - 1); return t.getTime() === de.getTime(); };
          const b = bs.find(b => exact(parseInt(norm(textOf(b)), 10)));
          if (b && !isOn(b) && press(b)) { mark(b, true); n++; }
        }
        continue;
      }
      if (!f || !profile[f[0].key]) continue;
      for (const w of variants(profile[f[0].key])) {
        const b = bs.find(b => norm(textOf(b)) === w); // 정확히 같은 글자만 클릭
        if (!b) continue;
        if (!selected(b)) {
          const attempt = { fp: gfp, target: b, word: w, group: bs, accepted: press(b), counted: false };
          buttonAttempts.set(p, attempt);
          checks.push(attempt);
        }
        break;
      }
    }
    return n;
  }

  // 기존 뒤처리 대기 이후, 목표 하나만 선택된 경우에만 새로 채운 수에 더한다.
  function verifyButtons(checks, result) {
    for (const a of checks) {
      const ok = a.accepted && a.target.isConnected !== false && a.group.includes(a.target) && norm(textOf(a.target)) === a.word &&
        a.group.every(b => selected(b) === (b === a.target));
      mark(a.target, ok);
      if (ok && !a.counted) result.filled++;
      if (!ok) {
        result.check++;
        if (a.counted) result.revertedButtons = (result.revertedButtons || 0) + 1;
      }
      a.counted = ok;
      a.verified = true;
    }
  }

  // 글자를 넣어 뜨는 목록에서 같은 값('Seoul' → 'Seoul, South Korea')을 고르는 칸 (Ashby Location)
  async function comboPick(el, v) {
    const want = norm(v); if (!want) return false;
    const setv = x => { nativeSet(el, x); emit(el, new Event('input', { bubbles: true })); };
    el.focus(); press(el); setv(''); await sleep(150); setv(String(v));
    let o = null;
    for (let t = 0; t < 20 && !o; t++) {
      await sleep(150);
      const c = document.getElementById(el.getAttribute('aria-controls'));
      const opts = c ? [...c.querySelectorAll('[role="option"]')] : [];
      o = opts.find(x => norm(textOf(x)) === want) || opts.find(x => norm(textOf(x)).startsWith(want + ','));
    }
    if (o) { press(o); await sleep(250); }
    else emit(el, new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    return !!o && norm(el.value).startsWith(want);
  }

  // ---------- 버튼으로 여는 목록 (예: <button><p>국적을 선택해주세요.</p><svg/></button>) ----------
  function dropdownTargets() {
    const btns = [...document.querySelectorAll('button[type="button"]')].filter(b => visible(b) && !b.disabled && !b.dataset.scope && b.querySelector('svg') && !b.closest('label'));
    // 버튼이 아닌 상자형 목록: 안내 글자 span + 화살표 svg가 한 상자에 있음
    const spans = [...document.querySelectorAll('span,p,div')].filter(e => e.children.length === 0 && visible(e) && /선택해\s*주세요|선택하세요/.test(textOf(e)) && !e.closest('button,select,label'))
      .map(e => { let box = e.parentElement; for (let k = 0; k < 3 && box && !box.querySelector('svg'); k++) box = box.parentElement; return box && box.querySelector('svg') && !box.querySelector('input,select,textarea') ? box : null; })
      .filter(Boolean);
    const pool = SCALAR_FIELDS.filter(f => !['date', 'month', 'period', 'phone', 'email'].includes(f.type));
    const bestField = d => pool.map(f => [f, scoreField(f, d)]).filter(y => y[1] > 0).sort((p, q) => q[1] - p[1])[0];
    const blocks = schoolBlocks(), EDU = LISTS.find(l => l.key === 'education').fields.filter(f => !f.hidden && f.type !== 'month');
    const baseList = [...btns, ...new Set(spans)].map(b => ({ b, ph: textOf(b) }))
      .filter(x => /선택해\s*주세요|선택하세요|^선택$/.test(x.ph))
      .map(x => {
        const fp = fpDropdown(x.b); x.b.__pubfillFingerprint = fp;
        if (isUserSkip(fp, state.curMappings)) return { btn: x.b, ph: x.ph, field: null, userSkip: true };
        const mapped = mappingFor(fp, state.curMappings);
        if (mapped && !mapped.list) return { btn: x.b, ph: x.ph, field: mapped.field };
        // 학교 묶음 안의 목록(학교 소재지·계열·학과계열): 그 학교의 내 학력 줄에서 값을 꺼냄
        if (blocks.some(k => k.kind && k.box.contains(x.b))) {
          const f = (mapped && mapped.list === 'education' && mapped.field) || (EDU.map(f => [f, scoreField(f, norm(x.ph))]).filter(y => y[1] > 0).sort((p, q) => q[1] - p[1])[0] || [])[0];
          if (f) return { btn: x.b, ph: x.ph, field: f, list: 'education' };
        }
        // '선택해주세요.'만 있는 상자는 바로 앞 글자(나인하이어: 지원분야·지원경로)로 판단
        const best = bestField(norm(x.ph)) || bestField(norm(x.ph + ' ' + groupTitle(x.b, 30))) || bestField(norm(precedingText(x.b) || ''));
        return { btn: x.b, ph: x.ph, field: best ? best[0] : null };
      });
    // eXbuilder6 cl-combobox: 포커스 전 input 없이 div.cl-combobox로 표시되며 클릭 시 목록이 열림
    const clCombos = [...document.querySelectorAll('.cl-combobox')].filter(c => visible(c) && !c.classList.contains('cl-disabled') && !c.closest('[data-scope]'))
      .map(c => {
        const cur = textOf(c).replace(/[▼▲▾▴]/g, '').trim();
        const inEl = c.querySelector('input');
        const curVal = (inEl && inEl.value ? inEl.value : cur).trim();
        if (curVal && !/^[-–—\s]*선택[-–—\s]*$/.test(curVal)) return null; // 이미 선택됨
        const lbl = [c.title, c.getAttribute('aria-label'), visualLabel(c), groupTitle(c, 30)].filter(Boolean).join(' ');
        const fp = fpDropdown(c); c.__pubfillFingerprint = fp;
        if (isUserSkip(fp, state.curMappings)) return { btn: c, ph: cur, field: null, userSkip: true, isClCombo: true, box: c };
        const mapped = mappingFor(fp, state.curMappings);
        const field = (mapped && !mapped.list) ? mapped.field : ((bestField(norm(lbl)) || [])[0] || null);
        // 못 알아본 목록도 대상으로 남김(채우기는 field 없는 대상을 건너뜀). 칸 목록 복사·칸 알려 주기에 나오게 해서 사용자가 연결할 수 있게
        return { btn: c.querySelector('.cl-combobox-button') || c, ph: cur, field: field || null, isClCombo: true, box: c };
      }).filter(Boolean);
    return [...baseList, ...clCombos];
  }
  async function fillDropdowns(profile, opts, targets) {
    let n = 0, check = 0; const missing = [];
    const shortText = e => { const t = textOf(e); return t && t.length <= 30; };
    // iframe 안의 버튼이 같은 출처 부모·최상위 창(top.document)에 목록을 띄우는 화면(eXria 등)까지 함께 탐색
    const ancDocs = (() => {
      const out = [document];
      try { let w = window; while (w.parent && w.parent !== w) { w = w.parent; if (w.document) out.push(w.document); } } catch {}
      return out;
    })();
    const rectInDoc = (el, targetDoc) => {
      let r = el.getBoundingClientRect();
      let top = r.top, bottom = r.bottom, left = r.left, right = r.right;
      try {
        let w = el.ownerDocument.defaultView;
        while (w && w.document !== targetDoc && w.frameElement) {
          const fr = w.frameElement.getBoundingClientRect();
          top += fr.top; bottom += fr.top; left += fr.left; right += fr.left;
          w = w.parent;
        }
      } catch {}
      return { top, bottom, left, right };
    };
    for (const t of targets) {
      if (!t.field) continue;
      const v = t.list ? listValue(t.list, schoolItem(t.btn, profile), t.field) : profile[t.field.key];
      if (!v) { missing.push(t.field.label); continue; }
      const ws = variants(v);
      const rectMap = new Map(ancDocs.map(doc => [doc, doc === document ? t.btn.getBoundingClientRect() : rectInDoc(t.btn, doc)]));
      // 목록은 트리거 아래뿐 아니라 위·멀리(portal)·상위 프레임에도 열릴 수 있음
      const near = e => {
        const rect = rectMap.get(e.ownerDocument) || t.btn.getBoundingClientRect();
        const r = e.getBoundingClientRect();
        return r.bottom >= rect.top - 600 && r.top <= rect.bottom + 600 && r.right >= rect.left - 400 && r.left <= rect.right + 400;
      };
      const ctrlBox = () => { const id = t.btn.getAttribute('aria-controls'); const c = id ? document.getElementById(id) : null; return c && visible(c) ? c : null; };
      const inCtrl = e => { const c = ctrlBox(); return !!(c && c.contains(e)); };
      const xriaBase = t.xriaText ? (t.xriaText.id || '').replace(/_text$/, '') : '';
      const xriaOptions = () => xriaBase ? ancDocs.flatMap(doc => [...doc.querySelectorAll(`[id^="${CSS.escape(xriaBase)}_option_"]`)]).filter(e => visible(e) && shortText(e)) : [];
      const allOptions = () => ancDocs.flatMap(doc => [...doc.querySelectorAll('[role="option"],li,button,a,div,span,p')])
        .filter(e => e !== t.btn && !t.btn.contains(e) && visible(e) && shortText(e) && !e.closest('header,nav,[role=banner]'));
      const ctrlOptions = () => { const c = ctrlBox(); return c ? [...c.querySelectorAll('[role="option"],li,button,a')].filter(e => visible(e) && shortText(e) && e !== t.btn) : []; };
      const allInputs = () => ancDocs.flatMap(doc => [...doc.querySelectorAll('input[type="text"],input[type="search"],input:not([type])')])
        .filter(e => e !== t.btn && !t.btn.contains(e) && visible(e) && !e.disabled && !e.readOnly);
      // 국적처럼 목록 안에 검색칸이 있는 경우: 내 정보 값으로 걸러야 항목이 나타남
      const looksSearch = e => /검색|search|country|nationality|국적|국가|combobox|searchbox|keyword/i.test([e.name, e.id, e.placeholder, e.getAttribute('aria-label'), e.getAttribute('role')].join(' '));
      // 검색 뒤 한 줄만 남으면 목록 바깥 상자도 같은 글자가 됨 → 같은 글자끼리는 가장 안쪽 요소만 남김
      // (바깥 상자에 보낸 누름은 안쪽 항목으로 내려가지 않음)
      const innermost = list => list.filter(e => !list.some(x => x !== e && e.contains(x) && norm(textOf(x)) === norm(textOf(e))));
      const findOption = (candidates, strict) => {
        for (const w of ws) {
          const exact = innermost(candidates.filter(e => norm(textOf(e)) === w));
          if (exact.length) return exact[0];
        }
        if (strict) return null; // 이미 열렸는지 볼 때는 정확히 같은 글자만
        for (const w of ws) {
          const prefix = innermost(candidates.filter(e => { const x = norm(textOf(e)); return x.startsWith(w) && NEG.test(x) === NEG.test(w); }));
          if (prefix.length === 1) return prefix[0];
        }
        // 국기·영문명 등이 같은 줄에 붙어 정확히 같지 않은 경우(이미 열렸는지 볼 때는 쓰지 않음: 옆 이름표 '남여'가 '남'을 포함해 열린 것으로 오인)
        if (strict) return null;
        for (const w of ws) {
          const contains = innermost(candidates.filter(e => norm(textOf(e)).includes(w)));
          if (contains.length) return contains.sort((a, b) => norm(textOf(a)).length - norm(textOf(b)).length)[0];
        }
        return null;
      };
      // 검색칸에 넣을 때 blur를 보내면 목록이 닫히는 화면이 있어, 입력 이벤트만 보냄
      const typeSearch = (box, text) => {
        if (box.focus) box.focus();
        nativeSet(box, String(text));
        emit(box, new Event('input', { bubbles: true }));
        emit(box, new Event('change', { bubbles: true }));
        const last = String(text).slice(-1);
        emit(box, new KeyboardEvent('keydown', { key: last, bubbles: true }));
        emit(box, new KeyboardEvent('keyup', { key: last, bubbles: true }));
      };
      const beforeAll = new Set(allOptions());
      const beforeInputs = new Set(allInputs());
      const beforeNear = [...beforeAll].filter(near);
      const alreadyOpenOption = findOption(beforeNear, true);
      const alreadyOpen = t.btn.getAttribute('aria-expanded') === 'true' || !!ctrlBox() || !!alreadyOpenOption;
      if (!alreadyOpen) fireAt0(t.btn);
      let typed = false, innerClicked = false, o = null;
      // 목록이 늦게 뜨거나 검색 결과가 늦게 그려지는 화면을 위해 잠깐 기다리며 다시 찾음
      for (let i = 0; i < 14 && !o; i++) {
        await sleep(i ? 150 : 350);
        if (!alreadyOpen && !innerClicked && i === 1 && !allOptions().some(e => !beforeAll.has(e)) && !ctrlBox()) {
          const inner = t.btn.querySelector('p,svg');
          if (inner) { fireAt0(inner); innerClicked = true; }
        }
        if (!typed) {
          const freshInputs = allInputs().filter(e => !beforeInputs.has(e) && (near(e) || inCtrl(e)));
          const box = freshInputs.find(looksSearch) || freshInputs.find(e => norm(e.value) === '')
            || (alreadyOpen ? allInputs().find(e => near(e) && looksSearch(e)) : null)
            || allInputs().find(e => inCtrl(e));
          if (box && norm(box.value) !== norm(v)) { typeSearch(box, v); typed = true; await sleep(350); }
        }
        const fresh = allOptions().filter(e => !beforeAll.has(e));
        const pools = [xriaOptions(), ctrlOptions(), fresh.filter(near), fresh, alreadyOpen ? beforeNear : []];
        for (const pool of pools) { o = findOption(pool); if (o) break; }
      }
      // 같은 글자가 겹겹이(li > button, eXria div > table > td) 있으면 실제로 누르는 안쪽 요소를 고름
      if (o) { const inner = o.querySelector && (o.querySelector('button,[role="option"],a') || (t.xriaText && o.querySelector('td'))); const tgt = (inner && norm(textOf(inner)) === norm(textOf(o))) ? inner : (o.closest('button,[role="option"],a') || o.closest('li') || o); fireAt0(tgt); await sleep(300); }
      const ok = !!o && (t.xriaText ? !!t.xriaText.value && !/^선택$/.test(t.xriaText.value.trim()) : t.isClCombo ? (() => { const bx = t.box || t.btn; const ie = bx.querySelector && bx.querySelector('input'); const cv = (ie && ie.value ? ie.value : textOf(bx).replace(/[▼▲▾▴]/g, '')).trim(); return !!cv && !/^[-–—\s]*선택[-–—\s]*$/.test(cv); })() : !/선택해\s*주세요|선택하세요/.test(textOf(t.btn)));
      if (t.xriaText) mark(t.xriaText, ok);
      if (t.isClCombo && t.box) mark(t.box, ok);
      // 못 고르면 연 목록을 닫음
      if (!o) {
        document.activeElement && emit(document.activeElement, new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        if (t.btn.getAttribute('aria-expanded') === 'true') press(t.btn);
        await sleep(150);
      }
      mark(t.btn, ok); if (ok) n++; else check++;
    }
    return { n, check, missing };
  }

  async function chooseInputOption(trigger, preferredValues, fallbackValues = [], menuHint = () => false) {
    const preferred = new Set(preferredValues.map(norm));
    const fallback = new Set(fallbackValues.map(norm));
    const cacheKey = preferred.values().next().value || '';
    if (choiceMemo.get(trigger) === cacheKey) return { ok: true, fallback: false };
    const short = e => { const t = textOf(e); return t && t.length <= 40; };
    const options = () => [...document.querySelectorAll('[role="option"],li,button,a,div,span,p')]
      .filter(e => visible(e) && short(e) && !e.closest('header,nav,[role=banner]'));
    const b = trigger.getBoundingClientRect();
    const near = e => {
      const r = e.getBoundingClientRect();
      return r.top >= b.top - 12 && r.top <= b.bottom + 500 && r.left >= b.left - 100 && r.left <= b.right + 250;
    };
    const textOfOption = e => norm(textOf(e));
    const isWanted = e => preferred.has(textOfOption(e));
    const isFallback = e => fallback.has(textOfOption(e));
    const before = new Set(options());
    // 이미 열린 목록으로 볼 수 있는 것은 목록 모양 상자 안의 항목뿐(화면의 단계 번호 '3' 같은 글자를 누르지 않게)
    const inMenu = e => !!e.closest('[role="listbox"],[role="menu"],ul,ol,[class*="option" i],[class*="menu" i],[class*="dropdown" i],[class*="list" i],[class*="select" i]');
    const menuAlreadyOpen = options().some(e => near(e) && inMenu(e) && (isWanted(e) || isFallback(e) || menuHint(textOfOption(e))));
    if (trigger.getAttribute('aria-expanded') !== 'true' && !menuAlreadyOpen) {
      fireAt0(trigger);
      await sleep(350);
    }
    const all = options().filter(e => e !== trigger && !trigger.contains(e));
    const fresh = all.filter(e => !before.has(e));
    // 누른 뒤 새로 나타난 항목이 없으면, 원래 열려 있던 목록 안 항목만 봄(누르기 전부터 화면에 있던 일반 글자는 고르지 않음)
    const pool = fresh.length ? fresh : menuAlreadyOpen ? all.filter(e => near(e) && inMenu(e)) : [];
    const exact = pool.find(isWanted);
    const alt = exact ? null : pool.find(isFallback);
    const chosen = exact || alt;
    if (!chosen) return { ok: false, fallback: false };
    const target = chosen.matches('[role="option"],li,button,a') ? chosen : (chosen.closest('[role="option"],li,button,a') || chosen);
    press(target);
    await sleep(250);
    choiceMemo.set(trigger, cacheKey);
    return { ok: true, fallback: !!alt };
  }

  // Applyin 등의 이메일 도메인 자동완성 입력: 도메인 글자칸 옆에서 같은 이메일 행의 선택 목록을 고름
  function emailDomainDropdownTargets() {
    const domains = [...document.querySelectorAll('input[type="text"]')].filter(e =>
      visible(e) && !e.disabled && /email_(?:confirmation_)?domain\b/i.test((e.name || '') + ' ' + (e.id || '')));
    const inputs = [...document.querySelectorAll('input[type="text"]')];
    const used = new Set(), out = [];
    for (const domain of domains) {
      for (let box = domain.parentElement, depth = 0; box && depth < 6; box = box.parentElement, depth++) {
        const choices = [...box.querySelectorAll('input[type="text"]')].filter(e => {
          if (e === domain || used.has(e) || !visible(e) || e.disabled) return false;
          const d = norm(describe(e));
          return /선택하세요/.test(d) && /이메일/.test(d);
        });
        if (choices.length) {
          choices.sort((a, b) => Math.abs(inputs.indexOf(a) - inputs.indexOf(domain)) - Math.abs(inputs.indexOf(b) - inputs.indexOf(domain)));
          used.add(choices[0]);
          out.push({ domain, trigger: choices[0] });
          break;
        }
      }
    }
    return out;
  }
  async function fillEmailDomainDropdowns(profile) {
    const domain = String(profile.email || '').split('@').slice(1).join('@').trim();
    if (!domain) return { n: 0, check: 0 };
    let n = 0, check = 0;
    for (const { domain: input, trigger } of emailDomainDropdownTargets()) {
      const choice = await chooseInputOption(trigger, [domain], ['직접입력'], text => text === '직접입력' || /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/.test(text));
      if (choice.fallback || (choice.ok && norm(input.value) !== norm(domain))) {
        if (!input.readOnly && norm(input.value) !== norm(domain)) setText(input, domain);
      }
      const ok = choice.ok && norm(input.value) === norm(domain);
      mark(trigger, ok);
      mark(input, norm(input.value) === norm(domain));
      if (ok) n++; else check++;
    }
    return { n, check };
  }
  function emergencyPhonePrefixTargets() {
    const items = analyze(state.curMappings).filter(x => x.m && x.m.field.key === 'emergencyPhone' && x.el.tagName === 'INPUT' && x.el.type === 'text');
    const numberItems = items.filter(x => /emergency_?number\b/i.test((x.el.name || '') + ' ' + (x.el.id || '')));
    const out = [];
    for (const number of numberItems) {
      for (let box = number.el.closest('td,dd,li') || number.el.parentElement, depth = 0; box && depth < 5; box = box.parentElement, depth++) {
        const prefixes = items.filter(x => x !== number && box.contains(x.el) && /비상연락처/.test(norm(x.desc)));
        if (prefixes.length) {
          prefixes.sort((a, b) => [...box.querySelectorAll('input')].indexOf(a.el) - [...box.querySelectorAll('input')].indexOf(b.el));
          out.push(prefixes[0].el);
          break;
        }
      }
    }
    return out;
  }
  async function fillEmergencyPhoneDropdowns(profile) {
    const prefix = phoneParts(profile.emergencyPhone || '')[0];
    if (!prefix) return { n: 0, check: 0 };
    let n = 0, check = 0;
    for (const trigger of emergencyPhonePrefixTargets()) {
      const choice = await chooseInputOption(trigger, [prefix], [], text => /^0\d{1,2}$/.test(text));
      const ok = choice.ok || norm(trigger.value) === norm(prefix);
      mark(trigger, ok);
      if (ok) n++; else check++;
    }
    return { n, check };
  }
  async function fillBirthDateDropdowns(profile) {
    const parts = dateParts(profile.birth || '');
    if (!parts[1] || !parts[2]) return { n: 0, check: 0 };
    let n = 0, check = 0;
    const items = analyze(state.curMappings).filter(x => x.m && x.m.field.key === 'birth' && x.el.tagName === 'INPUT' && x.el.type === 'text');
    for (const x of items) {
      const part = birthInputPart(x.el, x.desc);
      if (!part) continue;
      const raw = part === 'month' ? parts[1] : parts[2];
      const number = String(parseInt(raw, 10));
      const unit = part === 'month' ? '월' : '일';
      const values = [String(raw).padStart(2, '0'), number, number + unit, String(raw).padStart(2, '0') + unit];
      const range = part === 'month' ? /^(?:0?[1-9]|1[0-2])(?:월)?$/ : /^(?:0?[1-9]|[12]\d|3[01])(?:일)?$/;
      const choice = await chooseInputOption(x.el, values, [], text => range.test(text));
      const ok = choice.ok || values.some(v => norm(v) === norm(x.el.value));
      mark(x.el, ok);
      if (ok) n++; else check++;
    }
    return { n, check };
  }

  // ---------- 칸 모양 정의 ----------
  const BUTTONS_WIDGET = { kind: 'buttons', find: () => buttonGroups(), anchor: () => null, statusEl: ([, bs]) => bs.find(b => b.dataset.pubfill) || bs[0],
    scanRow: ([p, bs]) => ({ 칸설명: groupTitle(p).slice(0, 60), 구역: null, 인식: '버튼묶음', 종류: 'buttons:' + bs.map(b => textOf(b)).join('/'), name: '' }),
    teachTarget: ([p, bs]) => { const fp = fpButtons(p, bs); return { el: p, fp, now: state.curMappings[fp] || '' }; },
    when: 'main', fill: ctx => ({ n: fillButtonGroups(ctx.profile, ctx.opts, ctx.buttonChecks) }) };
  // eXria 목록(글자 칸 + 여는 버튼)까지 더한 채울 대상. 이미 같은 값이면 건너뜀
  function dropdownsToFill(profile) {
    const dd = dropdownTargets();
    // _text / _btn 짝을 쓰는 eXria가 없으면 전체 칸 분석을 생략한다.
    if (!document.querySelector('[id$="_text"]')) return dd;
    // eXria 목록: 이미 같은 값이면 건너뜀
    for (const x of analyze(state.curMappings)) {
      const b = x.m && !x.m.list && xriaComboBtn(x.el); if (!b) continue;
      const want = profile[x.m.field.key]; if (!want) continue;
      if (x.el.value && variants(want).includes(norm(x.el.value))) { mark(x.el, true); continue; }
      dd.push({ btn: b, ph: '', field: x.m.field, xriaText: x.el });
    }
    return dd;
  }
  const DROPDOWN_WIDGET = { kind: 'dropdown', find: () => dropdownTargets(), anchor: t => t.btn, statusEl: t => t.btn.dataset.pubfill ? t.btn : (t.box || t.btn),
    scanRow: t => ({ 구조: (!t.field || t.btn.dataset.pubfill === 'check') ? fieldShape(t.box || t.btn) : '', 칸설명: t.ph.slice(0, 60) + ' | ' + groupTitle(t.btn, 30), 구역: null, 인식: t.userSkip ? '(제외)' : (t.field ? t.field.key : '-'), 종류: t.isClCombo ? 'dropdown:cl-combobox' : 'dropdown', name: t.isClCombo ? ((t.box && t.box.id) || '') : '' }),
    // cl-combobox는 지문이 바깥 상자(box)에 붙음(fpDropdown(c)). 안쪽 버튼에서 읽으면 지문이 없어 알려 줄 수 없었음
    teachTarget: t => ({ el: t.box || t.btn, fp: (t.box && t.box.__pubfillFingerprint) || t.btn.__pubfillFingerprint, now: t.userSkip ? '__skip__' : (t.field ? t.field.key : '') }),
    when: 'last', fill: ctx => fillDropdowns(ctx.profile, ctx.opts, dropdownsToFill(ctx.profile)) };

  PF.add('choices', {
    BUTTONS_WIDGET, DROPDOWN_WIDGET,
    BTN_SEL, isOn, buttonGroups, fillButtonGroups, verifyButtons, comboPick, dropdownTargets, fillDropdowns, chooseInputOption, emailDomainDropdownTargets,
    fillEmailDomainDropdowns, emergencyPhonePrefixTargets, fillEmergencyPhoneDropdowns, fillBirthDateDropdowns
  });
})(window.PubFillEngine);
