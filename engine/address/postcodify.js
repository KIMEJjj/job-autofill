// 주소: Postcodify 검색 창(KLI 등)
(PF => {
  if (PF.has('address/postcodify')) return;
  const {
    siteHas, norm, textOf, visible, CONFIRM_DANGER, isEmpty, describe, setText, controlDisabled, clickControl,
    press
  } = PF;

  const kliControlText = el => norm(el.tagName === 'INPUT' ? el.value : textOf(el));
  const postcodifySelector = 'input[name^="postcodify_"],input[id^="postcodify_"],.postcodify_search_controls input.keyword';
  function postcodifySearchInput() {
    return [...document.querySelectorAll(postcodifySelector)].find(visible);
  }
  const hasPostcodifyWidget = () => !!document.querySelector(postcodifySelector);
  // 주소를 Postcodify로 넣는 화면인지 (검색 창이 보이거나, 닫혀 있어도 그런 사이트)
  const usesPostcodify = () => siteHas('postcodify') || hasPostcodifyWidget();
  function postcodifyOpenTab() {
    const nodes = [...document.querySelectorAll('button,a,[role="button"],[role="tab"],div,span,li,label')]
      .filter(el => visible(el) && norm(textOf(el)) === '우편번호')
      .filter(el => ![...el.children].some(child => visible(child) && norm(textOf(child)) === '우편번호'));
    return nodes.find(el => el.matches('button,a,[role="button"],[role="tab"]') || getComputedStyle(el).cursor === 'pointer') || nodes[0] || null;
  }
  function kliAddressDialog(search) {
    const controls = 'button,input[type="button"],input[type="submit"],[role="button"],a';
    for (let box = search; box; box = box.parentElement) {
      const labels = [...box.querySelectorAll(controls)].filter(visible).map(kliControlText);
      if (labels.includes('저장') && labels.includes('취소')) return box;
    }
    return null;
  }
  function kliSaveButtons(search, dialog) {    const find = scope => [...scope.querySelectorAll('button,input[type="button"],input[type="submit"],[role="button"],a')]
      .filter(el => visible(el) && norm(el.tagName === 'INPUT' ? el.value : textOf(el)) === '저장')
      .filter(el => !/제출|지원서|최종/.test(textOf(el)));
    const inDialog = dialog ? find(dialog) : [];
    if (inDialog.length) return inDialog;
    for (let box = search.parentElement; box && box !== document.documentElement; box = box.parentElement) {
      const found = find(box);
      if (found.length) return found;
    }
    return [];
  }
  function kliConfirmButton() {
    const docs = [document];
    try {
      if (window.parent && window.parent !== window) docs.push(window.parent.document);
    } catch { /* 다른 출처 프레임이면 이 문서만 봅니다 */ }
    for (const doc of docs) {
      const buttons = [...doc.querySelectorAll('button,input[type="button"],input[type="submit"],[role="button"],a')]
        .filter(el => visible(el) && norm(el.tagName === 'INPUT' ? el.value : textOf(el)) === '확인');
      const found = buttons.find(el => {
        for (let box = el.parentElement; box && box !== doc.body; box = box.parentElement) {
          const label = textOf(box);
          if (label.length > 300) return false;
          if (/저장하시겠습니까|저장 하시겠습니까/.test(norm(label)) && /취소/.test(norm(label)) && !CONFIRM_DANGER.test(label)) return true;
        }
        return false;
      });
      if (found) return found;
    }
    return null;
  }
  function postcodifySearchButton(search, dialog) {
    const controls = 'button.search_button,button,input[type="button"],input[type="submit"],[role="button"],a';
    const widget = search.closest('.postcodify_search_controls');
    const direct = widget && widget.querySelector('button.search_button');
    if (direct && visible(direct)) return direct;
    for (let box = search.parentElement; box; box = box.parentElement) {
      const button = [...box.querySelectorAll(controls)].find(el => visible(el) && (el.matches('.search_button') || kliControlText(el) === '검색'));
      if (button) return button;
      if (box === dialog) break;
    }
    return null;
  }
  async function fillKliPostcodify(profile) {
    const formAddress = document.querySelector('[name="currentAddress.address"]');
    let search = postcodifySearchInput();
    let markTarget = search || formAddress;
    if (!search) {
      const opener = postcodifyOpenTab();
      if (!opener) return formAddress
        ? { handled: true, success: false, reason: '우편번호 탭을 찾지 못했습니다.', markTarget: formAddress }
        : { handled: false };
      const lastOpen = Number(window.__pubKliPostcodeOpenAt || 0);
      if (Date.now() - lastOpen < 7000) return { handled: false, openRequested: true, markTarget: opener };
      window.__pubKliPostcodeOpenAt = Date.now();
      markTarget = opener;
      press(opener);
      for (let i = 0; i < 50 && !search; i++) {
        await new Promise(resolve => setTimeout(resolve, 100));
        search = postcodifySearchInput();
      }
      if (!search) return { handled: false, openRequested: true, markTarget: opener };
    }
    const dialog = kliAddressDialog(search);
    if (!dialog) return { handled: true, success: false, reason: '주소 창의 저장/취소 버튼을 찾지 못했습니다.', markTarget: search };
    const targetZip = String(profile.zip || '').replace(/\D/g, '');
    if (targetZip.length !== 5) return { handled: true, success: false, reason: '내 정보에 5자리 우편번호가 없어 검색 결과를 확인하지 않았습니다.', markTarget: search };

    setText(search, profile.address1);
    await new Promise(resolve => setTimeout(resolve, 80));
    const searchButton = postcodifySearchButton(search, dialog);
    if (!searchButton) return { handled: true, success: false, reason: '주소 검색 버튼을 찾지 못했습니다.', markTarget: search };
    press(searchButton);

    const readRows = () => [...dialog.querySelectorAll('.postcodify_search_result,.postcode_search_result')].filter(visible);
    let rows = [];
    for (let i = 0; i < 50; i++) {
      rows = readRows();
      if (rows.length) break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    const rowZip = row => {
      const code = row.querySelector('.code5,.postcodify_code5,[data-postcode5]');
      return String(code?.getAttribute('data-postcode5') || textOf(code) || row.getAttribute('data-postcode5') || '').replace(/\D/g, '');
    };
    const matches = rows.filter(row => rowZip(row) === targetZip);
    if (matches.length !== 1) return {
      handled: true,
      success: false,
      reason: matches.length ? '같은 우편번호 결과가 여러 개여서 자동 선택하지 않았습니다.' : '내 우편번호와 일치하는 검색 결과가 없습니다.',
      markTarget: search
    };
    const resultRow = matches[0];
    const selectResult = resultRow.querySelector('a.selector') || resultRow.querySelector('a') || resultRow;
    press(selectResult);

    const getBase = () => {
      const fields = [...dialog.querySelectorAll('input:not([type="hidden"]),textarea')].filter(el => el !== search && visible(el));
      return fields.find(el => el.matches('.postcodify_address') && !isEmpty(el))
        || fields.find(el => /기본주소|도로명주소/.test(norm(describe(el))) && !isEmpty(el))
        || fields.find(el => el.name === 'currentAddress.address' && !isEmpty(el))
        || (formAddress && !isEmpty(formAddress) ? formAddress : null);
    };
    let base = getBase();
    for (let i = 0; i < 20 && !base; i++) {
      await new Promise(resolve => setTimeout(resolve, 100));
      base = getBase();
    }
    if (!base) return { handled: true, success: false, reason: '우편번호 결과를 선택했지만 주소 칸이 채워지지 않았습니다.', markTarget: search };

    const detailFields = [...dialog.querySelectorAll('input:not([type="hidden"]),textarea')].filter(el =>
      el !== search && el !== base && visible(el));
    const detail = detailFields.find(el => el.matches('.postcodify_details') || /상세주소/.test(el.placeholder || ''))
      || detailFields.find(el => /상세주소/.test(norm(describe(el))));
    const formDetail = document.querySelector('[name="currentAddress.detailAddress"]');
    const detailTarget = detail || (formDetail && visible(formDetail) ? formDetail : null);
    let detailFilled = false;
    if (profile.address2 && detailTarget && isEmpty(detailTarget)) {
      setText(detailTarget, profile.address2);
      detailFilled = detailTarget.value === String(profile.address2);
      if (!detailFilled) return { handled: true, success: false, reason: '상세주소가 입력칸에 반영되지 않았습니다.', markTarget: search };
    }
    const saveButtons = kliSaveButtons(search, dialog);
    if (!saveButtons.length) return { handled: true, success: false, reason: '주소 창의 저장 버튼을 찾지 못했습니다.', markTarget: search };
    let addressSaved = false;
    const parentAddressValue = () => {
      try {
        if (!window.parent || window.parent === window) return '';
        const field = window.parent.document.querySelector('[name="currentAddress.address"]');
        return field ? field.value : '';
      } catch { return ''; }
    };
    const applied = () => {
      if (formAddress) return !!formAddress.value;
      if (parentAddressValue()) return true;
      return !visible(search) && !!(base && base.value);
    };
    for (const button of saveButtons) {
      let ready = !controlDisabled(button);
      for (let i = 0; i < 30 && !ready; i++) {
        await new Promise(resolve => setTimeout(resolve, 100));
        ready = visible(button) && !controlDisabled(button);
      }
      if (!ready) continue;
      clickControl(button);
      let confirmClicks = 0;
      for (let i = 0; i < 25; i++) {
        await new Promise(resolve => setTimeout(resolve, 100));
        const confirm = confirmClicks < 2 ? kliConfirmButton() : null;
        if (confirm) {
          clickControl(confirm); // 창 본문은 kliConfirmButton이 CONFIRM_DANGER로 이미 확인
          confirmClicks++;
          await new Promise(resolve => setTimeout(resolve, 150));
          continue;
        }
        if (applied() || !visible(button) || !visible(search)) break;
      }
      addressSaved = applied() || !visible(button) || !visible(search);
      if (addressSaved) break;
    }
    if (!addressSaved) return { handled: true, success: false, reason: '주소 창의 저장 버튼을 눌렀지만 지원서에 반영되지 않았습니다.', markTarget: search };

    if (profile.address2 && formDetail && visible(formDetail) && isEmpty(formDetail)) {
      setText(formDetail, profile.address2);
      detailFilled = detailFilled || formDetail.value === String(profile.address2);
    }
    for (let i = 0; i < 20; i++) {
      if (!formAddress || formAddress.value) break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return {
      handled: true,
      success: true,
      reason: '',
      filled: 1 + (detailFilled ? 1 : 0),
      formAddress, formDetail, markTarget
    };
  }

  PF.add('address/postcodify', {
    kliControlText, postcodifySelector, postcodifySearchInput, hasPostcodifyWidget, usesPostcodify, postcodifyOpenTab, kliAddressDialog, kliSaveButtons,
    kliConfirmButton, postcodifySearchButton, fillKliPostcodify
  });
})(window.PubFillEngine);
