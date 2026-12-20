// 그리팅(Ark UI) 목록·달력·검색, 구글 설문(role=radio·listbox)
(PF => {
  if (PF.has('ark-aria')) return;
  const {
    textOf, norm, visible, fingerprintIndex, LISTS, mappingFor, nameHint, SCALAR_FIELDS, scoreField, press, sleep, variants, NEG, emit, dateParts,
    nativeSet, groupTitle, sidoOf, SKIP, listValue, isUserSkip, mark, fireAt0, eduItemByAttr, rowItem, siteHas, fieldShape, state, pathOf
  } = PF;

  const ARK_SEL = 'button[role="combobox"][data-scope="select"], button[data-scope="date-picker"][data-part="trigger"]';
  function arkLabel(btn) {
    const ids = (btn.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean);
    let t = ids.map(i => textOf(document.getElementById(i))).join(' ');
    // 바깥쪽 묶음으로 올라가며 이름표 찾기 (병역사항처럼 이름표가 한 겹 바깥에 있는 경우)
    for (let root = btn.closest('[data-scope="field"][data-part="root"]'); !t && root; root = root.parentElement && root.parentElement.closest('[data-scope="field"][data-part="root"]')) {
      const l = root.querySelector(':scope > label'); t = textOf(l);
    }
    // 재학기간처럼 이름표 하나에 달력 두 개면 버튼 안 글자(입학일·졸업일)를 덧붙임
    if (btn.hasAttribute('data-placeholder-shown') || btn.dataset.placeholder === 'true') { const ph = textOf(btn); if (ph && !/^(선택|날짜선택)$/.test(norm(ph))) t = (t + ' ' + ph).trim(); }
    return t;
  }
  function arkTargets(fieldMappings = {}) {
    const buttons = [...document.querySelectorAll(ARK_SEL)].filter(b => visible(b) && !b.closest('header,nav,[role=banner]'));
    const labels = new Map(buttons.map(btn => [btn, arkLabel(btn)]));
    const fps = fingerprintIndex(buttons, btn => labels.get(btn) || '', () => '');
    return buttons.map(btn => {
      const isDate = btn.dataset.scope === 'date-picker';
      const label = labels.get(btn) || '', d = norm(label), nm = ((btn.name || '').toLowerCase().split('.').slice(0, 2).pop()) || '';
      const defaultList = /education|school|universit|academic/.test(nm) ? LISTS.find(l => l.key === 'education')
        : /language/.test(nm) ? LISTS.find(l => l.key === 'languages')
        : /certificat|licen[cs]e/.test(nm) ? LISTS.find(l => l.key === 'certificates')
        : /project|extracurricular|activit/.test(nm) ? null
        : /work|career|experience|employment(?!status)/.test(nm) && !/militar|preferential/.test(nm) ? LISTS.find(l => l.key === 'career') : null;
      const fp = fps.get(btn);
      btn.__pubfillFingerprint = fp;
      const mapped = mappingFor(fp, fieldMappings);
      if (mapped) {
        const list = mapped.list ? LISTS.find(l => l.key === mapped.list) : null;
        return { btn, isDate, label, list, field: mapped.field, alts: [mapped.field] };
      }
      const hint = nameHint(btn);
      if (hint) return { btn, isDate, label, list: hint.list ? LISTS.find(l => l.key === hint.list) : null, field: hint.field, alts: [hint.field] };
      if (!defaultList && /project|extracurricular|activit|additionalquestion|customattribute/.test(nm)) return { btn, isDate, label, list: null, field: null };
      const pool = (defaultList ? defaultList.fields : SCALAR_FIELDS).filter(f => isDate ? (f.type === 'date' || f.type === 'month') : (f.type === 'select' || !f.type || f.type === 'text'));
      const ranked = pool.map(f => [f, scoreField(f, d)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
      // 점수가 같은 후보는 모두 시도 (예: 병역구분 = 군필/미필인 사이트와 현역병/사회복무요원인 사이트)
      const alts = ranked.filter(x => x[1] === (ranked[0] || [])[1]).map(x => x[0]);
      return { btn, isDate, label, list: defaultList, field: alts[0] || null, alts };
    });
  }
  const arkEmpty = btn => btn.hasAttribute('data-placeholder-shown');
  async function arkSelect(btn, v) {
    press(btn); await sleep(250);
    const c = document.getElementById(btn.getAttribute('aria-controls'));
    const opts = c ? [...c.querySelectorAll('[role="option"]')] : [];
    const ws = variants(v);
    let o = null;
    for (const w of ws) { o = opts.find(x => norm(textOf(x)) === w); if (o) break; }
    if (!o) for (const w of ws) { o = opts.find(x => { const t = norm(textOf(x)); return t.startsWith(w) && NEG.test(t) === NEG.test(w); }); if (o) break; }
    if (o) { press(o); await sleep(150); }
    if (btn.getAttribute('aria-expanded') === 'true') { document.activeElement && emit(document.activeElement, new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(100); }
    return !!o && !arkEmpty(btn);
  }
  async function arkDate(btn, v) {
    const [y, m0, d0] = dateParts(v); if (!/^\d{4}$/.test(y) || !m0) return false;
    const m = String(m0).padStart(2, '0'), d = String(d0 || '01').padStart(2, '0');
    press(btn); await sleep(250);
    const base = btn.id.replace(/:trigger$/, '');
    const inp = [...document.querySelectorAll('input[data-scope="date-picker"]')].find(i => i.id.startsWith(base + ':input'));
    if (!inp) return false;
    const ph = inp.placeholder || '1990.01.01';
    const sep = (ph.match(/\d{4}([.\-/])/) || [, '.'])[1];
    const n = (ph.match(/[.\-/]/g) || []).length + 1;
    inp.focus();
    nativeSet(inp, [y, m, d].slice(0, Math.max(2, n)).join(sep));
    emit(inp, new Event('input', { bubbles: true }));
    emit(inp, new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }));
    await sleep(200);
    emit(inp, new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
    inp.blur(); await sleep(150);
    return !arkEmpty(btn);
  }

  // 검색해서 고르는 칸(그리팅 학교명 등): 글자를 넣고 결과 목록에서 같은 이름을 눌러야 저장됨
  async function arkCombo(inp, v, hint) {
    const want = norm(v); if (!want) return false;
    const setv = x => { nativeSet(inp, x); emit(inp, new Event('input', { bubbles: true })); };
    // 같은 글자를 다시 넣으면 검색이 안 열리므로 한 번 비운 뒤 넣음
    inp.focus(); press(inp); setv(''); await sleep(150); setv(String(v));
    let o = null, multi = false;
    for (let t = 0; t < 20 && !o; t++) {
      await sleep(150);
      const c = document.getElementById(inp.getAttribute('aria-controls'));
      const opts = c ? [...c.querySelectorAll('[role="option"]')] : [];
      const head = x => norm((x.firstChild && x.firstChild.nodeType === 3 ? x.firstChild.textContent : '') || (x.firstElementChild ? textOf(x.firstElementChild) : textOf(x)));
      const exact = opts.filter(x => head(x) === want || norm(textOf(x)) === want);
      // 같은 이름이 여러 지역에 있으면 학교소재지로 고르고, 못 고르면 사용자에게 맡김
      if (exact.length > 1) { o = hint ? exact.find(x => norm(textOf(x)).includes(norm(hint))) || null : null; if (!o) { multi = true; break; } }
      else o = exact[0] || (opts.length === 1 && norm(textOf(opts[0])).startsWith(want) ? opts[0] : null);
      if (!o && opts.length && t > 6) break;
    }
    if (o) { press(o); await sleep(200); inp.dataset.pubfillCombo = 'ok'; }
    else emit(inp, new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    return !!o;
  }
  const ariaTitle = g => {
    const li = g.closest('[role="listitem"]'); const h = li && li.querySelector('[role="heading"]');
    if (h) return textOf(h);
    const lb = g.getAttribute('aria-labelledby'); return lb ? lb.split(/\s+/).map(id => textOf(document.getElementById(id))).join(' ') : (g.getAttribute('aria-label') || groupTitle(g));
  };
  window.__pubSido = (a, z) => sidoOf(a, z);
  function ariaFieldFor(title) {
    const d = norm(title);
    if (/거주지|거주지역|사는지역|현거주|주거지/.test(d)) return { key: 'address1', label: '주소(지역 변환)' };
    if (/내외국인|내국인.*외국인/.test(d)) return { key: 'nationality', label: '내외국인구분' };
    const f = SCALAR_FIELDS.filter(f => f.type === 'select').map(f => [f, scoreField(f, d)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1])[0];
    return f ? f[0] : null;
  }
  const excludedQuestion = title => {
    const d = norm(title);
    return !d || SKIP.some(s => d.includes(norm(s)));
  };
  function ariaValueFor(title, profile) {
    if (/내외국인|내국인.*외국인/.test(norm(title))) {
      const nat = norm(profile.nationality || '');
      if (nat) return /대한|한국|korea/.test(nat) ? '내국인' : '외국인';
      return /[가-힣]/.test(profile.address1 || '') ? '내국인' : '';
    }
    const f = ariaFieldFor(title);
    if (!f) return '';
    if (f.key === 'address1' && f.label === '주소(지역 변환)') return sidoOf(profile.address1, profile.zip);
    return profile[f.key] || '';
  }
  function pickAria(opts, v, label) {
    const ws = variants(v);
    // data-value에 숫자/코드('1','2')가 들어 있는 프레임워크(eXbuilder6 등)도 보이는 글자(textOf)·aria-label로 함께 비교
    const labs = x => [...new Set([label(x), textOf(x), x.getAttribute('aria-label')].map(norm).filter(Boolean))];
    for (const w of ws) { const o = opts.find(x => labs(x).includes(w)); if (o) return o; }
    // 남 → 남자·남성처럼 앞글자가 같은 선택지 (부정어 구분)
    for (const w of ws) { const o = opts.filter(x => labs(x).some(t => t.startsWith(w) && NEG.test(t) === NEG.test(w))); if (o.length === 1) return o[0]; }
    return null;
  }
  function ariaTargets() {
    const radios = [...document.querySelectorAll('[role="radiogroup"]')].filter(g => g.querySelector('[role="radio"]') && !g.querySelector('input[type="radio"]') && g.dataset.scope !== 'toggle-group' && visible(g));
    const boxes = [...document.querySelectorAll('[role="listbox"]')].filter(g => !g.dataset.scope && g.closest('[role="listitem"]') && visible(g));
    for (const group of [radios, boxes]) {
      const fps = fingerprintIndex(group, ariaTitle, () => '');
      group.forEach(g => { g.__pubfillFingerprint = fps.get(g); });
    }
    return { radios, boxes };
  }
  async function fillAria(profile, opts, t, fieldMappings = {}) {
    let n = 0, check = 0;
    const lab = x => x.getAttribute('data-value') || x.getAttribute('aria-label') || textOf(x);
    const ordinals = new Map();
    const valueFor = g => {
      const mapped = mappingFor(g.__pubfillFingerprint, fieldMappings);
      if (!mapped) return { value: ariaValueFor(ariaTitle(g), profile), mapped: false };
      if (!mapped.list) {
        const value = mapped.field.key === 'address1' && g.getAttribute('role') === 'listbox'
          ? sidoOf(profile.address1, profile.zip)
          : (profile[mapped.field.key] || '');
        return { value, mapped: true };
      }
      const key = mapped.list + '.' + mapped.field.key;
      const idx = ordinals.get(key) || 0;
      ordinals.set(key, idx + 1);
      return { value: listValue(mapped.list, (profile[mapped.list] || [])[idx], mapped.field) || '', mapped: true };
    };
    for (const g of t.radios) {
      if (isUserSkip(g.__pubfillFingerprint, fieldMappings)) continue; // 칸 알려 주기에서 '건너뛰기'로 정한 질문
      const title = ariaTitle(g);
      if (excludedQuestion(title)) continue;
      const resolved = valueFor(g), v = resolved.value; if (!v) { mark(g, false); check++; continue; }
      const rs = [...g.querySelectorAll('[role="radio"]')];
      if (!opts.overwrite && rs.some(r => r.getAttribute('aria-checked') === 'true')) continue;
      const o = pickAria(rs, v, lab);
      if (o) { fireAt0(o); await sleep(80); mark(o, true); n++; } else { mark(g, false); check++; }
    }
    for (const g of t.boxes) {
      if (isUserSkip(g.__pubfillFingerprint, fieldMappings)) continue;
      const title = ariaTitle(g);
      if (excludedQuestion(title)) continue;
      const resolved = valueFor(g), v = resolved.value;
      if (!v) { mark(g, false); check++; continue; }
      const cur = g.querySelector('[role="option"][aria-selected="true"]');
      if (!opts.overwrite && cur && cur.getAttribute('data-value')) continue;
      const o = pickAria([...g.querySelectorAll('[role="option"]')].filter(x => x.getAttribute('data-value')), v, lab);
      const isSel = () => !!o && !!g.querySelector(`[role="option"][aria-selected="true"][data-value="${CSS.escape(o.getAttribute('data-value'))}"]`);
      // 구글 설문 목록은 클릭으로는 안 바뀜: 목록을 연 뒤 ↓ 키로 원하는 선택지까지 내려가 Enter
      const K = (el, key, kc) => { for (const t of ['keydown', 'keyup']) emit(el, new KeyboardEvent(t, { key, code: key, keyCode: kc, which: kc, bubbles: true })); };
      if (o && !isSel()) {
        const cur0 = () => g.querySelector('[role="option"][tabindex="0"]') || g.querySelector('[role="option"][aria-selected="true"]');
        // 목록 안 현재 선택지에 초점을 두고 Enter로 열기 (마우스 클릭은 다른 칸에 초점이 있으면 안 열림)
        if (cur0()) { cur0().focus(); await sleep(100); }
        if (g.getAttribute('aria-expanded') !== 'true' && g.contains(document.activeElement)) { K(document.activeElement, 'Enter', 13); await sleep(500); }
        const total = g.querySelectorAll('[role="option"]').length;
        // 키는 이 목록 안에 초점이 있을 때만 보냄 (다른 질문의 선택이 바뀌지 않도록)
        // 같은 선택지가 화면용·목록용 두 벌 있어 요소가 아니라 data-value로 비교
        const want = o.getAttribute('data-value'), at = () => document.activeElement && document.activeElement.getAttribute('data-value');
        for (let k = 0; k <= total && at() !== want && g.contains(document.activeElement); k++) { K(document.activeElement, 'ArrowDown', 40); await sleep(60); }
        if (at() === want) { K(document.activeElement, 'Enter', 13); await sleep(500); }
      }
      const ok = isSel();
      if (!ok && g.getAttribute('aria-expanded') === 'true') emit(g, new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
      mark(g, ok); if (ok) n++; else check++;
    }
    return { n, check };
  }

  async function fillArk(profile, opts, targets) {
    let n = 0, check = 0; const missing = [];
    for (const t of targets) {
      if (!t.field) { if (arkEmpty(t.btn)) { mark(t.btn, false); check++; } continue; }
      if (!arkEmpty(t.btn) && !opts.overwrite) continue;
      let v;
      if (t.list) {
        const arr = profile[t.list.key] || [];
        let item = t.list.key === 'education' ? eduItemByAttr(t.btn, arr) : (t.list.key === 'certificates' || t.list.key === 'languages') ? rowItem(t.btn, t.list.key, arr, t.list.key === 'certificates' && (opts.requireCertificateName || siteHas('certificate-name-required'))) : undefined;
        if (item === undefined) item = arr[+(((t.btn.name || '').match(/\.(\d+)\./) || [])[1] || 0)];
        v = listValue(t.list.key, item, t.field);
      } else v = profile[t.field.key];
      let ok = false;
      if (!t.isDate && !t.list) {
        // 같은 이름표에 맞는 항목이 여럿이면 값이 선택지에 있는 것을 고름
        const tried = [];
        for (const f of t.alts) { const fv = profile[f.key]; if (!fv) { tried.push(f.label); continue; } if (await arkSelect(t.btn, fv)) { ok = true; break; } }
        if (!ok && tried.length) missing.push(...tried);
        mark(t.btn, ok); if (ok) n++; else check++;
        continue;
      }
      if (!v) { if (!t.list && !t.field.derived) missing.push(t.field.label); mark(t.btn, false); check++; continue; }
      ok = t.isDate ? await arkDate(t.btn, v) : await arkSelect(t.btn, v);
      mark(t.btn, ok); if (ok) n++; else check++;
    }
    return { n, check, missing };
  }
  const ariaRow = (g, kind) => { const f = ariaFieldFor(ariaTitle(g)); const ex = excludedQuestion(ariaTitle(g)); return { 구조: (!f || ex || g.dataset.pubfill === 'check') ? fieldShape(g) : '', 칸설명: ariaTitle(g).slice(0, 80), 구역: null, 인식: ex ? '(제외)' : (f ? f.key : '-'), 종류: kind, name: '' }; };
  const ariaTeach = g => {
    if (!g.__pubfillFingerprint || excludedQuestion(ariaTitle(g))) return null;
    const fp = g.__pubfillFingerprint, f = ariaFieldFor(ariaTitle(g));
    return { el: g, fp, now: isUserSkip(fp, state.curMappings) ? '__skip__' : (state.curMappings[fp] || (f ? f.key : '')) };
  };

  // ---------- 칸 모양 정의 ----------
  const arkCombos = ctx => ctx.items.filter(x => x.m && x.el.matches('input[data-scope="combobox"]') && x.el.value && ctx.done.has(x.el));
  // 그리팅: 검색형 칸(학교명 등)을 목록에서 고른 뒤, 선택 상자·달력을 하나씩 열어 고름
  async function fillArkWidgets(ctx) {
    const { profile, opts } = ctx, targets = arkTargets(ctx.maps), combos = arkCombos(ctx), out = { n: 0, check: 0, missing: [], schoolSearch: false };
    ctx.arkPage = !!(targets.length || combos.length); // 채운 뒤에 다시 판단하면 달라질 수 있어 처음 판단을 기억
    for (const x of combos) {
      const item = x.m.list === 'education' ? eduItemByAttr(x.el, profile.education || []) : null;
      const ok = await arkCombo(x.el, x.el.value, item && item.region); mark(x.el, ok);
      if (!ok) { out.check++; out.schoolSearch = out.schoolSearch || x.m.list === 'education'; }
    }
    if (!targets.length) return out;
    const r = await fillArk(profile, opts, targets);
    return { ...out, n: r.n, check: out.check + r.check, missing: r.missing };
  }
  const ARK_WIDGET = { kind: 'ark', find: c => arkTargets(c.maps), anchor: t => t.btn, statusEl: t => t.btn,
    scanRow: t => ({ 칸설명: t.label.slice(0, 60), 구역: t.list ? t.list.key : null, 인식: t.field ? (t.list ? t.list.key + '.' : '') + t.field.key : '-', 종류: t.isDate ? 'ark:date' : 'ark:select', name: t.btn.name || '' }),
    teachTarget: t => t.btn.__pubfillFingerprint ? { el: t.btn, fp: t.btn.__pubfillFingerprint, now: t.field ? pathOf(t.list, t.field) : '' } : null,
    when: 'open', fill: fillArkWidgets };
  // 구글 설문형 선택(role=radiogroup·listbox). 칸 알려 주기로도 연결할 수 있음(fillAria가 같은 지문으로 연결을 읽음)
  const ARIA_RADIO_WIDGET = { kind: 'aria-radio', find: () => (state.ariaCache = ariaTargets()).radios, anchor: () => null, statusEl: g => g, scanRow: g => ariaRow(g, 'aria:radio'), teachTarget: ariaTeach,
    // 라디오와 목록을 화면 순서대로 함께 채움. 그리팅 화면의 같은 표시(role)는 위 ARK_WIDGET이 맡으므로 건너뜀
    when: 'open', fill: async ctx => {
      if (ctx.arkPage) return null;
      const t = ariaTargets(); return t.radios.length || t.boxes.length ? fillAria(ctx.profile, ctx.opts, t, ctx.maps) : null;
    } };
  const ARIA_LISTBOX_WIDGET = { kind: 'aria-listbox', find: () => (state.ariaCache || ariaTargets()).boxes, anchor: () => null, statusEl: g => g, scanRow: g => ariaRow(g, 'aria:listbox'), teachTarget: ariaTeach,
    when: null /* ARIA_RADIO_WIDGET이 함께 채움 */ };

  PF.add('ark-aria', {
    ARK_WIDGET, ARIA_RADIO_WIDGET, ARIA_LISTBOX_WIDGET,
    ARK_SEL, arkLabel, arkTargets, arkEmpty, arkSelect, arkDate, arkCombo, ariaTitle, ariaFieldFor, excludedQuestion, ariaValueFor, pickAria,
    ariaTargets, fillAria, fillArk, ariaRow, ariaTeach
  });
})(window.PubFillEngine);
