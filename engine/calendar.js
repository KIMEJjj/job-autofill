// 달력과 입력 틀(한 글자씩 쳐야 받는 칸)
(PF => {
  if (PF.has('calendar')) return;
  const {
    sleep, visible, norm, textOf, dateParts, describe, refocus, nativeSet, sendBlur, fireAt0,
    emit, typeChar
  } = PF;

  // ---------- 입력 틀 날짜 칸 (eXbuilder cl-dateinput 등: 초점이 오면 '년도-월-일' 틀이 보이고, 한 글자씩 눌러야 받음) ----------
  // 값을 통째로 넣으면 초점이 나갈 때 사이트가 지움(숭의여대 생년월일). 사이트가 글자를 비동기로 처리해 글자 사이에 잠깐 쉼
  const maskBox = el => el.closest('[class*="dateinput"],[class*="DateInput"],[class*="maskeditor"],[class*="MaskEdit"],[class*="EditMask"],[class*="masked"],[class*="mask-"]') || /editmask|maskedit|dateinput/i.test(el.className || '');
  async function typeIntoMask(el, chars, forceMask) {
    await refocus(el);
    const tpl = el.value || '';
    if (!forceMask && (!tpl || !/[-./]/.test(tpl))) return null; // 날짜 틀이 아님
    const hadDigits = /\d/.test(tpl); // 이미 글자가 있음(통째로 넣은 값): 사이트가 키를 직접 처리할 때만 덮어씀
    if (forceMask) nativeSet(el, '');
    try { el.setSelectionRange(0, 0); } catch (e) {}
    let first = true;
    for (const ch of chars) {
      const isDigit = /^\d$/.test(ch);
      const code = isDigit ? ('Digit' + ch) : (ch === '-' ? 'Minus' : '');
      const kc = ch.charCodeAt(0);
      const o = { key: ch, code, keyCode: kc, which: kc, bubbles: true, cancelable: true };
      const kd = new KeyboardEvent('keydown', o); emit(el, kd);
      if (!forceMask && first && hadDigits && !kd.defaultPrevented) return null; // 입력 틀이 아닌 보통 칸: 건드리지 않음
      first = false;
      const go = emit(el, new KeyboardEvent('keypress', { ...o, charCode: kc }));
      if (!kd.defaultPrevented && go) {
        const st = el.selectionStart ?? el.value.length;
        typeChar(el, ch, st, forceMask ? st : st + 1);
        emit(el, new InputEvent('input', { bubbles: true, data: ch, inputType: 'insertText' }));
      }
      emit(el, new KeyboardEvent('keyup', o));
      await sleep(30);
    }
    emit(el, new Event('change', { bubbles: true })); sendBlur(el); await sleep(300);
    const wantDigits = String(chars).replace(/\D/g, '');
    return wantDigits ? el.value.replace(/\D/g, '').startsWith(wantDigits) : !!el.value;
  }

  // ---------- 연도 → 월 → 일을 차례로 누르는 달력 (트리니티항공 입대일·제대일 등) ----------
  const CAL_FIELDS = { '입대일': 'militaryStart', '제대일': 'militaryEnd', '전역일': 'militaryEnd' };
  // 병역 기간 칸: 안내글이 '입대일/제대일'이거나, 이름표에 입대·제대·전역·복무기간이 있는 달력 칸.
  // 한 줄에 두 칸이면 앞 = 입대일, 뒤 = 제대일 (안내글이 비어 있거나 '시작 ~ 끝'이 잘못 들어간 경우 대비)
  // 달력 아이콘(svg): 입력칸과 같은 부모뿐 아니라, 아이콘이 따로 div에 있고 입력칸도 다른 div에 감싸인 화면(국민대 ats-*)까지
  // 위로 3단계 안에서 이 입력칸 하나만 품은 상자에서 찾음
  function calIcon(inp) {
    for (let box = inp.parentElement, k = 0; box && k < 3; box = box.parentElement, k++) {
      if ([...box.querySelectorAll('input')].filter(i => i.type !== 'hidden').length > 1) return null;
      const svg = [...box.querySelectorAll('svg')].find(visible);
      if (svg) return svg;
    }
    return null;
  }
  function calendarInputs() {
    const all = [...document.querySelectorAll('input')].filter(i => visible(i) && !i.disabled && i.type !== 'hidden' && calIcon(i)
      && (CAL_FIELDS[norm(i.placeholder || '')] || /입대|제대|전역|복무기간/.test(norm(describe(i)))));
    const out = [];
    for (const i of all) {
      let key = CAL_FIELDS[norm(i.placeholder || '')];
      if (!key) {
        let row = i.parentElement; for (let k = 0; k < 4 && row && [...row.querySelectorAll('input')].filter(x => all.includes(x)).length < 2; k++) row = row.parentElement;
        const pair = row ? [...row.querySelectorAll('input')].filter(x => all.includes(x)) : [i];
        key = pair.length >= 2 ? (pair.indexOf(i) === 0 ? 'militaryStart' : 'militaryEnd') : (/제대|전역/.test(norm(describe(i))) ? 'militaryEnd' : 'militaryStart');
      }
      out.push({ inp: i, key });
    }
    return out;
  }
  async function pickCalendar(inp, v) {
    const [y, m0, d0] = dateParts(v); if (!/^\d{4}$/.test(y) || !m0) return false;
    const m = +m0, d = +(d0 || 1);
    const cells = () => [...document.querySelectorAll('button,td,li,div,span,p')].filter(e => visible(e) && e.children.length <= 1 && !inp.parentElement.contains(e));
    // 이전 단계에서 열린 채 남은 달력이 있으면 먼저 닫음 (남아 있으면 '새로 뜬 칸' 비교가 틀어짐)
    const openPicker = () => [...document.querySelectorAll('[class*="picker"],[class*="calendar"]')].filter(e => visible(e) && /\d{4}/.test(textOf(e)) && !e.contains(inp)).pop();
    if (openPicker()) {
      for (const t of [document.activeElement, document]) t && emit(t, new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
      await sleep(200);
      if (openPicker()) { emit(document.body, new MouseEvent('mousedown', { bubbles: true })); emit(document.body, new MouseEvent('click', { bubbles: true })); await sleep(250); }
    }
    const before = new Set(cells());
    // 달력 상자를 찾으면 그 안의 칸만, 못 찾으면 '새로 뜬 칸'으로
    const fresh = () => { const pk = openPicker(); return pk ? cells().filter(e => pk.contains(e)) : cells().filter(e => !before.has(e)); };
    const findText = (re) => fresh().filter(e => re.test(textOf(e)));
    const fireAt = el => { const r = el.getBoundingClientRect(); for (const tp of ['pointerdown', 'mousedown', 'focus', 'pointerup', 'mouseup', 'click']) { if (tp === 'focus') { el.focus && el.focus(); continue; } emit(el, new (tp.startsWith('pointer') ? PointerEvent : MouseEvent)(tp, { bubbles: true, cancelable: true, view: window, button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerType: 'mouse', isPrimary: true })); } };
    const step = t => { inp.dataset.pubfillCal = t; }; // 어디까지 했는지 칸에 기록 (문제 제보용, 값 아님)
    // 달력 열기: 칸 클릭 → 안 열리면 달력 아이콘 클릭
    fireAt(inp); await sleep(450);
    if (!fresh().length) { const icon = calIcon(inp); if (icon) { fireAt(icon); await sleep(450); } }
    if (!fresh().length) { step('달력안열림'); return false; }
    // 연도·월·일 칸은 click()만으로 반응하지 않는 경우가 있어(트리니티항공 월 화면) 마우스 누름·뗌까지 보냄
    // 같은 글자의 바깥 상자(div._day > button._circle '7')를 고른 경우 안쪽 버튼을 누름. 누름 신호는 위로만 전달되어 바깥 div에 보내면 버튼에 닿지 않음(국민대 날짜)
    const clickEl = e => { const inner = e.querySelector && e.querySelector('button,[role="button"],a,td,li'); fireAt((inner && norm(textOf(inner)) === norm(textOf(e))) ? inner : (e.closest('button,td,li') || e)); };
    // 머리글(2026.11)의 '2026' 글자도 4자리 숫자라 연도 칸으로 오인하지 않도록 머리글 안은 제외
    // 클래스 이름에 header·picker 단서가 없는 달력(국민대 ats-*): 새로 뜬 숫자 칸(연도·월·일)을 모두 품은 가장 작은 상자를 달력으로,
    // 그 안에서 화살표(svg)가 있고 숫자 칸이 3개 미만인 첫 줄을 머리글로 봄
    const digitCells = () => cells().filter(e => !before.has(e) && /^\d{1,4}\s*(월|년)?$/.test(textOf(e)));
    const genericBox = () => {
      const c = digitCells(); if (c.length < 3) return null;
      let b = c[0].parentElement; while (b && !c.every(x => b.contains(x))) b = b.parentElement;
      return b && b !== document.body && b !== document.documentElement ? b : null;
    };
    const genericHead = () => {
      const b = genericBox(); if (!b) return null;
      const ds = digitCells();
      return [...b.children].find(ch => [...ch.querySelectorAll('svg')].some(visible) && ds.filter(x => ch.contains(x)).length < 3) || null;
    };
    const inHead = e => { if (e.closest('[class*="header"],[class*="head"]')) return true; const h = genericHead(); return !!(h && h.contains(e)); };
    const yearCell = () => findText(new RegExp('^' + y + '(년)?$')).filter(e => !inHead(e))[0];
    const headYear = () => { const h = fresh().find(e => inHead(e) && /^\d{4}$/.test(textOf(e))) || findText(/^\d{4}\s*[.년]\s*\d{1,2}(월)?$/)[0]; return h; };
    const monthCells = () => findText(/^\d{1,2}월$/).filter(e => !inHead(e));
    // 1) 이미 월 화면이고 머리글 연도가 내 연도면 바로 월로. 아니면 머리글을 눌러 연도 화면으로
    let atMonth = false, atDay = false;
    const headText = () => { const h = fresh().find(e => inHead(e) && /\d{4}/.test(textOf(e))); const box = h && (h.closest('[class*="header"],[class*="head"]') || genericHead() || h.parentElement); return box ? textOf(box).replace(/\s/g, '') : ''; };
    const dayCells = () => fresh().filter(e => !inHead(e) && /^\d{1,2}$/.test(textOf(e)));
    if (!yearCell() && !monthCells().length && dayCells().length >= 28) {
      const ht = headText(); // 예: 2014.04
      if (ht.includes(y + '.' + String(m).padStart(2, '0')) || ht.includes(y + '.' + m)) atDay = true;
    }
    if (!atDay && !yearCell()) {
      const h = headYear();
      if (monthCells().length && h && textOf(h).startsWith(y)) atMonth = true;
      else if (h) { clickEl(h); await sleep(350); }
    }
    // 2) 연도가 보일 때까지 이전/다음 페이지. 화살표는 버튼이 아니라 머리글 안 svg 아이콘일 수 있음
    //    (트리니티항공: div._picker-wrap > div._header [‹ svg] 2026.11 [› svg] / div._body > div._year-wrap > button._year)
    const picker = () => { const yb = fresh().find(e => /^\d{4}$/.test(textOf(e))); return yb && (yb.closest('[class*="picker"],[class*="calendar"],[role="dialog"]') || genericBox() || yb.parentElement.parentElement.parentElement); };
    const arrowsOf = pk => {
      if (!pk) return [];
      const head = pk.querySelector('[class*="header"],[class*="head"]') || genericHead() || pk;
      return [...head.querySelectorAll('svg')].filter(visible).map(v => v.closest('button,a,[role="button"]') || v);
    };
    const pressMouse = el => { const r = el.getBoundingClientRect(); for (const tp of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) emit(el, new (tp.startsWith('pointer') ? PointerEvent : MouseEvent)(tp, { bubbles: true, cancelable: true, view: window, button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerType: 'mouse', isPrimary: true })); };
    for (let k = 0; k < 10 && !atMonth && !atDay && !yearCell(); k++) {
      const years = fresh().filter(e => !inHead(e)).map(e => textOf(e)).filter(t => /^\d{4}$/.test(t)).map(Number);
      if (!years.length) break;
      const goPrev = +y < Math.min(...years);
      let arrows = arrowsOf(picker());
      if (!arrows.length) arrows = fresh().filter(e => e.tagName === 'BUTTON' && !/\d/.test(textOf(e)));
      const arrow = goPrev ? arrows[0] : arrows[arrows.length - 1];
      if (!arrow) { step('화살표없음'); break; } pressMouse(arrow); await sleep(350);
    }
    const yc = (atMonth || atDay) ? null : yearCell(); if (!atMonth && !atDay && !yc) { step('연도못찾음'); document.activeElement && emit(document.activeElement, new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return false; }
    if (yc) { clickEl(yc); await sleep(350); }
    // 3) 월 (1월 / 1 / 01)
    const mc = atDay ? true : findText(new RegExp('^0?' + m + '(월)?$')).filter(e => !inHead(e))[0];
    if (mc && mc !== true) { clickEl(mc); await sleep(450); }
    // 4) 일: 같은 숫자가 앞뒤 달에도 있으므로 '1'일 다음에 나오는 첫 칸
    const days = fresh().filter(e => !inHead(e) && /^\d{1,2}$/.test(textOf(e)));
    const first = days.findIndex(e => textOf(e) === '1');
    const dc = days.slice(Math.max(0, first)).find(e => +textOf(e) === d);
    if (dc) { clickEl(dc); await sleep(300); }
    step(mc ? (dc ? '날짜클릭' : '일못찾음') : '월못찾음');
    const got = (inp.value || '').replace(/\D/g, '');
    return got.startsWith(y + String(m).padStart(2, '0')) || got.startsWith(y + m);
  }

  // ---------- 칸 안에 title로 날짜가 적힌 달력 (나인하이어 등 rc-picker: td[title="2026-11-01"]) ----------
  async function pickTitleCalendar(inp, v) {
    const [y, m0, d0] = dateParts(v); if (!/^\d{4}$/.test(y) || !m0) return false;
    const m = String(m0).padStart(2, '0'), d = String(d0 || 1).padStart(2, '0');
    const want = [y + '-' + m + '-' + d, y + '-' + m, y];
    fireAt0(inp); await sleep(450);
    const cells = () => [...document.querySelectorAll('td[title]')].filter(visible);
    if (!cells().some(c => /^\d{4}(-\d{2}){0,2}$/.test(c.title))) return false; // 이 방식의 달력이 아님
    for (let k = 0; k < 14; k++) {
      const cs = cells();
      const hit = want.map(w => cs.find(c => c.title === w)).find(Boolean);
      if (hit) { fireAt0(hit.querySelector('div') || hit); await sleep(350); if (hit.title === want[0]) break; continue; }
      // 연도 화면이 아니면 머리글의 연도 버튼(2026년)을 눌러 연도 화면으로
      const yearBtn = [...document.querySelectorAll('button')].find(b => visible(b) && /^\d{4}년?$/.test(textOf(b)));
      const years = cs.map(c => c.title).filter(t => /^\d{4}$/.test(t)).map(Number);
      if (!years.length) { if (yearBtn) { fireAt0(yearBtn); await sleep(350); continue; } break; }
      // 10년 단위 이동: 머리글의 글자 없는 버튼 중 앞쪽 = 이전, 뒤쪽 = 다음
      const panel = cs[0].closest('[tabindex="-1"]') || cs[0].closest('table').parentElement.parentElement;
      const navs = [...panel.querySelectorAll('button')].filter(b => visible(b) && !textOf(b));
      const nav = +y < Math.min(...years) ? navs[0] : navs[navs.length - 1];
      if (!nav) break; fireAt0(nav); await sleep(300);
    }
    const got = (inp.value || '').replace(/\D/g, '');
    return got.startsWith(y + m);
  }

  PF.add('calendar', {
    maskBox, typeIntoMask, CAL_FIELDS, calIcon, calendarInputs, pickCalendar, pickTitleCalendar
  });
})(window.PubFillEngine);
