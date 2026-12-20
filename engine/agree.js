// 동의 항목 체크: 전체 동의가 있으면 그것만, 선택 동의는 체크하지 않음
(PF => {
  if (PF.has('agree')) return;
  const {
    sleep, textOf, norm, visible, cellText, radioLabelEl, fire, mark,
    press, setChecked
  } = PF;

  // 동의 항목 모두 체크 (사용자가 팝업에서 직접 누를 때만 실행)
  window.__pubAgreeAll = async function () {
    const lab = el => {
      const l = (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || el.closest('label');
      let t = l ? textOf(l) : '';
      if (!t) { let n = el.nextSibling, k = 0; while (n && k < 3 && !t) { t = (n.textContent || '').trim(); n = n.nextSibling; k++; } }
      if (!t) t = (el.parentElement ? cellText(el.parentElement) : '');
      return norm(t);
    };
    const NO = /동의하지않|미동의|비동의|거부|동의안함|아니오/;
    const ALL = /(전체|모두|전부|일괄)동의/;
    // 선택 동의: 항목 글자나, 그 칸 하나만 있는 줄에 '[선택]·(선택)·선택 동의·optional'이 적힌 것. '[필수] 선택정보 수집'은 필수
    const isOptional = els => {
      let row = els[0]; for (let k = 0; k < 4 && row.parentElement && row.parentElement !== document.body && [...row.parentElement.querySelectorAll('input[type=checkbox],input[type=radio]')].every(x => els.includes(x)) && textOf(row.parentElement).length <= 150; k++) row = row.parentElement;
      const t = els.map(lab).join(' ') + ' ' + norm(textOf(row)).slice(0, 200);
      return /[\[(【<]선택(사항|항목|동의)?[\])】>]|^\W*선택(사항|항목|동의|적)|선택동의|선택사항|\boptional\b/i.test(t) && !/[\[(【<]필수/.test(t);
    };
    const clickable = el => { const l = radioLabelEl(el); return (!visible(el) && l) ? l : el; };
    const show = el => mark(visible(el) ? el : (radioLabelEl(el) || el), true);
    const r = { checked: 0, already: 0, disabled: 0, optional: 0, onlyAll: false };
    const tick = el => {
      if (el.disabled) { r.disabled++; return; }
      if (el.checked) r.already++;
      else { press(clickable(el)); if (!el.checked) { setChecked(el); fire(el); } r.checked++; }
      show(el);
    };
    const boxes = [...document.querySelectorAll('input[type=checkbox]')];
    const groups = new Map();
    document.querySelectorAll('input[type=radio]').forEach(x => { const k = x.name || x.id; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); });
    // '동의함 / 동의하지 않음'이 함께 있는 라디오 묶음
    const choices = [...groups.values()].map(rs => ({ rs, yes: rs.find(x => { const t = lab(x); return /^(동의|동의함|동의합니다|예|네)$/.test(t) || (/동의/.test(t) && !NO.test(t)); }), no: rs.find(x => NO.test(lab(x))) })).filter(c => c.yes && c.no);
    const all = boxes.filter(b => ALL.test(lab(b)) && !NO.test(lab(b)) && !/^\W*선택/.test(lab(b)));
    const items = boxes.filter(b => !all.includes(b) && /동의|확인했|숙지|이해했/.test(lab(b)) && !NO.test(lab(b)));
    const optionalBoxes = items.filter(b => isOptional([b])), optionalChoices = choices.filter(c => isOptional(c.rs));
    const before = new Set([...optionalBoxes, ...optionalChoices.map(c => c.yes)].filter(x => x.checked)); // 사용자가 직접 체크해 둔 선택 동의는 그대로 둠

    // 1) '전체 동의 / 모두 동의'가 있으면 그것만 누름. 잠겨 있으면 2)로.
    //    긴 문장 속 '…읽었으며 모두 동의합니다'는 개별 항목일 수 있어 누르되 2)도 함
    for (const b of all) { tick(b); if (!b.disabled && lab(b).length <= 30) r.onlyAll = true; }
    if (r.onlyAll) {
      // 전체 동의에 딸려 체크된 선택 동의는 다시 풂
      await sleep(400);
      for (const b of optionalBoxes) if (b.checked && !before.has(b) && !b.disabled) { press(clickable(b)); r.optional++; }
      for (const c of optionalChoices) if (c.yes.checked && !before.has(c.yes) && !c.no.disabled) { press(clickable(c.no)); r.optional++; }
      return r;
    }
    // 2) 필수 동의를 하나씩. 선택 동의는 누르지 않음
    for (const b of items) if (optionalBoxes.includes(b)) { if (!b.checked) r.optional++; } else tick(b);
    for (const c of choices) if (optionalChoices.includes(c)) { if (!c.yes.checked) r.optional++; } else tick(c.yes);
    return r;
  };

  PF.add('agree', {});
})(window.PubFillEngine);
