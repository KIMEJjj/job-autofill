// 주소: 우편번호 칸 옆 버튼으로 여는 화면 안 검색 창
(PF => {
  if (PF.has('address/popup')) return;
  const {
    siteHas, addrOpenFailed, visible, textOf, norm, sleep, groupTitle, sendFocus, nativeSet, sendBlur, pressEnter,
    emit
  } = PF;

  // ---------- 페이지 안에 뜨는 "주소입력" 창 (검색 → 우편번호 같은 결과 선택 → 확인) ----------
  // 화면 안 주소 검색 창을 쓰는 사이트: recruiter.co.kr(트리니티항공·코스트코) 또는 검색 창이 페이지에 미리 들어 있음
  const inPageAddrSearch = () => siteHas('in-page-address-search') || [...document.querySelectorAll('input')].some(i => /반포대|도로명|건물명|지번|삼성동/.test(i.placeholder || ''));
  function modalAddrOpener(reg) {
    // 트리니티항공 '주소입력', 코스트코(recruiter 예전 화면) '우편번호'
    const btns = [...document.querySelectorAll('button,a,input[type=button]')].filter(b => visible(b) && /^(주소\s?입력|주소\s?찾기|주소\s?검색|우편번호(\s?(찾기|검색))?)$/.test(b.tagName === 'INPUT' ? (b.value || '').trim() : textOf(b)));
    // '우편번호'는 새 창(다음 우편번호 등)을 여는 사이트가 많아, recruiter 사이트이거나 화면 안 검색 창이 미리 들어 있을 때만 사용
    const okBtn = b => !/^우편번호/.test(b.tagName === 'INPUT' ? (b.value || '').trim() : textOf(b)) || inPageAddrSearch();
    // 현주소 줄을 우선 (주민등록지 줄은 건너뜀)
    // reg: 주민등록지 묶음의 버튼(그리팅 '주민등록지' 제목 아래 '주소 찾기'). 이름이 사이트마다 달라 함께 봄
    // 주민등록 쪽: 주민등록지·주민등록상 주소·등본상 주소·영구주소 / 현주소 쪽: 현주소·실거주지·현거주지·실제 거주지·현재 주소·거주지·주소
    const REG = /주민등록|등본|영구주소|permanentaddress/, CUR = /현주소|실거주|현거주|실제거주|현재주소|거주지|주소/;
    const gt = b => norm(groupTitle(b, 20));
    if (reg) return btns.filter(okBtn).find(b => REG.test(gt(b))) || null;
    return btns.filter(okBtn).find(b => CUR.test(gt(b)) && !REG.test(gt(b))) || null;
  }
  // ---------- 우편번호 칸 옆 돋보기 버튼으로 여는 화면 안 주소 검색 창 (숭의여대 eXbuilder6 '주소검색팝업') ----------
  // 창: 검색어 칸 + '조회' → 결과 표(줄마다 우편번호·도로명주소) → 줄을 누르면 창 안 상세주소 칸 → '주소입력'이 본문 우편번호·주소·상세주소를 채움.
  // 사이트 자체 검색 창에 주소 검색어만 넣음(KLI Postcodify와 같은 범위). 우편번호·도로명이 정확히 한 줄과 맞을 때만 고름
  async function fillPopupAddress(zipEl, profile, directOpener, secondPass = false) {
    if (!profile.address1) return null;
    const R = e => e.getBoundingClientRect();
    const btnLike = e => e.matches('button,[role="button"],a,[class*="btn"],[class*="button"]') && visible(e) && !e.querySelector('input');
    // 여는 버튼: 직접 넘긴 버튼(directOpener) 또는 우편번호 칸 오른쪽 가까이(같은 줄, 60px 안)의 버튼
    let opener = directOpener || null;
    if (!opener && zipEl) {
      const zr = R(zipEl);
      for (let box = zipEl.parentElement, k = 0; box && k < 4 && !opener; box = box.parentElement, k++) {
        opener = [...box.querySelectorAll('*')].filter(btnLike).find(b => { const r = R(b); return Math.abs((r.top + r.bottom) / 2 - (zr.top + zr.bottom) / 2) < 14 && r.left >= zr.left + zr.width * 0.5 && r.left - zr.right < 60 && !/제출|저장|삭제|취소/.test(textOf(b)); }) || null;
      }
    }
    if (!opener) return { ok: false, reason: '우편번호 검색 버튼을 찾지 못했습니다.' };
    if (secondPass && addrOpenFailed.has(opener)) return { ok: false, reason: addrOpenFailed.get(opener) };
    addrOpenFailed.delete(opener);
    const dlgSel = '[role="dialog"],[class*="dialog"],[class*="modal"],[class*="popup"],[class*="layer"]';
    const before = new Set([...document.querySelectorAll(dlgSel)].filter(visible));
    const pressMouse = el => { const r = R(el); for (const tp of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) emit(el, new (tp.startsWith('pointer') ? PointerEvent : MouseEvent)(tp, { bubbles: true, cancelable: true, view: window, button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerType: 'mouse', isPrimary: true })); };
    const editable = i => visible(i) && !i.disabled && !i.readOnly && /^(text|search|)$/.test((i.getAttribute('type') || '').toLowerCase());
    pressMouse(opener);
    let dialog = null;
    for (let t = 0; t < 20 && !dialog; t++) {
      await sleep(150);
      const cands = [...document.querySelectorAll(dlgSel)].filter(d => visible(d) && !before.has(d) && [...d.querySelectorAll('input')].some(editable) && (!zipEl || !d.contains(zipEl)));
      dialog = cands.filter(d => !cands.some(o => o !== d && d.contains(o) && [...o.querySelectorAll('input')].some(editable)))[0] || cands[0] || null;
    }
    if (!dialog) { const reason = '주소 검색 창이 열리지 않았습니다.'; addrOpenFailed.set(opener, reason); return { ok: false, reason }; }
    const closeDialog = () => { const c = [...dialog.querySelectorAll('*')].filter(btnLike).find(b => /^(화면닫기|닫기|취소)$/.test(textOf(b).replace(/\s/g, ''))) || dialog.querySelector('[class*="close"],[aria-label="닫기"]'); if (c) pressMouse(c); };
    const ins = [...dialog.querySelectorAll('input')].filter(editable);
    const search = ins.find(i => /검색어|도로명|건물명|지번|주소|keyword|search/i.test([i.getAttribute('aria-label'), i.placeholder, i.name, i.id].join(' '))) || ins[0];
    // 검색어: '도로명 + 건물번호'(을지로 79). 없으면 주소 전체
    const m = String(profile.address1).replace(/\([^)]*\)/g, '').match(/([가-힣0-9]+(?:로|길))\s*(\d+(?:-\d+)?)/);
    const query = m ? m[1] + ' ' + m[2] : String(profile.address1);
    sendFocus(search); nativeSet(search, query); emit(search, new Event('input', { bubbles: true })); emit(search, new Event('change', { bubbles: true })); sendBlur(search); await sleep(150);
    const go = [...dialog.querySelectorAll('*')].filter(btnLike).find(b => /^(조회|검색|찾기)$/.test(textOf(b).replace(/\s/g, '')));
    if (go) pressMouse(go); else pressEnter(search);
    // 결과 줄: 표의 줄(role=row, tr, li) 가운데 주소처럼 보이는 줄
    const zip = String(profile.zip || '').replace(/\D/g, '');
    const roadKey = x => { const k = String(x || '').replace(/\([^)]*\)/g, '').match(/([가-힣0-9]+(?:로|길))\s*(\d+(?:-\d+)?)(?![\d-])/); return k ? k[1] + k[2] : ''; };
    const wantKey = roadKey(profile.address1);
    let hit = null, seen = 0, reason = '';
    for (let t = 0; t < 25 && !hit; t++) {
      await sleep(200);
      const rows = [...dialog.querySelectorAll('[role="row"],tr,li,.cl-grid-row')].filter(r => visible(r) && /\d{5}/.test(textOf(r)) && /(로|길)\s*\d/.test(textOf(r)));
      seen = rows.length; if (!rows.length) continue;
      // 줄마다 첫 우편번호(5자리)와 첫 도로명(지번 앞부분)으로 비교
      const rz = r => (textOf(r).match(/\b\d{5}\b/) || [''])[0];
      const rk = r => roadKey(textOf(r).split(/\[지번\]|지번/)[0]);
      let picked = zip ? rows.filter(r => rz(r) === zip) : [];
      if (picked.length !== 1 && wantKey) picked = rows.filter(r => rk(r) === wantKey);
      if (picked.length === 1) hit = picked[0];
      else if (picked.length > 1) { reason = '같은 주소 후보가 ' + picked.length + '개라 직접 골라 주세요.'; if (t > 8) break; }
    }
    if (!hit) { closeDialog(); return { ok: false, reason: reason || (seen ? '검색 결과 ' + seen + '줄 중 내 주소와 같은 줄을 찾지 못했습니다.' : '주소 검색 결과가 없습니다.') }; }
    const cell = [...hit.querySelectorAll('[role="gridcell"],td')].find(c => /(로|길)\s*\d/.test(textOf(c))) || hit;
    pressMouse(cell); await sleep(700);
    // 창 안 상세주소 칸: 검색칸이 아닌 빈 글자 칸
    const detail = [...dialog.querySelectorAll('input')].filter(editable).find(i => i !== search && !i.value);
    if (detail && profile.address2) { sendFocus(detail); nativeSet(detail, profile.address2); emit(detail, new Event('input', { bubbles: true })); emit(detail, new Event('change', { bubbles: true })); sendBlur(detail); await sleep(150); }
    const okBtn = [...dialog.querySelectorAll('*')].filter(btnLike).find(b => /^(주소입력|확인|적용|선택)$/.test(textOf(b).replace(/\s/g, '')));
    if (!okBtn) { closeDialog(); return { ok: false, reason: '주소 검색 창의 확인 버튼을 찾지 못했습니다.' }; }
    pressMouse(okBtn);
    if (zipEl) {
      for (let t = 0; t < 10 && !/\d{5}/.test(zipEl.value); t++) await sleep(150);
      const ok = /\d{5}/.test(zipEl.value);
      if (!ok && visible(dialog)) closeDialog();
      return { ok, reason: ok ? '' : '주소가 지원서 칸에 반영되지 않았습니다.' };
    }
    for (let t = 0; t < 10 && dialog.isConnected && visible(dialog); t++) await sleep(150);
    const ok = !dialog.isConnected || !visible(dialog);
    if (!ok) closeDialog();
    return { ok, reason: ok ? '' : '주소가 지원서 칸에 반영되지 않았습니다.' };
  }

  PF.add('address/popup', {
    inPageAddrSearch, modalAddrOpener, fillPopupAddress
  });
})(window.PubFillEngine);
