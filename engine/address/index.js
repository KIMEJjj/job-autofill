// 주소 넣기: 목적지(현주소·주민등록지)마다 방식을 차례로 시도함. 새 방식은 METHODS에 하나 추가
// 방식이 돌려주는 값 { status, reason }:
//   'done' 넣음 · 'failed' 해 봤지만 못 넣음(다음 방식으로) · 'not-mine' 이 화면의 방식이 아님(다음 방식으로)
// 별도 창·배경 메시지가 필요한 방식도 이 네 줄 약속만 지키면 됨
(PF => {
  if (PF.has('address/index')) return;
  const {
    analyze, state, fillPopupAddress, mark, modalAddrOpener, visible, textOf, fillModalAddress, fillKliPostcodify, usesPostcodify,
    postcodifySearchInput, isEmpty, addressNorm
  } = PF;

  const ZIP_BUTTON = /우편번호\s*(검색|찾기)/;
  const result = r => (!r ? { status: 'not-mine' } : r.ok ? { status: 'done' } : { status: 'failed', reason: r.reason || '' });
  const METHODS = [
    { id: 'zip-popup', why: '우편번호 칸 옆 돋보기로 여는 검색 창', for: ['current'], countsFailure: false, async run(dest, opts) {
      const zip = analyze(state.curMappings).find(x => x.addrPopup && x.m && x.m.field.key === 'zip' && !/\d{5}/.test(x.el.value));
      if (!zip) return { status: 'not-mine' };
      const r = result(await fillPopupAddress(zip.el, dest.profile, null, !!opts.keepMarks));
      if (r.status !== 'not-mine') mark(zip.el, r.status === 'done');
      return r;
    } },
    { id: 'zip-button', why: '우편번호 입력칸 없이 검색 버튼만 있는 화면(eXbuilder6)', for: ['current'], countsFailure: false, async run(dest, opts) {
      const items = analyze(state.curMappings);
      if (items.some(x => x.addrPopup && x.m && x.m.field.key === 'zip' && !/\d{5}/.test(x.el.value))) return { status: 'not-mine' }; // 앞 방식의 화면
      if (items.some(x => x.m && !x.m.list && x.m.field.key === 'zip' && /\d{5}/.test(x.el.value || '')) || modalAddrOpener(false)) return { status: 'not-mine' };
      const button = [...document.querySelectorAll('a[role="button"],button,input[type="button"]')].find(b => visible(b) && !b.disabled && !b.dataset.pubfillZipDone
        && ZIP_BUTTON.test([b.title, b.getAttribute('aria-label'), b.tagName === 'INPUT' ? b.value : textOf(b)].join(' ')));
      if (!button) return { status: 'not-mine' };
      const r = result(await fillPopupAddress(null, dest.profile, button, !!opts.keepMarks));
      if (r.status === 'done') button.dataset.pubfillZipDone = '1';
      return r;
    } },
    { id: 'modal', why: '화면 안 주소 입력 창(검색 → 결과 → 상세주소 → 확인)', for: ['current', 'registered'], countsFailure: true, async run(dest) {
      const reg = dest.id === 'registered';
      if (reg && !modalAddrOpener(true)) return { status: 'not-mine' };
      return result(await fillModalAddress(dest.profile, reg));
    } },
  ];

  // 주민등록지: 내 정보 '현주소와 같음'(기본)이면 현주소, '다른 주소'면 따로 적은 주소
  function destinations(profile) {
    const reg = profile.regSame === '다른 주소' ? { address1: profile.regAddress1, address2: profile.regAddress2 || '', zip: profile.regZip || '' }
      : { address1: profile.address1, address2: profile.address2 || '', zip: profile.zip || '' };
    return [{ id: 'current', profile }, { id: 'registered', profile: reg }].filter(d => d.profile.address1);
  }
  async function fillAddresses(profile, opts, res) {
    for (const dest of destinations(profile)) {
      for (const m of METHODS.filter(m => m.for.includes(dest.id))) {
        const r = await m.run(dest, opts);
        if (r.status === 'not-mine') continue;
        const done = r.status === 'done';
        res = { ...res, filled: res.filled + (done ? 1 : 0), check: res.check + (!done && m.countsFailure ? 1 : 0) };
        // 결과 안내(주소 검색이 끝났는지)는 현주소 기준
        if (dest.id === 'current') res = done ? { ...res, addressSearchDone: true, addrSearch: m.countsFailure ? res.addrSearch : false } : { ...res, addrSearch: true, addressSearchReason: r.reason || res.addressSearchReason };
        if (done) break;
      }
    }
    return res;
  }

  // ---------- Postcodify: 본 채우기보다 먼저 하고, 검색 창이 다른 프레임에 있을 수 있음 ----------
  // 프레임을 넘는 상태(addressState)는 fillflow.js가 들고 있다가 2차 채우기에 넘김
  // 주소 창이 다른 프레임에 있을 때: 주소만 채움
  function fillAddressOnly(profile) {
    if (!profile.address1) return { filled: 0, check: 0 };
    return fillKliPostcodify(profile).then(state => {
      if (!state.handled) return { filled: 0, check: 0, addressSearchOpenRequested: !!state.openRequested };
      if (state.success) {
        if (state.formAddress) mark(state.formAddress, true);
        if (state.formDetail && profile.address2) mark(state.formDetail, true);
      }
      return {
        filled: state.success ? state.filled : 0,
        check: state.success ? 0 : 1,
        addrSearch: !state.success,
        addressSearchDone: !!state.success,
        addressSearchReason: state.success ? '' : (state.reason || ''),
        addressSearchOpenRequested: !!state.openRequested
      };
    });
  }
  function needsPostcodifyFirst(profile, opts) {
    if (!usesPostcodify() || (opts.addressState && opts.addressState.searched) || !profile.address1) return false;
    const address = document.querySelector('[name="currentAddress.address"]');
    return !!postcodifySearchInput() || !!(address && (opts.overwrite || isEmpty(address) || addressNorm(address.value) === addressNorm(profile.address1)));
  }
  PF.add('address/index', { fillAddresses, fillAddressOnly, needsPostcodifyFirst });
})(window.PubFillEngine);
