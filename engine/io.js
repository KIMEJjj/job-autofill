// 페이지에 값을 쓰고 누르는 유일한 통로. 다른 엔진 파일은 .click()·dispatchEvent·.value= 를 직접 쓰지 않음(test/guard.py가 검사)
// 신호의 종류와 순서는 부르는 쪽이 정하고(사이트마다 다름), 여기서는 보내도 되는지만 확인함
(PF => {
  if (PF.has('io')) return;
  const { textOf, isSensitiveEl, CONFIRM_DANGER } = PF;

  // ---------- 누르기 ----------
  // 제출·최종·접수·결제·탈퇴·로그아웃 버튼은 어떤 이유로 골라졌든 누르지 않음. '최종학력을 선택해주세요'·'제출서류' 같은 항목 버튼은 해당하지 않음
  const DANGER_BUTTON = /(제출|접수|결제|탈퇴|로그아웃|지원완료|지원하기)(하기|완료|합니다)?$|^최종(제출|접수|지원|완료)|^(submit|apply|pay|signout|logout)/i;
  function isDangerButton(el) {
    const b = el && el.closest && el.closest('button,a,[role="button"],input[type="submit"],input[type="button"],input[type="image"]');
    if (!b) return false;
    const t = (b.tagName === 'INPUT' ? b.value || b.alt || '' : textOf(b)).replace(/\s+/g, '');
    return t.length <= 20 && DANGER_BUTTON.test(t);
  }
  const PRESS = /^(pointerdown|mousedown|pointerup|mouseup|click|submit)$/;
  // href="javascript:…" 링크: 확장이 누르면 크롬이 막아 함수가 불리지 않음 → 사이트 쪽 page-press.js가 대신 누름. 받지 못했으면(시험 페이지 등) 원래대로 누름
  function pressedInPage(el) {
    const a = el.closest && el.closest('a[href]');
    if (!a || !/^\s*javascript:/i.test(a.getAttribute('href'))) return false;
    return !el.dispatchEvent(new CustomEvent('pubfill-press', { bubbles: true, cancelable: true, composed: true }));
  }
  function emit(el, event) {
    if (event.type === 'submit' || (PRESS.test(event.type) && isDangerButton(el))) return false;
    if (event.type === 'click' && pressedInPage(el)) return true;
    return el.dispatchEvent(event);
  }
  function press(el) {
    if (isDangerButton(el)) return false;
    if (!pressedInPage(el)) el.click();
    return true;
  }
  // 확인 창의 '확인': 버튼 글자만으로는 무엇을 확인하는지 알 수 없어 창 본문을 봄
  function pressConfirm(el) {
    for (let box = el.parentElement; box && box !== el.ownerDocument.body; box = box.parentElement) {
      const t = textOf(box); if (t.length > 300) break;
      if (CONFIRM_DANGER.test(t)) return false;
      if (/하시겠습니까/.test(t)) break;
    }
    return press(el);
  }

  // ---------- 쓰기 ----------
  // 비밀번호·인증번호 칸(칸 자신의 표시로 판단)에는 쓰지 않음. 주변 글자로 막지 않음(전화 칸이 잘못 빠진 적이 있음)
  const refuses = el => (el.type || '').toLowerCase() === 'password' || isSensitiveEl(el);
  // React 등이 알아채도록 원래 setter로 넣음
  function nativeSet(el, v) {
    if (v && refuses(el)) return false;
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
    return true;
  }
  // select 보기, 화면에 안 보이는 짝 칸(zip1 옆 숨은 zip)
  function setPlain(el, v) { if (refuses(el)) return false; el.value = v; return true; }
  function setChecked(el) { el.checked = true; }
  function setFiles(el, files) { el.files = files; }
  // 입력 틀 칸: 커서 자리에 한 글자
  function typeChar(el, ch, from, to) {
    if (refuses(el)) return false;
    try { el.setRangeText(ch, from, to, 'end'); } catch (e) { el.value += ch; }
    return true;
  }

  PF.add('io', { isDangerButton, emit, press, pressConfirm, nativeSet, setPlain, setChecked, setFiles, typeChar });
})(window.PubFillEngine);
