// 주소: 화면 안 주소 입력 창(검색 → 결과 → 상세주소 → 확인). 트리니티·코스트코·그리팅형
(PF => {
  if (PF.has('address/modal')) return;
  const {
    modalAddrDone, sleep, visible, textOf, addressNorm, precedingText, CONFIRM_DANGER, nativeSet, mark, pressEnter, hasPostcodifyWidget,
    modalAddrOpener,
    emit, press, pressConfirm
  } = PF;

  async function fillModalAddress(profile, reg) {
    if (!profile.address1 || hasPostcodifyWidget()) return null;
    const opener = modalAddrOpener(reg); if (!opener) return null;
    // 여는 버튼에서 위로 올라가며 주소칸이 들어 있는 줄을 찾음(코스트코: 버튼 줄과 주소칸 줄이 따로 있음)
    const isAddrBox = i => i.type !== 'hidden' && (/주소/.test(i.placeholder || '') || /address|addr1$|^addr$/i.test(i.name || '')) && !/상세|detail|zip|post/i.test((i.placeholder || '') + ' ' + (i.name || ''));
    let row = opener.parentElement && opener.parentElement.parentElement;
    for (let e = opener.parentElement, k = 0; e && k < 4; e = e.parentElement, k++) if ([...e.querySelectorAll('input')].some(isAddrBox)) { row = e; break; }
    const addrBox = row && [...row.querySelectorAll('input')].find(isAddrBox);
    // 이미 들어 있으면 그대로. 내 정보 주소와 같은 글자면(예전 버전이 글자만 넣은 경우 등) 검색 상자로 다시 고름
    if (addrBox && addrBox.value && addressNorm(addrBox.value) !== addressNorm(profile.address1)) return null;
    // 이 확장이 검색 창으로 이미 고른 주소면(두 번째 채우기) 창을 다시 열지 않음
    // 단, 같은 줄의 우편번호 칸이 비었으면(글자만 남은 경우) 다시 고름
    const isZipBox = i => i !== addrBox && i.type !== 'hidden' && /zip|post|우편/i.test((i.name || '') + ' ' + (i.id || '') + ' ' + (i.placeholder || ''));
    let zipInRow = null; // 우편번호 칸은 주소 칸과 다른 줄에 있을 수 있어(그리팅) 주소 칸에서 위로 몇 단계까지 찾음
    for (let e = addrBox && addrBox.parentElement, k = 0; e && k < 4 && !zipInRow; e = e.parentElement, k++) zipInRow = [...e.querySelectorAll('input')].find(isZipBox) || null;
    if (addrBox && addrBox.value && modalAddrDone.get(addrBox) === addrBox.value && !(zipInRow && !zipInRow.value)) return null;
    press(opener); await sleep(600);
    const search = [...document.querySelectorAll('input')].find(i => visible(i) && /반포대|도로명|건물명|지번|삼성동/.test(i.placeholder || ''));
    if (!search) {
      // 새 창(다음 우편번호 등)을 여는 사이트: 예전처럼 읽기 전용 주소칸에 글자만 넣고 확인 요청
      // 같은 묶음의 빈 우편번호 칸(선문대 zipCd)도 함께
      if (!reg && addrBox && !addrBox.value && profile.zip && row) { const z = [...row.querySelectorAll('input')].find(i => i.type !== 'hidden' && /zip|post|우편/i.test((i.name || '') + ' ' + (i.id || '') + ' ' + (i.placeholder || '')) && !i.value); if (z) { nativeSet(z, String(profile.zip)); emit(z, new Event('input', { bubbles: true })); emit(z, new Event('change', { bubbles: true })); mark(z, true); } }
      if (!reg && addrBox && !addrBox.value) { nativeSet(addrBox, profile.address1); emit(addrBox, new Event('input', { bubbles: true })); emit(addrBox, new Event('change', { bubbles: true })); }
      return { ok: false, reason: '주소입력 창의 검색칸을 찾지 못했습니다.' };
    }
    const dialog = search.closest('[role="dialog"],[aria-modal="true"]') || (() => { let e = search; for (let k = 0; k < 8 && e.parentElement; k++) { e = e.parentElement; if (/확인|저장/.test(textOf(e)) && /취소/.test(textOf(e))) return e; } return e; })();
    nativeSet(search, profile.address1);
    emit(search, new Event('input', { bubbles: true })); emit(search, new Event('change', { bubbles: true }));
    const go = [...dialog.querySelectorAll('button')].find(b => textOf(b) === '검색');
    if (go) press(go); else pressEnter(search);
    const zip = String(profile.zip || '').replace(/\D/g, '');
    // 결과 줄에 우편번호가 없을 수 있어(트리니티항공: 주소 글자만 표시) 주소 글자로도 비교
    const nAddr = x => String(x || '').replace(/\([^)]*\)/g, '').replace(/[\s,·-]/g, '');
    const want = nAddr(profile.address1);
    // 시·도 표기가 달라도(서울 ↔ 서울특별시) 맞추도록 '도로명 + 건물번호'로도 비교
    const roadKey = x => { const m = String(x || '').replace(/\([^)]*\)/g, '').match(/([가-힣0-9]+(?:로|길))\s*(\d+(?:-\d+)?)/); return m ? m[1] + m[2] : ''; };
    const wantKey = roadKey(profile.address1);
    // 결과 한 줄 = li/tr/option/button. 그 안의 글자(도로명·지번·우편번호 칸)로 비교 (트리니티항공: ul > li > div > span+p)
    const rowElOf = e => e.closest('li,tr,[role="option"],button,a') || e;
    let hit = null, hitText = null, reason = '', seen = 0;
    // 결과 줄 후보: 주소처럼 보이는 글자(시·도 + 시·군·구로 시작)만. 창 안 안내문(예: 삼평동 633)은 제외
    const SIDO_PREFIX = /^\(?\s*(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)\S*\s+\S+/;
    // 구주소(지번) 비교: '반포동 산60-1', '을지로2가 199-15'
    const jibunKey = x => { const m = String(x || '').replace(/[()]/g, ' ').match(/([가-힣0-9]+(?:동|리|가|읍|면))\s+(산\s?\d+(?:-\d+)?|\d+(?:-\d+)?)(?![가-힣\d])/); return m ? m[1] + m[2].replace(/\s/g, '') : ''; };
    const wantJ = jibunKey(profile.address1);
    const dedupe = list => { const r = [...new Set(list)].filter(x => x !== dialog); return r.filter(x => !r.some(o => o !== x && o.contains(x))); };
    // 요소 자신의 글자(자식 태그 글자 제외). 그리팅 결과 줄: <div><span>주소</span>서울특별시 중구 …</div>, <div><span>우편번호</span>04541</div>
    const ownText = e => [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
    const tx = e => e.children.length ? ownText(e) : textOf(e);
    for (let t = 0; t < 25 && !hit; t++) {
      await sleep(200);
      // 결과 글자가 a·strong·em·label 등 어느 태그에 있어도 읽도록 끝 요소 전체에서 찾음
      const texts = [...dialog.querySelectorAll('*')].filter(e => (e.children.length === 0 || ownText(e).length >= 5) && !/^(INPUT|BUTTON|SCRIPT|STYLE|OPTION|SELECT|TEXTAREA)$/.test(e.tagName) && visible(e) && !e.contains(search) && tx(e).length >= 5 && tx(e).length <= 120);
      const allRows = dedupe(texts.filter(e => SIDO_PREFIX.test(tx(e))).map(rowElOf));
      seen = allRows.length;
      const byZip = zip ? texts.filter(e => tx(e).replace(/\D/g, '') === zip || tx(e).includes(zip)) : [];
      const byAddr = want ? texts.filter(e => { const x = nAddr(tx(e)); return x && (x.startsWith(want) || x === want || (wantKey && roadKey(tx(e)) === wantKey)); }) : [];
      let leaves = byZip.length ? byZip : byAddr;
      if (!leaves.length) { const only = [...dialog.querySelectorAll('li')].filter(l => visible(l) && /도로명|지번/.test(textOf(l))); if (only.length === 1) { const p0 = [...only[0].querySelectorAll('p,span')].find(e => e.children.length === 0 && textOf(e).length > 5); if (p0) leaves = [p0]; } }
      let rows = dedupe(leaves.map(rowElOf));
      // 같은 우편번호·도로명 후보가 여럿이면 정식 주소(시·도로 시작) 줄만 남김. 그리팅 결과에는 가게·사무실 등록 줄('수원시 장안구 송죽동 499-3번지 108호 … KR')이 섞임
      if (rows.length > 1) { const area = r => (r.parentElement && r.parentElement !== dialog) ? r.parentElement : r; const off = rows.filter(r => [area(r), ...area(r).querySelectorAll('*')].some(e => SIDO_PREFIX.test(tx(e)))); if (off.length === 1) rows = off; }
      // 신주소로 못 맞추면 구주소(지번)로 비교
      if (!rows.length && wantJ) rows = allRows.filter(r => jibunKey(textOf(r)) === wantJ);
      // 내 주소 전체로 검색했으므로 결과가 딱 한 줄이면 그 줄(결과가 다 나오도록 잠시 기다린 뒤)
      if (!rows.length && allRows.length === 1 && t >= 3) rows = allRows;
      if (rows.length === 1) { hit = rows[0]; hitText = leaves.find(e => hit.contains(e)) || texts.find(e => hit.contains(e) && SIDO_PREFIX.test(tx(e))) || hit; }
      else if (rows.length > 1) { reason = '같은 주소 후보가 ' + rows.length + '개라 직접 골라 주세요.'; if (t > 8) break; }
    }
    if (!hit) { const close = [...dialog.querySelectorAll('button')].find(b => textOf(b) === '취소'); if (close) press(close); return { ok: false, reason: reason || (seen ? '검색 결과 ' + seen + '줄 중 내 주소와 같은 줄을 찾지 못했습니다.' : '검색 결과가 나오지 않았습니다(0줄). 내 정보 주소로 검색되지 않는 형식일 수 있습니다.') }; }
    // 결과를 누르면 창 안에 '기본주소 + 상세주소 칸'이 나타나고, 상세주소를 넣어야 확인이 켜짐 (트리니티항공)
    // 창 안 상세주소 칸: 안내 글자가 placeholder가 아니라 칸 위에 겹친 글자(label)일 수 있어(코스트코) 이름·주변 글자로도 찾고,
    // 그래도 없으면 검색칸 말고 글자 칸이 하나뿐일 때 그 칸
    const detailInDialog = () => {
      const c = [...dialog.querySelectorAll('input')].filter(i => visible(i) && i !== search && !i.disabled && !i.readOnly && /^(text|search|)$/.test((i.getAttribute('type') || '').toLowerCase()));
      const lab = i => { const l = (i.id && dialog.querySelector('label[for="' + CSS.escape(i.id) + '"]')) || i.closest('label'); return (l ? textOf(l) : '') + ' ' + (precedingText(i) || '') + ' ' + ((i.parentElement && i.parentElement.previousElementSibling && textOf(i.parentElement.previousElementSibling)) || ''); };
      return c.find(i => /상세/.test(i.placeholder || '') || /detail/i.test((i.name || '') + ' ' + (i.id || ''))) || c.find(i => /상세/.test(lab(i))) || (c.length === 1 ? c[0] : null);
    };
    // 결과를 눌렀는지는 창 안 '기본주소' 옆 글자가 생겼는지로 판단 (상세주소 칸은 처음부터 있음)
    // 옆 칸에 숨은 칸(type=hidden)이 같이 있거나(코스트코), 주소가 읽기 전용 칸 안에 표시돼도 인정. 글자를 고칠 수 있는 칸이 있는 줄(상세주소 줄)은 제외
    const baseFilled = () => {
      const lab = [...dialog.querySelectorAll('p,span,div,dt,th,td,label,strong')].find(e => e.children.length === 0 && textOf(e).replace(/\s/g, '') === '기본주소'); if (!lab) return false;
      // 바로 옆 요소가 있으면 그것만, 없을 때만 한 단계 위의 다음 요소(버튼 줄은 제외)
      const sib = lab.nextElementSibling || (lab.parentElement && lab.parentElement.nextElementSibling);
      for (const _ of [0]) {
        if (!sib || sib.querySelector('button')) continue;
        const ins = (sib.tagName === 'INPUT' ? [sib] : [...sib.querySelectorAll('input')]).filter(i => i.type !== 'hidden');
        if (ins.some(i => !i.readOnly && !i.disabled)) continue;
        const v = ((textOf(sib) || '') + ' ' + ins.map(i => i.value).join(' ')).replace(/\s+/g, ' ').trim();
        if (v.length > 3 && v !== '-') return true;
      }
      return false;
    };
    const pressMouse = el => { const r = el.getBoundingClientRect(); const o = { bubbles: true, cancelable: true, view: window, button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }; for (const tp of ['pointerover', 'pointerdown', 'mousedown', 'pointerup', 'mouseup']) emit(el, new (tp.startsWith('pointer') ? PointerEvent : MouseEvent)(tp, { ...o, pointerType: 'mouse', isPrimary: true })); press(el); };
    // 결과를 누르자마자 창이 닫히는 사이트(그리팅: 상자가 문서에서 빠지거나 숨겨짐)도 고른 것으로 봄
    const closed = () => !document.body.contains(dialog) || !visible(search);
    let picked = baseFilled();
    for (const el of [hitText, hitText && hitText.parentElement, hit].filter(Boolean)) {
      if (picked) break;
      pressMouse(el);
      for (let t = 0; t < 8 && !(picked = baseFilled() || closed()); t++) await sleep(200);
    }
    const inDetail = detailInDialog();
    if (!picked && !document.body.contains(dialog)) picked = true; // 누르자마자 창이 닫히는 사이트
    if (!picked) { const close = [...dialog.querySelectorAll('button')].find(b => textOf(b) === '취소'); if (close) press(close); return { ok: false, reason: '검색 결과를 눌렀지만 기본주소가 채워지지 않았습니다.' }; }
    if (inDetail && profile.address2 && !inDetail.value) {
      inDetail.focus(); emit(inDetail, new FocusEvent('focus')); emit(inDetail, new FocusEvent('focusin', { bubbles: true }));
      emit(inDetail, new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
      nativeSet(inDetail, profile.address2);
      for (const tp of ['input', 'change']) emit(inDetail, new Event(tp, { bubbles: true }));
      emit(inDetail, new KeyboardEvent('keyup', { key: 'a', bubbles: true }));
      // 커서가 머무는 동안에만 검사하는 사이트(코스트코)를 위해 잠시 머문 뒤 나감
      await sleep(400);
      inDetail.blur(); emit(inDetail, new FocusEvent('blur')); emit(inDetail, new FocusEvent('focusout', { bubbles: true }));
      await sleep(150);
    }
    const okBtn = [...dialog.querySelectorAll('button,a')].find(b => /^(확인|저장)$/.test(textOf(b)));
    for (let t = 0; okBtn && okBtn.disabled && t < 15; t++) await sleep(200);
    if (okBtn && !okBtn.disabled) {
      press(okBtn); await sleep(500);
      // '저장하시겠습니까?' 같은 확인 창(화면 안 레이어)이 뜨면 그 창의 '확인'을 누름(코스트코)
      for (let t = 0; t < 6; t++) {
        const cf = [...document.querySelectorAll('button,a')].find(b => visible(b) && textOf(b) === '확인' && b !== okBtn && (() => { let e = b; for (let k = 0; k < 4 && e.parentElement; k++) { e = e.parentElement; if (/하시겠습니까/.test(textOf(e))) return textOf(e).length < 200 && !CONFIRM_DANGER.test(textOf(e)); } return false; })());
        if (cf) { pressConfirm(cf); await sleep(500); break; }
        await sleep(200);
      }
    }
    else if (inDetail && !profile.address2) return { ok: false, reason: '주소는 골랐습니다. 내 정보에 상세주소가 없어 확인을 누르지 않았습니다.' };
    // 지원서의 상세주소 칸
    const detail = row && [...(row.parentElement || row).querySelectorAll('input')].find(i => visible(i) && /상세|detail/i.test((i.placeholder || '') + ' ' + (i.name || '')) && !i.value && !i.disabled && !i.readOnly);
    if (detail && profile.address2) { detail.focus(); nativeSet(detail, profile.address2); emit(detail, new Event('input', { bubbles: true })); emit(detail, new Event('change', { bubbles: true })); detail.blur(); mark(detail, true); }
    const filledNow = addrBox ? !!addrBox.value : true;
    if (addrBox) mark(addrBox, filledNow);
    if (filledNow && addrBox && addrBox.value) modalAddrDone.set(addrBox, addrBox.value);
    return { ok: filledNow, reason: filledNow ? '' : '주소가 지원서 칸에 반영되지 않았습니다.' };
  }

  PF.add('address/modal', {
    fillModalAddress
  });
})(window.PubFillEngine);
