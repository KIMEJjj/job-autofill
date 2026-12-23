// 값 쓰기와 누르기. 글자 칸·select·라디오, 칸 표시(초록·노랑)
(PF => {
  if (PF.has('input')) return;
  const {
    n2, norm, visible, sleep, canonOf, splitGrade, variants, NEG, dateParts, phoneParts, KO_SURNAME2, ROMAN, describe, digitsOnlyNote, radioLabelEl,
    radioLabel, birthInputPart,
    emit, press, nativeSet, setPlain, setChecked
  } = PF;

  // ---------- 값 넣기 ----------
  function finishInput(el) {
    // React/Vue/eXria 폼이 input/change를 상태로 반영한 뒤 검증·커밋하도록 keyup·blur·focusout을 짧은 구간 뒤로 미룹니다.
    setTimeout(() => {
      if (!el.isConnected) return;
      emit(el, new KeyboardEvent('keyup', { bubbles: true }));
      emit(el, new Event('blur', { bubbles: true }));
      try { emit(el, new FocusEvent('focusout', { bubbles: true })); } catch (e) {}
    }, 60);
  }
  function fire(el) {
    ['input', 'change'].forEach(t => emit(el, new Event(t, { bubbles: true })));
    finishInput(el);
  }
  // 칸에 커서가 들어온 동안만 검사 타이머를 돌려 '통과' 표시를 남기는 사이트(recruiter.co.kr 코스트코 성명·휴대전화 등):
  // 값을 넣은 뒤 커서가 들어온 신호(focus)를 보내고 잠시 뒤 나간 신호(blur)를 보내 검사가 한 번 돌게 함.
  // 달력·검색형 목록은 커서가 들어오면 창이 열리므로 제외
  const FOCUS_TYPES = new Set(['text', 'email', 'tel', 'search', 'password', '']);
  const dateLike = el => /date|yyyy|yymm|ymd|birth|calendar|picker|년|월|일자|날짜/i.test([el.name, el.id, el.placeholder, el.className].join(' '));
  const hasFocusAlert = el => /alert\s*\(|this\.blur\s*\(/.test(el.getAttribute('onfocus') || '');
  const canFocusInput = el => el.tagName === 'INPUT' && FOCUS_TYPES.has((el.getAttribute('type') || '').toLowerCase()) && !el.readOnly && !hasFocusAlert(el)
    && el.getAttribute('role') !== 'combobox' && !el.getAttribute('aria-haspopup') && !el.closest('[data-scope]') && !dateLike(el);
  function focusPulse(el) {
    if (!canFocusInput(el)) return;
    // finishInput의 blur(60ms 뒤)가 지난 다음에 들어와야 검사 타이머가 꺼지지 않음
    setTimeout(() => {
      if (!el.isConnected) return;
      try { emit(el, new FocusEvent('focus')); emit(el, new FocusEvent('focusin', { bubbles: true })); } catch (e) { return; }
      setTimeout(() => { try { emit(el, new FocusEvent('blur')); emit(el, new FocusEvent('focusout', { bubbles: true })); } catch (e) {} }, 350);
    }, 120);
  }
  function setText(el, v) {
    // 사람이 입력하는 순서(focus → keydown → 값 변경·input·change → keyup·blur)로 보내야
    // focus 시점과 blur 시점의 값 차이를 비교하는 프레임워크(eXria·WebSquare 등)에서도 내부 모델에 커밋됨
    if (canFocusInput(el)) {
      try { emit(el, new FocusEvent('focus')); emit(el, new FocusEvent('focusin', { bubbles: true })); } catch (e) {}
    }
    const s = String(v);
    if (s) {
      const ch = s.slice(-1);
      try { emit(el, new KeyboardEvent('keydown', { key: ch, bubbles: true, cancelable: true })); } catch (e) {}
    }
    nativeSet(el, s);
    el.__pubfillWant = s;
    fire(el);
    focusPulse(el);
    return true;
  }
  // 목록에서 같은 시험(별칭 포함)을 고르고, 등급이 있으면 등급까지 맞는 선택지를 우선
  function selectCanon(el, value) {
    const want = canonOf(value);
    if (!want) return false;
    const g = splitGrade(value).grade;
    const opts = [...el.options].filter(o => o.value !== '' && canonOf(o.text) === want);
    if (!opts.length) return false;
    const gn = g && g.match(/\d/) ? Number(g.match(/\d/)[0]) : null;
    const score = o => {
      const t = n2(o.text); let sc = 0;
      if (g && t.includes(n2(g))) sc += 2;
      if (gn && gn <= 3 && t.includes('심화')) sc += 1;
      if (gn && gn >= 4 && t.includes('기본')) sc += 1;
      if (g && /[1-9]급|심화|기본/.test(o.text) && sc === 0) sc -= 1; // 다른 등급
      return sc;
    };
    const o = opts.sort((a, b) => score(b) - score(a))[0];
    setPlain(el, o.value); fire(el); return true;
  }
  // 등급 칸: "1급" 그대로, 없으면 한국사 심화(1~3급)/기본(4~6급)
  function setGrade(el, g) {
    if (el.tagName !== 'SELECT') return setText(el, g);
    if (setSelect(el, g)) return true;
    const n = (g.match(/\d/) || [])[0];
    if (n && setSelect(el, Number(n) <= 3 ? '심화' : '기본')) return true;
    return false;
  }
  const optText = x => norm(x.text), optVal = x => norm(x.value);
  function pick(el, o) { if (!o) return false; setPlain(el, o.value); fire(el); return true; }
  function setSelect(el, v) {
    const opts = [...el.options].filter(x => x.value !== '' || norm(x.text));
    const ws = variants(v);
    // 1) 정확히 같은 선택지
    for (const w of ws) { const o = opts.find(x => optText(x) === w || optVal(x) === w); if (o) return pick(el, o); }
    // 2) 숫자 (년·월·일)
    const w0 = ws[0];
    if (/^\d+$/.test(w0)) { const n = Number(w0); return pick(el, opts.find(x => /^\d+$/.test(optVal(x) || optText(x)) && Number(optVal(x) || optText(x)) === n)); }
    // 3) 선택지 글자 안에 값이 들어 있는 경우 ('군필(만기전역)'). 부정형('비대상','미해당')은 값도 부정형일 때만
    for (const w of ws) {
      if (w.length <= 2 && !/[가-힣]{2}/.test(w)) continue;
      const o = opts.find(x => { const t = optText(x); return t && t.includes(w) && (NEG.test(t) === NEG.test(w)); });
      if (o) return pick(el, o);
    }
    // 4) 값 안에 선택지 글자가 들어 있는 경우(내 정보 '대한민국 육군' ↔ 보기 '육군'). 한글 2글자 이상, 딱 하나만 맞을 때
    {
      const w = ws[0] || '';
      const hits = opts.filter(x => { const t = optText(x); return t && /[가-힣]{2}/.test(t) && !/선택/.test(t) && w.includes(t) && (NEG.test(t) === NEG.test(w)); });
      const longest = hits.sort((a, b) => optText(b).length - optText(a).length);
      if (longest.length === 1 || (longest.length > 1 && optText(longest[0]).length > optText(longest[1]).length && optText(longest[0]).includes(optText(longest[1])))) return pick(el, longest[0]);
    }
    return false;
  }
  function formatDate(el, v) {
    const [y, m, d] = dateParts(v);
    if (el.type === 'date') return d ? `${y}-${m}-${d}` : `${y}-${m}-01`;
    if (el.type === 'month') return `${y}-${m}`;
    // eXria 날짜 칸(id dip…, DateInput 상자): 화면이 1970-01-01처럼 보여 주는 형식
    if (/^dip[A-Z]/.test(el.id || '') || el.closest('[class*="DateInput"]')) return d ? `${y}-${m}-${d}` : `${y}-${m}`;
    // 사이트가 속성으로 형식을 알려 주는 경우: recruiter 예전 화면 data-dates="military.militaryDate:YM"(코스트코 복무기간),
    // data-format / data-date-format="yyyy.mm" 등
    // 종료일 칸에는 표시가 없고 짝인 시작일 칸에만 있는 경우가 있어(코스트코), 같은 묶음(위로 3단계, 날짜 칸 2~3개)의 짝 칸 표시를 따름
    // data-dates="묶음이름:형식" — 종료일은 형식 대신 END만 적힌 경우(코스트코 military.militaryDate:END) 같은 묶음 이름의 시작일 칸 형식을 씀
    // data-dates="묶음이름:형식 [다른 설정…]" — 예: "military.militaryDate:YM", "highschoolDate:YM  highschool graduationCriteriaDate".
    // 종료일은 형식 대신 END만 적힌 경우(military.militaryDate:END) 같은 묶음 이름의 다른 칸 형식을 씀
    const parseDates = v => { const m = String(v || '').match(/^\s*([^:\s]+)\s*:\s*([A-Za-z]+)/); return m ? { key: m[1], fmt: m[2].toUpperCase() } : null; };
    const isFmt = f => /^(YM|YMD|Y)$/.test(f);
    const df = (() => {
      const own = parseDates(el.getAttribute('data-dates'));
      if (own && isFmt(own.fmt)) return own.fmt;
      if (own) {
        for (const i of document.querySelectorAll('input[data-dates]')) { if (i === el) continue; const o = parseDates(i.getAttribute('data-dates')); if (o && o.key === own.key && isFmt(o.fmt)) return o.fmt; }
      }
      const rel = el.getAttribute('data-rel-target');
      for (let box = el.parentElement, k = 0; box && k < 3; box = box.parentElement, k++) {
        const ins = [...box.querySelectorAll('input')].filter(i => i.type !== 'hidden');
        if (ins.length > 3) break;
        for (const i of ins) { if (i === el || (rel && i.getAttribute('data-rel-target') && i.getAttribute('data-rel-target') !== rel)) continue; const o = parseDates(i.getAttribute('data-dates')); if (o && isFmt(o.fmt)) return o.fmt; }
      }
      return '';
    })();
    if (df === 'YM') return `${y}.${m}`;
    if (df === 'YMD' && d) return `${y}.${m}.${d}`;
    const fa = (el.getAttribute('data-format') || el.getAttribute('data-date-format') || '').trim();
    if (/^y{2,4}([.\-/]?)m{1,2}$/i.test(fa)) return [y, m].join(fa.match(/^y+([.\-/]?)/i)[1]);
    const ph = el.placeholder || '';
    const ml = el.maxLength > 0 ? el.maxLength : 0;
    const sep = (ph.match(/y{2,4}([.\-/])/i) || ph.match(/\d{4}([.\-/])/) || [])[1];
    const parts = [y, m, d].filter(Boolean);
    if (sep) { const n = (ph.match(/[.\-/]/g) || []).length + 1; return parts.slice(0, n).join(sep); }
    // 이름이 ...Date 인 칸(입학일·졸업일 등)은 일까지 요구하는 경우가 많아, 일이 없으면 1일로 채움
    if (!d && /date|ymd/i.test((el.name || '') + (el.id || '')) && !/ym$|yearmonth|month/i.test((el.name || '') + (el.id || ''))) return [y, m, '01'].join('.');
    if (ml === 8) return parts.join('').padEnd(8, '01');
    // 칸 설명에 예시 날짜가 있는 경우(선문대 'Date of birth(1900-01-01)'): 그 구분 기호로
    { const ex = [ph, el.title || '', describe(el)].join(' ').match(/(?:19|20)\d{2}([.\-/])\d{2}\1\d{2}(?!\d)/); if (ex && d) return [y, m, d].join(ex[1]); }
    // 칸 설명에 예시 숫자만 있는 경우(선문대 '년월 입력 (예:202105)'): 그 자리 수에 맞춤
    { const ex = [ph, el.title || '', describe(el)].join(' ').match(/예\s*[:：)]?\s*(\d{6}|\d{8})(?!\d)/); if (ex) return ex[1].length === 6 ? y + m : y + m + (d || '01'); }
    // 6자리 생년월일(경기대 '생년월일6자리'): YYMMDD. 그 밖의 6자리 날짜 칸은 YYYYMM
    if (ml === 6 && d && /6자리|yymmdd|주민|생년월일|birth/i.test([ph, el.title || '', el.getAttribute('aria-label') || '', el.name || '', el.id || '', describe(el)].join(' '))) return y.slice(2) + m + d;
    if (ml === 6) return y + m;
    if (ml === 4) return y;
    if (ml === 7) return `${y}.${m}`;
    if (ml === 10) return `${y}.${m}.${d || '01'}`;
    return parts.join('.');
  }

  // 같은 칸 묶음 안의 여러 요소(전화 3칸, 이메일 아이디@도메인, 년/월/일)에 나눠 넣기
  function fillGroup(els, field, value, list) {
    let ok = 0;
    // 여러 칸으로 나뉜 값(이메일 아이디@도메인, 전화 3칸 등)은 칸마다 '입력 끝' 신호를 보내면
    // 사이트가 덜 채워진 상태로 검사해 경고창을 띄움 → 값만 먼저 넣고 마지막에 한꺼번에 신호
    const multi = els.length > 1;
    const pending = [];
    const quiet = (el, v) => {
      const s = String(v);
      if (canFocusInput(el)) { try { emit(el, new FocusEvent('focus')); emit(el, new FocusEvent('focusin', { bubbles: true })); } catch (e) {} }
      nativeSet(el, s);
      el.__pubfillWant = s;
      emit(el, new Event('input', { bubbles: true }));
      pending.push(el);
      return true;
    };
    const put = (el, v) => {
      if (v === '' || v == null) return;
      const okSet = el.tagName === 'SELECT' ? setSelect(el, v) : (multi ? quiet(el, v) : setText(el, v));
      if (okSet) { ok++; mark(el, true); }
    };
    const flush = () => { for (const el of pending) { emit(el, new Event('change', { bubbles: true })); finishInput(el); } };
    const t = field.type;
    if (t === 'rrn') {
      // 주민등록번호: 두 칸이면 앞 6자리·뒤 7자리, 한 칸이면 칸 길이·안내글에 맞춰 13자리 숫자 또는 000000-0000000
      const digits = String(value).replace(/\D/g, '');
      if (digits.length === 13) {
        if (els.length >= 2) { put(els[0], digits.slice(0, 6)); put(els[1], digits.slice(6)); }
        else {
          // 칸 하나만 잡힌 경우: 6자리 칸이면 앞자리, 7자리 칸이면 뒷자리, 13자리 이하 칸·숫자만 칸이면 숫자 13자리, 아니면 하이픈 포함
          const el = els[0], ml = el.maxLength, lab = norm(describe(el) + ' ' + (el.placeholder || ''));
          const back = /뒷자리|뒤자리|뒷번호|뒤번호|후단|back/.test(lab), front = /앞자리|앞번호|전단|front/.test(lab); // '주민등록번호 뒷자리'처럼 이름표가 한쪽만 물으면 그쪽만
          put(el, back ? digits.slice(6) : front ? digits.slice(0, 6) : ml === 6 ? digits.slice(0, 6) : ml === 7 ? digits.slice(6) : (ml > 0 && ml <= 13) || digitsOnlyNote(el) ? digits : digits.slice(0, 6) + '-' + digits.slice(6));
        }
      }
      flush();
      return ok;
    }
    if (t === 'phone') {
      if (els.length >= 3) phoneParts(value).forEach((p, i) => els[i] && put(els[i], p));
      else if (els.length === 2) { const p = phoneParts(value); put(els[0], p[0]); put(els[1], p[1] + p[2]); }
      else { const el = els[0]; const digits = String(value).replace(/\D/g, ''); const dashed = phoneParts(value).join('-'); put(el, (el.maxLength > 0 && el.maxLength <= 11) || !/-/.test(el.placeholder || '-') || digitsOnlyNote(el) ? digits : dashed); }
    } else if (t === 'email') {
      const [id, dom] = String(value).split('@');
      // 아이디 칸만 따로 잡힌 경우(도메인 칸을 건너뛰기로 알려 준 경우 등)는 @ 앞부분만
      const idOnly = e => /(^|[^a-z])e?mail_?(id|local)\b/i.test((e.name || '') + ' ' + (e.id || '')) || /이메일아이디|메일id/.test(norm(describe(e)));
      const domainOnly = e => /email_(?:confirmation_)?domain\b/i.test((e.name || '') + ' ' + (e.id || '')) || /이메일도메인/.test(norm(describe(e)));
      if (els.length === 1 && idOnly(els[0])) put(els[0], id);
      else if (els.length === 1 && domainOnly(els[0])) put(els[0], dom || '');
      else if (els.length === 1 || els.every(e => e.type === 'email')) els.forEach(e => put(e, value));
      else {
        const sels = els.filter(e => e.tagName === 'SELECT');
        const ins = els.filter(e => e.tagName !== 'SELECT');
        for (const s of sels) { if (setSelect(s, dom)) { ok++; mark(s, true); } else { const direct = [...s.options].find(o => /직접|기타|self/i.test(o.text)); if (direct) { setPlain(s, direct.value); fire(s); ok++; mark(s, true); } } }
        if (ins[0]) put(ins[0], id);
        if (ins[1]) put(ins[1], dom);
      }
    } else if (t === 'period') {
      // 칸 2개: 시작·종료 / 칸 4개 이상(년월 선택 등): 앞 절반 시작, 뒤 절반 종료
      const [from, to] = value;
      if (els.length === 2) { if (from) put(els[0], formatDate(els[0], from)); if (to) put(els[1], formatDate(els[1], to)); }
      else if (els.length >= 4) {
        const half = els.length / 2, a = dateParts(from || ''), b = dateParts(to || '');
        els.forEach((el, i) => { const p = i < half ? a : b, j = i % half; const v = el.tagName === 'SELECT' ? p[j] : (j === 0 ? p[j] : (p[j] || '').padStart(2, '0')); if (v) put(el, v); });
      } else if (els.length === 1 && from) put(els[0], formatDate(els[0], from) + (to ? ' ~ ' + formatDate(els[0], to) : ''));
      } else if (t === 'date' || t === 'month') {
        if (els.length === 1) put(els[0], formatDate(els[0], value));
        else {
        const p = dateParts(value);
        const month = els.find(e => birthInputPart(e, describe(e)) === 'month');
        const day = els.find(e => birthInputPart(e, describe(e)) === 'day');
        if (els.length === 2 && month && day) { put(month, p[1]); put(day, p[2]); }
        else els.forEach((el, i) => put(el, el.tagName === 'SELECT' ? p[i] : (i === 0 ? p[i] : (p[i] || '').padStart(2, '0'))));
      }
    } else if ((list === 'certificates' && field.key === 'name') || (list === 'languages' && field.key === 'test')) {
      for (const el of els.slice(0, 1)) {
        const done = el.tagName === 'SELECT' ? (selectCanon(el, value) || setSelect(el, value)) : setText(el, value);
        if (done) { ok++; mark(el, true); }
      }
    } else if (field.key === 'grade' && (list === 'certificates' || list === 'languages')) {
      if (setGrade(els[0], value)) { ok++; mark(els[0], true); }
    } else if (field.key === 'address1' && els.length > 1) {
      put(els[0], value); // 같은 칸에 상세주소가 붙어 있으면 상세주소 단계에서 따로 처리
    } else {
      put(els[0], value);
    }
    flush();
    return ok;
  }
  function fillRadios(radios, field, value) {
    const ws = variants(value);
    // 1 = 새로 고름, 2 = 이미 맞게 골라져 있음 (두 번째 채우기에서 다시 세지 않도록)
    // 이름표가 있으면 이름표를 실제 마우스처럼 누름: 꾸민 라디오(CJ 등)는 이름표 클릭으로만 화면 표시가 바뀜
    const choose = r => { const was = r.checked; if (!r.checked) { const l = radioLabelEl(r); if (l) fireAt0(l); else press(r); if (!r.checked) { press(r); } if (!r.checked) { setChecked(r); fire(r); } } mark(visible(r) ? r : (radioLabelEl(r) || r), true); return was ? 2 : 1; };
    for (const w of ws) { const r = radios.find(r => radioLabel(r) === w || norm(r.value) === w); if (r) return choose(r); }
    for (const w of ws) {
      if (w.length <= 2) continue;
      const r = radios.find(r => { const t = radioLabel(r); return t && t.includes(w) && (NEG.test(t) === NEG.test(w)); });
      if (r) return choose(r);
    }
    return 0;
  }

  function mark(el, ok) {
    const target = el.type === 'radio' ? (el.closest('td,dd,li,div') || el) : el;
    target.__pubfillTeachEl = el.__pubfillTeachEl || el;
    target.__pubfillFingerprint = el.__pubfillFingerprint || target.__pubfillFingerprint || '';
    if (!target.dataset.pubfillOrig) target.dataset.pubfillOrig = target.style.outline || 'none';
    target.style.outline = ok ? '2px solid #22a35a' : '2px solid #f2b705';
    target.style.outlineOffset = '1px';
    target.dataset.pubfill = ok ? 'ok' : 'check';
  }
  function clearMarks() {
    document.querySelectorAll('[data-pubfill]').forEach(el => { el.style.outline = el.dataset.pubfillOrig === 'none' ? '' : el.dataset.pubfillOrig; delete el.dataset.pubfill; delete el.__pubfillTeachEl; delete el.__pubfillFingerprint; });
  }
  function clickControl(el) {
    const opts = { bubbles: true, cancelable: true, view: window };
    for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) {
      const Ctor = window.PointerEvent && type.startsWith('pointer') ? PointerEvent : MouseEvent;
      emit(el, new Ctor(type, opts));
    }
    press(el);
  }
  const controlDisabled = el => !!el.disabled || el.getAttribute('aria-disabled') === 'true';
  function pressEnter(el) {
    for (const t of ['keydown', 'keypress', 'keyup']) emit(el, new KeyboardEvent(t, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
  }
  // 이미 초점이 있는 칸은 focus()를 다시 불러도 초점 신호가 없어 틀이 안 나타남 → 뺐다가 다시 넣음
  // 팝업이 열려 있으면 페이지 창에 초점이 없어 focus()·blur()만으로는 초점 신호가 안 갈 수 있음 → 신호도 직접 보냄
  const sendFocus = el => { el.focus(); try { emit(el, new FocusEvent('focus')); emit(el, new FocusEvent('focusin', { bubbles: true })); } catch (e) {} };
  const sendBlur = el => { el.blur(); try { emit(el, new FocusEvent('blur')); emit(el, new FocusEvent('focusout', { bubbles: true })); } catch (e) {} };
  async function refocus(el) { if (document.activeElement === el) { sendBlur(el); await sleep(50); } sendFocus(el); await sleep(50); }
  // 실제 마우스처럼 올림(over) → 누름 → 뗌 → 클릭. eXria 목록은 '마우스를 올린 항목'을 클릭 때 고름(연성대). 다른 프레임 요소는 그 프레임의 window로 전송
  const fireAt0 = el => { const win = el.ownerDocument.defaultView || window; const r = el.getBoundingClientRect(); for (const tp of ['pointerover', 'mouseover', 'pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) emit(el, new (tp.startsWith('pointer') ? win.PointerEvent : win.MouseEvent)(tp, { bubbles: true, cancelable: true, view: win, button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerType: 'mouse', isPrimary: true })); };
  function namePart(el, field, full, profile) {
    const an = ((el.name || '') + ' ' + (el.id || '')).toLowerCase();
    const lab = norm(describe(el));
    const isLast = /last[-_]?name|family[-_]?name|surname/.test(an) || /legallastname/.test(lab) || /^(한글)?성$|^영문성$|(^|\|)성(\||$)/.test(lab);
    const isFirst = /first[-_]?name|given[-_]?name/.test(an) || /legalfirstname|preferredfirstname/.test(lab);
    if (!isLast && !isFirst) return full;
    const v = String(full || '').trim();
    if (field === 'name') {
      const sn = KO_SURNAME2.find(x => v.startsWith(x)) || v.slice(0, 1);
      return isLast ? sn : v.slice(sn.length).trim();
    }
    // 영문
    const parts = v.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return isLast ? parts[0] : parts.slice(1).join(' ');
    const ko = String(profile.name || '').trim();
    const sn = KO_SURNAME2.find(x => ko.startsWith(x)) || ko.slice(0, 1);
    const cand = (ROMAN[sn] || []).filter(r => v.toUpperCase().startsWith(r)).sort((a, b) => b.length - a.length)[0];
    if (!cand) return '';
    return isLast ? v.slice(0, cand.length) : v.slice(cand.length);
  }

  PF.add('input', {
    finishInput, fire, FOCUS_TYPES, dateLike, hasFocusAlert, canFocusInput, focusPulse, setText, selectCanon, setGrade, optText, optVal,
    pick, setSelect, formatDate, fillGroup, fillRadios, mark, clearMarks, clickControl, controlDisabled, pressEnter, sendFocus, sendBlur, refocus,
    fireAt0, namePart
  });
})(window.PubFillEngine);
