// 칸 읽기: 칸 설명, 구역, 지문, 저장된 연결, 제외할 칸, 칸의 상태
(PF => {
  if (PF.has('read')) return;
  const {
    textOf, norm, state, visible, LISTS, scalarField
  } = PF;

  const READONLY_OK = new Set(['zip', 'address1', 'address2']);

  // ---------- 칸 옆 글자(설명) 찾기 ----------
  function cellText(cell) {
    // 칸 안의 입력 요소·선택지 글자는 빼고 순수 제목 글자만
    const c = cell.cloneNode(true);
    c.querySelectorAll('input,select,textarea,option,button,script,style').forEach(n => n.remove());
    return textOf(c);
  }

  // 버튼형 선택지처럼 칸 옆에 글자가 없을 때: 위쪽 조상들의 바로 앞 제목 글자
  function groupTitle(el, maxLen = 20) {
    let node = el, depth = 0;
    while (node && node !== document.body && depth < 6) {
      let p = node.previousElementSibling, hop = 0;
      while (p && hop < 3) {
        if (!p.querySelector('input,select,textarea,button')) { const t = cellText(p).replace(/[\[\]\u200b-\u200d\ufeff]/g, '').trim(); if (t && norm(t) && t.length <= maxLen) return t; }
        p = p.previousElementSibling; hop++;
      }
      node = node.parentElement; depth++;
    }
    return '';
  }

  function precedingText(el) {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    w.currentNode = el;
    for (let i = 0; i < 20; i++) {
      const n = w.previousNode();
      if (!n) break;
      const pe = n.parentElement;
      if (!pe || pe.closest('script,style,option,button,select,textarea')) continue;
      const t = n.textContent.replace(/[\u200b-\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim();
      if (t && t.length <= 30 && !/^[*:·\-]+$/.test(t) && norm(t)) return t;
    }
    return '';
  }
  function getVisualSnapshot() {
    const now = Date.now();
    if (state.visCache && now - state.visCache.ts < 200) return state.visCache;
    const labels = [];
    for (const n of document.querySelectorAll('label,span,div,p,th,dt,strong,b,h1,h2,h3,h4,h5,legend')) {
      if (!visible(n) || n.querySelector('input,select,textarea,button')) continue;
      if (n.closest('[role="radio"],[role="radiogroup"],[class*="radiobutton"],[class*="checkbox"]')) continue;
      const t = textOf(n);
      if (!t || t.length > 25 || !/[가-힣a-zA-Z]/.test(t)) continue;
      if (/^※|가능합니다|입력하세요|선택하세요|선택해주세요|^[-–—\s]*선택[-–—\s]*$/.test(t)) continue;
      let hasSameChild = false;
      for (const c of n.children) if (visible(c) && textOf(c) === t) { hasSameChild = true; break; }
      if (hasSameChild) continue;
      const r = n.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      labels.push({ el: n, text: t, r });
    }
    const inputs = [...document.querySelectorAll('input,select,textarea')]
      .filter(i => i.type !== 'hidden' && visible(i))
      .map(i => ({ el: i, r: i.getBoundingClientRect() }));
    state.visCache = { ts: now, labels, inputs };
    return state.visCache;
  }
  function visualLabel(el) {
    if (!el || el.type === 'radio' || el.type === 'checkbox' || !visible(el)) return '';
    const r = el.getBoundingClientRect();
    if (r.width <= 0 && r.height <= 0) return '';
    const { labels, inputs } = getVisualSnapshot();
    const blockedH = (x1, x2, y1, y2) => inputs.some(o => o.el !== el && o.r.right > x1 + 2 && o.r.left < x2 - 2 && o.r.bottom > y1 && o.r.top < y2);
    const blockedV = (y1, y2, x1, x2) => inputs.some(o => o.el !== el && o.r.bottom > y1 + 2 && o.r.top < y2 - 2 && o.r.right > x1 && o.r.left < x2);
    // 1순위: 바로 왼쪽 같은 줄
    let bestL = null, distL = Infinity;
    for (const lb of labels) {
      if (lb.el === el || lb.el.contains(el)) continue;
      const ly = (lb.r.top + lb.r.bottom) / 2;
      if (ly < r.top - 10 || ly > r.bottom + 10) continue;
      if (lb.r.right > r.left + 8) continue;
      const gap = Math.max(0, r.left - lb.r.right);
      if (gap > 180 || gap >= distL) continue;
      if (blockedH(lb.r.right, r.left, Math.min(r.top, lb.r.top), Math.max(r.bottom, lb.r.bottom))) continue;
      bestL = lb.text; distL = gap;
    }
    if (bestL) return bestL;
    // 2순위: 바로 위쪽 같은 열 (입력칸 왼쪽 끝과 정렬된 라벨만 — 옆 열의 라벨 오탐 방지)
    let bestT = null, distT = Infinity;
    for (const lb of labels) {
      if (lb.el === el || lb.el.contains(el)) continue;
      if (lb.r.bottom > r.top + 8) continue;
      const gap = Math.max(0, r.top - lb.r.bottom);
      if (gap > 48 || gap >= distT) continue;
      if (Math.abs(lb.r.left - r.left) > 30) continue;
      if (blockedV(lb.r.bottom, r.top, Math.min(r.left, lb.r.left), Math.max(r.right, lb.r.right))) continue;
      bestT = lb.text; distT = gap;
    }
    return bestT || '';
  }

  function describe(el) {
    const parts = [];
    if (el.id) {
      const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (l && el.type !== 'radio' && el.type !== 'checkbox') parts.push(textOf(l));
    }
    const wrap = el.closest('label');
    if (wrap && el.type !== 'radio' && el.type !== 'checkbox') parts.push(cellText(wrap));
    if (el.getAttribute('aria-label')) parts.push(el.getAttribute('aria-label'));
    const lb = el.getAttribute('aria-labelledby');
    if (lb) lb.split(/\s+/).forEach(id => { const n = document.getElementById(id); if (n) parts.push(textOf(n)); });
    if (el.title) parts.push(el.title);
    // 구글 설문: 칸 이름이 '날짜'뿐이면 질문 제목(heading)을 붙임
    const gq = el.closest('[role="listitem"]');
    if (gq) { const h = gq.querySelector('[role="heading"]'); if (h) parts.unshift(textOf(h)); }

    // 표: 같은 줄 앞쪽 제목칸(th) + 같은 열 머리글
    const td = el.closest('td');
    if (td) {
      let p = td.previousElementSibling;
      while (p) {
        if (p.tagName === 'TH' || (!p.querySelector('input,select,textarea') && textOf(p).length < 30)) { parts.push(cellText(p)); break; }
        p = p.previousElementSibling;
      }
      const table = td.closest('table');
      const tr = td.parentElement;
      if (table && tr) {
        const idx = colIndex(td);
        const headRow = table.querySelector('thead tr') || [...table.rows].find(r => r !== tr && r.querySelector('th') && !r.querySelector('input,select,textarea'));
        if (headRow) {
          const h = cellAtCol(headRow, idx);
          if (h) parts.push(cellText(h));
        }
      }
    }
    const th = el.closest('th');
    if (th) parts.push(cellText(th));
    // 정의 목록
    const dd = el.closest('dd');
    if (dd && dd.previousElementSibling && dd.previousElementSibling.tagName === 'DT') parts.push(textOf(dd.previousElementSibling));
    // 바로 앞 글자 조각 ("입대일 <input>")
    let tn = el.previousSibling;
    while (tn && tn.nodeType === 3 && !tn.textContent.trim()) tn = tn.previousSibling;
    if (tn && tn.nodeType === 3) { const t = tn.textContent.trim().split(/[~\n]/).pop().trim(); if (t && t.length < 20) parts.push(t); }
    // 바로 앞 글자 (span, strong, p 등)
    let prev = el.previousElementSibling, hop = 0;
    while (prev && hop < 3) {
      if (!prev.matches('input,select,textarea,button,br')) { const t = cellText(prev); if (t && t.length < 30) { parts.push(t); break; } }
      prev = prev.previousElementSibling; hop++;
    }
    if (!parts.join('').trim() && el.parentElement) {
      // 부모 묶음(div.row 등)의 제목
      const box = el.parentElement.closest('div,li,p,fieldset');
      if (box) { const t = cellText(box); if (t.length < 40) parts.push(t); }
    }
    // 명시적 이름표가 없거나 안내성 title만 있을 때: 화면 좌표상 바로 왼쪽·위쪽 이름표를 DOM 순서(groupTitle/precedingText)보다 먼저 확인
    const onlyTitle = parts.length === 1 && el.title && parts[0] === el.title;
    if (!parts.join('').trim() || onlyTitle) { const vl = visualLabel(el); if (vl) parts.unshift(vl); }
    // 이름표가 입력칸 부모의 형제로 따로 있는 구조(MUI 등)
    if (!parts.join('').trim()) { const g = groupTitle(el, 30); if (g) parts.push(g); }
    // 마지막 수단: 문서 순서상 바로 앞에 있는 글자
    if (!parts.join('').trim()) { const t = precedingText(el); if (t) parts.push(t); }
    if (el.placeholder) parts.push(el.placeholder);
    if (el.type === 'radio') { const g = groupTitle(el.closest('label') || el); if (g) parts.push(g); }
    return parts.filter(Boolean).join(' | ');
  }

  function colIndex(cell) {
    let i = 0, c = cell.parentElement.firstElementChild;
    while (c && c !== cell) { i += c.colSpan || 1; c = c.nextElementSibling; }
    return i;
  }
  function cellAtCol(row, idx) {
    let i = 0;
    for (const c of row.children) { const span = c.colSpan || 1; if (idx >= i && idx < i + span) return c; i += span; }
    return null;
  }

  // ---------- 화면 구역(학력·자격증 등) 찾기 ----------
  const HEAD_SEL = 'h1,h2,h3,h4,h5,h6,caption,legend,strong,b,dt,[role="heading"],[class*="tit"],[class*="Tit"],[class*="head"],[class*="subject"]';
  function listForHeading(t) {
    const n = norm(t);
    if (!n || n.length > 30) return undefined;
    // 공고 제목('… 경력 모집', '[○○그룹] 신입 채용')은 구역 제목이 아님 → 구역 해제
    if (/모집|채용|공고|^\[/.test(n)) return null;
    for (const l of LISTS) if (l.section.some(k => n.includes(norm(k)))) return l.key;
    return null; // 다른 제목(인적사항 등)이 나오면 구역 해제
  }
  function sectionMap(controls) {
    const map = new Map();
    const set = new Set(controls);
    let cur = null;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
    let node = walker.currentNode;
    while (node) {
      if (set.has(node)) map.set(node, cur);
      else if (node.matches && node.matches(HEAD_SEL) && !node.querySelector('input,select,textarea')) {
        const k = listForHeading(textOf(node));
        if (k !== undefined) cur = k;
      }
      node = walker.nextNode();
    }
    return map;
  }

  // 값은 읽지 않고, 칸의 속성·설명·구역·화면 순서만으로 안정적인 식별값을 만듭니다.
  function identityBase(el, label, section) {
    const radio = el.type === 'radio';
    const fieldLabel = radio
      ? (el.name ? '' : (groupTitle(el.closest('label') || el, 160) || label))
      : label;
    return JSON.stringify([
      radio ? 'radio-group' : (el.getAttribute('role') || el.tagName.toLowerCase()),
      radio ? 'radio' : (el.type || ''),
      el.name || '',
      radio ? '' : (el.id || ''),
      norm(fieldLabel),
      section || ''
    ]);
  }
  function fingerprintIndex(els, labelOf, sectionOf) {
    const counts = new Map(), result = new Map();
    for (const el of els) {
      const base = identityBase(el, labelOf(el), sectionOf(el));
      // 라디오 선택지 여러 개는 하나의 질문 칸으로 취급합니다.
      let ordinal = counts.get(base) || 0;
      if (el.type === 'radio') {
        if (result.has(el.name + '\u0000' + base)) {
          result.set(el, result.get(el.name + '\u0000' + base));
          continue;
        }
        const fp = JSON.stringify([base, ordinal]);
        result.set(el.name + '\u0000' + base, fp);
        for (const r of els) if (r.type === 'radio' && identityBase(r, labelOf(r), sectionOf(r)) === base) result.set(r, fp);
        counts.set(base, ordinal + 1);
      } else {
        result.set(el, JSON.stringify([base, ordinal]));
        counts.set(base, ordinal + 1);
      }
    }
    return result;
  }
  function mappedField(path) {
    if (typeof path !== 'string') return null;
    const bits = path.split('.');
    if (bits.length === 1) {
      const field = scalarField(bits[0]);
      return field ? { list: null, field } : null;
    }
    if (bits.length === 2) {
      const list = LISTS.find(l => l.key === bits[0]);
      const field = list && list.fields.find(f => f.key === bits[1]);
      return field ? { list: list.key, field } : null;
    }
    return null;
  }
  function mappingFor(fp, fieldMappings) {
    const path = fp && fieldMappings && fieldMappings[fp];
    return mappedField(path);
  }
  // 사용자가 '이 칸은 건너뛰기'로 알려 준 칸
  const isUserSkip = (fp, fieldMappings) => !!(fp && fieldMappings && fieldMappings[fp] === '__skip__');
  // 알려 주기로도 절대 채우지 않는 칸 (주민번호·비밀번호·인증번호 등)
  // 내 정보에 값이 없는 칸(사이트 비밀번호·문자 인증번호)은 다른 값이 잘못 들어가지 않게 뺌. 주민등록번호처럼 내 정보에 있는 값은 민감해도 채움(원칙: AGENTS.md 1장)
  const HARD_SKIP = ['인증번호', '비밀번호', 'password', 'captcha', '보안문자', 'verification code', 'verify code', 'security code', 'one-time code', 'one time code', '인증코드'];
  // 확인 창 자동 누르기에서 절대 누르지 않는 문구(제출·최종·접수·삭제·결제 등). 주소 '저장하시겠습니까' 확인만 누름
  const CONFIRM_DANGER = /제출|최종|접수|지원하시|지원 하시|삭제|결제|탈퇴|로그아웃|취소하시|발송|전송/;
  // '주민등록 상 생년월일'(선문대)처럼 주민등록번호가 아니라 생년월일을 묻는 칸은 예외. 번호·뒷자리를 묻는 칸은 계속 제외
  const rrnBirthOnly = d => /생년월일|dateofbirth|birthdate/.test(d) && !/번호|뒷자리|뒤\s*\d|back/.test(d.replace(/주민등록(상)?/g, ''));
  const isHardSkip = desc => { const d = norm(desc); return HARD_SKIP.some(k => d.includes(norm(k)) && !(norm(k) === '주민등록' && rrnBirthOnly(d))); };
  // 칸 자체가 '내 정보에 값이 없는 칸'(사이트 비밀번호·인증번호)임을 말해 주는 표시(비밀번호 형식, name·id 단어, 칸 안 안내글).
  // 주변 글자는 엉뚱하게 잡힐 수 있어(연성대 전화 칸 옆 '비밀번호') 칸 자신의 속성만 보며, 어떤 인식 규칙보다 먼저 적용함
  const SENSITIVE_TOKENS = new Set(['otp', 'pw', 'pwd', 'passwd', 'password', 'captcha', 'authno', 'authnum', 'authcode', 'certkey']);
  const SENSITIVE_PAIRS = /\b(auth (no|num|number|code)|verify (no|code|num)|verification (code|number)|sms (code|auth)|security code|one time)\b/;
  function isSensitiveEl(el) {
    if (!el || !el.getAttribute) return false;
    if (el.type === 'password') return true;
    // autocomplete 표시는 판단에 쓰지 않음: 브라우저 자동완성을 막으려고 일반 휴대전화 칸에도 one-time-code를 붙이는 사이트가 있음(국립중앙의료원 recruiter)
    const words = [el.name || '', el.id || ''].map(s => s.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()).join(' ');
    if (words.split(/[^a-z0-9]+/).some(w => SENSITIVE_TOKENS.has(w)) || SENSITIVE_PAIRS.test(words.replace(/[^a-z0-9]+/g, ' '))) return true;
    const own = [el.placeholder || '', el.getAttribute('aria-label') || ''].join(' ');
    return isHardSkip(own) || /verification code|verify code|security code|one[- ]time (pass)?code|\botp\b/i.test(own);
  };
  // 버튼형 목록·버튼 묶음 지문 (값이 아니라 칸 모양으로만 만듦)
  const fpDropdown = btn => JSON.stringify(['dropdown', norm(textOf(btn)).slice(0, 40), norm(groupTitle(btn, 30))]);
  const fpButtons = (p, bs) => JSON.stringify(['buttons', bs.map(b => norm(textOf(b))).join('/'), norm(groupTitle(p))]);
  // eXria 목록 칸: 글자 칸(cbbXxx_text) + 버튼(cbbXxx_btn). 버튼을 눌러 목록을 띄우고 같은 글자 항목을 누름
  const xriaComboBtn = el => { const m = (el.id || '').match(/^(.+)_text$/); const b = m && document.getElementById(m[1] + '_btn'); return b && (b.type === 'button' || b.tagName === 'BUTTON') ? b : null; };
  // React 선택 목록 입력칸(react-select). 이미 고른 값이 있으면 빈 칸으로 보지 않음
  const isReactSelect = el => el.tagName === 'INPUT' && el.getAttribute('role') === 'combobox' && !!el.closest('[class*="select__control"], [class*="-control"]') && !el.closest('[data-scope]');
  // Ashby Location처럼 글자를 넣으면 목록(role=option)이 뜨고 그중 하나를 눌러야 저장되는 칸
  const isSearchCombo = el => el.tagName === 'INPUT' && el.getAttribute('role') === 'combobox' && !!el.closest('[data-field-path="_systemfield_location"]');
  const rsChosen = el => { const c = el.closest('[class*="select__control"], [class*="-control"]'); return !!(c && c.querySelector('[class*="single-value"], [class*="singleValue"], [class*="multi-value"]')); };
  function isEmpty(el) {
    if (el.tagName === 'SELECT') return el.selectedIndex <= 0 || el.value === '';
    if (isReactSelect(el)) return !rsChosen(el);
    // 입력 틀 칸(eXbuilder cl-maskeditor 등): 빈 상태에서도 '___-____-____'처럼 틀 글자가 값으로 들어 있음
    if (el.value && /_/.test(el.value) && /^[_\s\-./:()]+$/.test(el.value)) return true;
    return !el.value;
  }
  // 화면 안내에 '- 없이 숫자만 입력'(연성대)처럼 적혀 있으면 전화번호를 숫자만 넣음
  function digitsOnlyNote(el) {
    const doc = el.ownerDocument; if (doc.__pubDigitsOnly === undefined) doc.__pubDigitsOnly = /(-|하이픈|대시)\s*(없이|빼고|제외)|숫자만\s*(입력|넣)/.test((doc.body && doc.body.innerText) || '');
    return doc.__pubDigitsOnly;
  }

  function radioLabelEl(r) {
    return (r.id && document.querySelector(`label[for="${CSS.escape(r.id)}"]`)) || r.closest('label');
  }
  function radioLabel(r) {
    const lab = r.id ? document.querySelector(`label[for="${CSS.escape(r.id)}"]`) : null;
    const t = lab ? textOf(lab) : (r.closest('label') ? textOf(r.closest('label')) : (r.nextSibling ? (r.nextSibling.textContent || '').trim() : ''));
    return norm(t) || norm(r.value);
  }

  // 값을 뺀 칸 구조(칸 목록 복사용): 칸 태그·속성(값·선택 표시·스타일 제외, 값과 같은 글자인 속성 제외), 목록 보기 글자,
  // 위쪽 상자 모양(태그·클래스만, 글자 없음), 옆 버튼 글자. 칸 주변 본문 글자는 개인정보가 섞일 수 있어 담지 않음
  function fieldShape(el) {
    const val = String(el.value || '');
    const skipAttr = n => /^(value|checked|selected|style|data-value|data-pubfill.*)$/i.test(n);
    const attrs = el2 => [...el2.attributes].filter(a => !skipAttr(a.name) && !(val && a.value === val)).map(a => a.value === '' ? a.name : `${a.name}="${a.value.slice(0, 80)}"`).join(' ');
    const r = el.getBoundingClientRect();
    let out = `<${el.tagName.toLowerCase()} ${attrs(el)}>`;
    if (r.width || r.height) out += ` | 위치:${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`;
    if (el.tagName === 'SELECT') out += ' | 보기: ' + [...el.options].slice(0, 25).map(o => o.text.trim()).join(' / ') + (el.options.length > 25 ? ` …(${el.options.length}개)` : '');
    if (el.type === 'radio' && el.name) out += ' | 보기: ' + [...document.querySelectorAll(`input[type=radio][name="${CSS.escape(el.name)}"]`)].map(r2 => textOf(radioLabelEl(r2) || r2.closest('label') || r2.parentElement).slice(0, 20)).join(' / ');
    if (el.getAttribute('role') === 'radiogroup') {
      const rs = [...el.querySelectorAll('[role="radio"]')];
      if (rs.length) out += ' | 보기: ' + rs.slice(0, 15).map(r2 => textOf(r2).slice(0, 20)).join(' / ');
    }
    if (el.getAttribute('role') === 'combobox' || /combobox/i.test(el.className || '')) {
      const kids = [...el.querySelectorAll('input,button,[role="button"]')].slice(0, 4).map(k => `<${k.tagName.toLowerCase()} ${attrs(k)}>`);
      if (kids.length) out += ' | 안쪽: ' + kids.join(' ');
    }
    const path = []; for (let e = el.parentElement, k = 0; e && k < 4 && e !== document.body; e = e.parentElement, k++) path.push(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + [...e.classList].slice(0, 3).map(c => '.' + c).join(''));
    out += ' | 위: ' + path.join(' < ');
    const box = el.closest('td,dd,li') || el.parentElement;
    const btns = box ? [...box.querySelectorAll('button,a,[role=button],input[type=button]')].map(b => (b.tagName === 'INPUT' ? b.value : textOf(b)).trim()).filter(t => t && t.length <= 15) : [];
    if (btns.length) out += ' | 옆 버튼: ' + [...new Set(btns)].slice(0, 5).join(', ');
    const hasIcon = box && [...box.querySelectorAll('svg,img')].some(visible); if (hasIcon) out += ' | 옆 아이콘 있음';
    return out.replace(/\s+/g, ' ').slice(0, 700);
  }

  // 읽기 전용 주소칸 옆에 '우편번호 검색/주소 검색' 버튼이 있으면, 사이트가 검색 창 선택만 인정하는 칸
  function needsAddrSearch(el) {
    if (!el.readOnly) return false;
    let box = el.parentElement;
    for (let k = 0; k < 4 && box; k++, box = box.parentElement) {
      const btn = [...box.querySelectorAll('button,a,input[type=button]')].find(b => /우편번호|주소\s*(검색|찾기)|검색|찾기|postcode|zip/i.test((b.innerText || b.value || '') + ' ' + (b.getAttribute('onclick') || '')));
      if (btn) return btn;
    }
    return false;
  }

  function blockName(el) {
    let box = el.parentElement;
    for (let k = 0; k < 8 && box; k++, box = box.parentElement) {
      const o = [...box.querySelectorAll('input[name],select[name]')].find(x => /highschool|college|graduate|univ/i.test(x.name));
      if (o) return o;
    }
    return el;
  }

  PF.add('read', {
    READONLY_OK, cellText, groupTitle, precedingText, getVisualSnapshot, visualLabel, describe, colIndex, cellAtCol, HEAD_SEL, listForHeading,
    sectionMap, identityBase, fingerprintIndex, mappedField, mappingFor, isUserSkip, HARD_SKIP, CONFIRM_DANGER, rrnBirthOnly, isHardSkip,
    SENSITIVE_TOKENS, SENSITIVE_PAIRS, isSensitiveEl, fpDropdown, fpButtons, xriaComboBtn, isReactSelect, isSearchCombo, rsChosen, isEmpty,
    digitsOnlyNote, radioLabelEl, radioLabel, fieldShape, needsAddrSearch, blockName
  });
})(window.PubFillEngine);
