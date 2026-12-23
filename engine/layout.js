// 화면 전체를 봐야 아는 것: 칸 분석, 배치 보정, 여러 줄 항목의 줄 배정
(PF => {
  if (PF.has('layout')) return;
  const {
    state, visible, scalarField, norm, n2, textOf, LEVEL_OF, canonOf, splitGrade, radioLabelEl, sectionMap, describe, fingerprintIndex, isUserSkip,
    mappingFor, isHardSkip, isSensitiveEl, match,
    groupTitle
  } = PF;

  // 뒤 단계에서 여러 줄 항목 칸의 값: 본 단계가 정한 줄을 그대로 쓰고, 본 단계가 다루지 않은 칸만 화면 순서로 셈
  function postRowValue(x, ord, profile) {
    if (state.rowOf.has(x.el)) { const it = state.rowOf.get(x.el); return it ? it[x.m.field.key] : undefined; }
    const k = x.m.list + '.' + x.m.field.key; const n = ord[k] = (ord[k] ?? -1) + 1;
    const it = (profile[x.m.list] || [])[n]; return it && it[x.m.field.key];
  }

  // ---------- 화면 분석 ----------
  function analyze(fieldMappings = {}) {
    const all = [...document.querySelectorAll('input,select,textarea')].filter(el => {
      const ty = (el.type || '').toLowerCase();
      if (['hidden', 'password', 'file', 'submit', 'button', 'image', 'reset', 'checkbox'].includes(ty)) return false;
      if (el.disabled) return false;
      if (ty === 'radio' && !visible(el)) { const l = radioLabelEl(el); return !!(l && visible(l)); } // 모양만 입힌 숨은 라디오
      return visible(el);
    });
    const sec = sectionMap(all);
    const descs = new Map(all.map(el => [el, describe(el)]));
    const fps = fingerprintIndex(all, el => descs.get(el) || '', el => sec.get(el) || '');
    const out = all.map(el => {
      const desc = descs.get(el);
      const fp = fps.get(el);
      el.__pubfillFingerprint = fp;
      let m = match(el, desc, sec.get(el));
      let skip = !!(m && m.skip), rule = (m && m.rule) || '';
      if (isUserSkip(fp, fieldMappings)) { m = null; skip = true; rule = 'user-skip'; }
      // 주민번호·비밀번호 같은 절대 제외 칸은 연결이 있어도 채우지 않음. 그 밖의 제외('검색'·'아이디' 등)는 사용자가 알려 준 연결을 따름
      else { const mp = mappingFor(fp, fieldMappings); if (mp && !isHardSkip(desc) && !isSensitiveEl(el)) { m = mp; skip = false; rule = 'user-mapping'; } }
      // rule: 이 칸을 그렇게 판단한 규칙 id(MATCH_RULES) 또는 user-mapping·user-skip·layout-*. 칸 목록 복사의 '근거'와 결과 기록에 쓰임
      return { el, desc, section: sec.get(el) || null, m: m && !m.skip ? m : null, skip, rule };
    });
    refineByLayout(out, fieldMappings);
    return out;
  }
  // 이름표만으로는 알 수 없고 칸 배치를 봐야 아는 경우 (숭의여대 eXbuilder6 등)
  function refineByLayout(out, fieldMappings) {
    const F = k => scalarField(k);
    const mapped = x => !!mappingFor(x.el.__pubfillFingerprint, fieldMappings);
    const textIn = el => el.tagName === 'INPUT' && ['text', 'tel', ''].includes((el.type || '').toLowerCase());
    const core = d => norm(d).replace(/[()（）\[\]]/g, '');
    const R = el => el.getBoundingClientRect();
    const midY = r => (r.top + r.bottom) / 2;
    // ① 성명 세 칸: 이름표가 '한글'(국문)·'한자'·'영문'뿐인 칸들이 가까이 모여 있으면 한글 = 성명, 영문 = 영문 성명
    // 칸 이름: 한글·국문 / 한자·한문 / 영문 (칸 안 안내 글 '영문이름을 입력하세요'가 붙어도 앞 글자로 판단)
    const kindOf = x => { const c = core(x.desc); if (/^(한글|국문)$/.test(c)) return 'ko'; if (/^(한자|한문)/.test(c) || (x.m && !x.m.list && x.m.field.key === 'nameHanja')) return 'hj'; if (/^영문($|이름|성명)/.test(c) || (x.m && !x.m.list && x.m.field.key === 'nameEn')) return 'en'; return ''; };
    const trio = out.filter(x => textIn(x.el) && !mapped(x) && kindOf(x));
    for (const x of trio) {
      const k = kindOf(x), r = R(x.el);
      const others = trio.filter(y => y !== x && kindOf(y) !== k && Math.abs(midY(R(y.el)) - midY(r)) < 200).map(kindOf);
      if (!others.length) continue;
      if (k === 'ko') { x.m = { list: null, field: F('name'), score: 100 }; x.rule = 'layout-name-3'; }
      else if (k === 'en' && !x.m) { x.m = { list: null, field: F('nameEn'), score: 100 }; x.rule = 'layout-name-3'; }
      else if (k === 'hj' && !x.m && F('nameHanja')) { x.m = { list: null, field: F('nameHanja'), score: 100 }; x.rule = 'layout-name-3'; }
      if (x.m) x.skip = false;
    }
    // ② 이름표 '주소' 하나에 칸 여러 개: 같은 줄 오른쪽에 더 넓은 주소칸이 있는 좁은 칸 = 우편번호, 주소칸 바로 아랫줄 칸 = 상세주소
    const a1 = out.filter(x => x.m && !x.m.list && x.m.field.key === 'address1' && textIn(x.el) && !mapped(x));
    if (a1.length >= 2) {
      for (const x of a1) {
        const r = R(x.el);
        // 오른쪽 짝: 주소로 인식된 칸, 또는 이름표 없이 놓인 읽기 전용 칸(검색 창이 채우는 기본주소)
        const right = out.find(y => y !== x && textIn(y.el) && (a1.includes(y) || (y.el.readOnly && !y.m)) && Math.abs(midY(R(y.el)) - midY(r)) < 12 && R(y.el).left >= r.right - 2);
        if (right && r.width < R(right.el).width * 0.7) {
          x.m = { list: null, field: F('zip'), score: 100 }; x.rule = 'layout-address';
          // 기본주소가 읽기 전용이면 사이트가 검색 창으로만 주소를 받음 → 우편번호·기본주소에 글자를 넣지 않음(직접 바꾸면 경고)
          if (right.el.readOnly && !x.el.readOnly) { x.addrPopup = true; right.addrPopup = true; }
        }
      }
      for (const x of a1) {
        if (x.m.field.key !== 'address1' || x.addrPopup) continue;
        const r = R(x.el);
        const above = out.find(y => y !== x && (a1.includes(y) && y.m.field.key === 'address1' || (y.el.readOnly && !y.m)) && R(y.el).width >= r.width * 0.5 && R(y.el).bottom <= r.top + 2 && r.top - R(y.el).bottom < 40 && R(y.el).left < r.right && R(y.el).right > r.left);
        if (above) { x.m = { list: null, field: F('address2'), score: 100 }; x.rule = 'layout-address'; }
      }
    }
    // ③-0 이름표가 다른 칸에 있는 전화 3칸: 칸 사이 '-'만 이름표로 읽힌 경우(3·4·4자리 글자 칸 셋이 한 상자에 있음) 줄 제목으로 판단.
    //     줄 제목에 전화·연락처라는 말이 없으면 채우지 않고 제목만 남김(칸 목록 복사에서 보이게)
    let telRow = 0;
    for (const x of out) {
      if (x.m || x.skip || mapped(x) || !textIn(x.el) || /[가-힣a-z]/i.test(x.desc)) continue;
      const cells = [...x.el.parentElement.querySelectorAll('input')].filter(i => textIn(i) && visible(i));
      if (cells.length !== 3 || cells[0] !== x.el || ![3, 4].includes(cells[0].maxLength) || cells[1].maxLength !== 4 || cells[2].maxLength !== 4) continue;
      const items = cells.map(c => out.find(y => y.el === c)); if (items.some(y => !y || y.m || y.skip || mapped(y))) continue;
      const title = groupTitle(x.el.parentElement, 30), t = norm(title); if (!t) continue;
      items.forEach(y => { y.desc = title + ' | ' + y.desc; });
      const field = isHardSkip(t) || /추천|보호자|회사|직장|팩스|fax/.test(t) ? null : /비상|긴급/.test(t) ? F('emergencyPhone') : /휴대|핸드폰|이동전화|mobile/.test(t) ? F('phone') : /자택|집전화|유선|일반전화/.test(t) ? F('tel')
        : /전화|연락처|^tel/.test(t) ? { key: 'anyPhone', label: '전화번호', type: 'phone', derived: true } : null;
      if (field) { const gid = 'telrow' + (++telRow); items.forEach(y => { y.m = { list: null, field, score: 95 }; y.rule = 'phone-trio'; y.layoutGroup = gid; }); }
    }
    // ③ 나뉜 전화번호 3칸: 같은 줄 오른쪽에 이어지는 미인식 칸(이름표 없거나 '-' 구분자) 1-2개를 같은 phone/tel 항목·같은 그룹으로 묶음(넓은 그리드·중첩 컨테이너 모두 대응)
    let pgSeq = 0;
    const byLeft = [...out].filter(y => textIn(y.el) && !y.el.readOnly).sort((a, b) => R(a.el).left - R(b.el).left);
    for (const x of out) {
      const parts = !x.m || x.m.list ? 0 : (['phone', 'tel'].includes(x.m.field.key) ? 3 : x.m.field.type === 'rrn' ? 2 : 0); // 나뉜 칸 수: 전화 3, 주민등록번호 2(앞 6자리·뒤 7자리)
      if (!parts || !textIn(x.el) || mapped(x) || x.layoutGroup) continue;
      let curR = R(x.el);
      if (curR.width <= 0 || curR.width > 500) continue;
      const chain = [x];
      for (let step = 0; step < parts - 1; step++) {
        const next = byLeft.find(y => y !== x && !y.m && !y.skip && !mapped(y) && !y.layoutGroup && Math.abs(midY(R(y.el)) - midY(curR)) < 18 && R(y.el).left >= curR.right - 2 && R(y.el).left - curR.right <= 160 && R(y.el).width > 0 && R(y.el).width <= 500 && (!core(y.desc) || /^[-–—\s]*$/.test(y.desc) || R(y.el).left - curR.right <= 100));
        if (!next) break;
        next.m = { list: null, field: x.m.field, score: 95 }; next.rule = 'layout-split';
        chain.push(next);
        curR = R(next.el);
      }
      if (chain.length >= 2) { const gid = 'pg' + (++pgSeq); chain.forEach(c => { c.layoutGroup = gid; }); }
    }
  }
  // ---------- 학교 묶음 ----------
  // '학교명을 검색해주세요' 칸(치면 목록이 뜸)이 있는 화면: 그 칸을 하나만 품는 가장 큰 상자가 학교 하나의 묶음.
  // 화면에 놓인 순서가 아니라 묶음 안의 보기로 고등학교·대학교를 알아내 내 학력의 맞는 줄을 씀
  const isSchoolBox = i => i.type === 'text' && visible(i) && /학교명?을?검색/.test(norm(i.placeholder || '')) && !/enter|엔터/i.test(i.placeholder || '');
  function schoolBlocks() {
    const inputs = [...document.querySelectorAll('input')].filter(isSchoolBox), seen = {};
    return inputs.map(input => {
      let box = input.parentElement;
      while (box.parentElement && box.parentElement !== document.body && inputs.filter(i => box.parentElement.contains(i)).length === 1) box = box.parentElement;
      const t = [...box.querySelectorAll('button,[role="radio"],label')].map(b => norm(textOf(b)));
      const kind = t.some(x => /^(석사|박사)/.test(x)) ? '대학원' : t.some(x => /^(학사|전문학사|본교|분교|편입|편입학)$/.test(x)) ? '대학' : t.includes('검정고시') ? '고등' : '';
      const n = seen[kind] = (seen[kind] ?? -1) + 1;
      return { input, box, kind, n };
    });
  }
  // 칸이 들어 있는 학교 묶음에 맞는 내 학력 한 줄. 학교 묶음이 아니면 undefined, 묶음인데 맞는 줄이 없으면 null
  function schoolItem(el, profile) {
    const b = schoolBlocks().find(x => x.box.contains(el)); if (!b || !b.kind) return undefined;
    const level = it => { const l = it.level || ''; return /고등/.test(l) ? '고등' : /대학원/.test(l) ? '대학원' : /대학/.test(l) ? '대학' : ''; };
    return (profile.education || []).filter(it => level(it) === b.kind)[b.n] || null;
  }

  function eduItemByAttr(el, arr) {
    const a = ((el.name || '') + ' ' + (el.id || '')).toLowerCase();
    const idx = +((a.match(/\[(\d+)\]|\.(\d+)\./) || []).slice(1).find(x => x != null) || 0);
    let pool = null;
    if (/high/.test(a)) pool = arr.filter(x => /고등/.test(LEVEL_OF(x)));
    // 한국 사이트 줄임말: cllg = 전문대학, unvs = 대학교 (둘이 따로 있는 화면)
    else if (/cllg/.test(a)) pool = arr.filter(x => LEVEL_OF(x) === '전문대학');
    else if (/unvs/.test(a)) pool = arr.filter(x => LEVEL_OF(x) === '대학교');
    else if (/graduate|master|doctor|grad_?school/.test(a)) pool = arr.filter(x => /대학원/.test(LEVEL_OF(x)));
    else if (/college|univ/.test(a)) pool = arr.filter(x => /^(대학교|전문대학)$/.test(LEVEL_OF(x)));
    return pool ? (pool[idx] || null) : undefined; // undefined = 판단 불가(순서대로)
  }
  // Greenhouse 학력 구역(school--0, degree--0 …): 해외 지원서는 첫 칸에 최종 학력을 적으므로 졸업일이 늦은 학교부터 넣음
  function ghEduItem(el, arr) {
    const m = ((el && el.id) || '').match(/^(school|degree|discipline|(start|end)-(month|year))--(\d+)$/);
    if (!m) return undefined;
    const sorted = [...arr].sort((a, b) => String((b && (b.end || b.start)) || '').localeCompare(String((a && (a.end || a.start)) || '')));
    return sorted[+m[4]] || null;
  }

  // 자격증·어학 줄: 사용자가 그 줄의 이름 칸(검색형)에서 고른 자격증을 내 정보에서 찾아 그 값으로 채움
  const NAME_KW = { certificates: /자격증명|자격명|자격종류|면허명|자격증검색|(^|\|)(\d+번째)?자격증(\||$)|lcns_?nm|credential|cert\w*name|licen\w*name/i, languages: /시험명|시험종류|어학시험|시험검색|testname|test_?nm/i };
  function rowNameInputs(list) {
    state.rowNameEls = state.rowNameEls || {};
    if (!state.rowNameEls[list]) state.rowNameEls[list] = [...document.querySelectorAll('input[type="text"],input[type="search"],input:not([type])')].filter(i => visible(i) && (NAME_KW[list].test(i.name || '') || NAME_KW[list].test(norm(describe(i)))));
    return state.rowNameEls[list];
  }
  function rowItem(el, list, arr, requireCertificateName = false) {
    const names = rowNameInputs(list);
    if (!names.length) return requireCertificateName && list === 'certificates' ? null : undefined;
    const nm = el.name || '';
    let ne = nm.includes('.') ? names.find(i => (i.name || '').includes('.') && i.name.slice(0, i.name.lastIndexOf('.')) === nm.slice(0, nm.lastIndexOf('.'))) : null;
    let rowBox = null;
    if (!ne) for (let a = el.parentElement, k = 0; a && k < 8; a = a.parentElement, k++) {
      const c = names.filter(i => a.contains(i));
      if (a.contains(el) && c.length === 1) { ne = c[0]; rowBox = a; break; }
      if (c.length > 1) break;
    }
    if (!ne || (ne === el && !(requireCertificateName && list === 'certificates'))) {
      if (requireCertificateName && list === 'certificates') return null; // 자격증명 칸을 찾지 못하면 첫 자격증으로 대체하지 않음
      const hasSearchName = names.some(i => i.type === 'search' || /검색|search/i.test(describe(i) + i.placeholder));
      return hasSearchName ? null : undefined; // 검색형 이름칸을 찾지 못한 경우만 첫 항목 대체를 막음
    }
    if (!rowBox) for (let a = el.parentElement, k = 0; a && k < 8; a = a.parentElement, k++) {
      if (a.contains(ne)) { rowBox = a; break; }
    }
    const key = list === 'certificates' ? 'name' : 'test';
    const itemFor = v => {
      const want = canonOf(v) || n2(v), wg = splitGrade(v).grade;
      const same = arr.filter(it => (canonOf(it[key]) || n2(it[key])) === want);
      return same.find(it => wg && (it.grade || splitGrade(it[key]).grade) === wg) || same[0] || null;
    };
    const v = (ne.value || '').trim();
    if (v) return itemFor(v);
    // 검색 선택형 UI는 선택 뒤 검색 input이 비워지고, 선택된 자격명은 chip/버튼 텍스트로만 남을 수 있습니다.
    if (rowBox) {
      const rowText = n2(textOf(rowBox));
      const selected = arr.find(it => {
        const raw = it[key] || '', base = splitGrade(raw).base;
        return [raw, base, canonOf(raw)].some(s => { const q = n2(s); return q && rowText.includes(q); });
      });
      if (selected) return selected;
    }
    if (requireCertificateName && list === 'certificates') return null; // 빈 자격증명 줄은 사용자가 입력할 때까지 비워 둠
    // 자격증명을 검색 팝업으로만 고르는 칸(읽기 전용)은 확장이 채울 수 없음 → 고르기 전에는 그 줄의 취득일·발급기관도 비워 둠(사용자 결정 2026-12-23)
    if (list === 'certificates' && ne.readOnly) return null;
    return /검색|search/i.test(describe(ne) + ne.placeholder) ? null : undefined;
  }

  PF.add('layout', {
    schoolBlocks, schoolItem, postRowValue, analyze, refineByLayout, eduItemByAttr, ghEduItem, NAME_KW, rowNameInputs, rowItem
  });
})(window.PubFillEngine);
