// 동의 항목 체크: 전체 동의가 있으면 그것만, 선택 동의는 체크하지 않음
(PF => {
  if (PF.has('agree')) return;
  const {
    sleep, textOf, norm, visible, cellText, radioLabelEl, fire, mark,
    press, setChecked
  } = PF;

  // ---------- 내용 창 안에서 동의하는 항목 ----------
  // 체크박스가 없고, 줄마다 '상세보기' 버튼과 글자 없는 체크 그림이 있는 화면. 그림을 누르면 내용 창이 뜨고, 창 안의 '…동의합니다·확인했습니다' 버튼을 눌러야 체크됨
  const isOn = el => /(^|[\s_-])(checked|active|on|selected)($|\s)/i.test(el.className) || el.getAttribute('aria-checked') === 'true';
  function detailRows() {
    const marks = [...document.querySelectorAll('span,i,em,button,a,div')].filter(e => /check|chk|agree/i.test(typeof e.className === 'string' ? e.className : '') && !e.children.length && !textOf(e) && visible(e));
    return marks.map(check => {
      const row = check.closest('li,tr,dl') || check.parentElement.parentElement; if (!row || row.querySelector('input[type=checkbox],input[type=radio]')) return null;
      const detail = [...row.querySelectorAll('button,a')].some(b => /^(상세|내용|전문|약관|자세히)?(보기|확인)$/.test(norm(textOf(b))));
      const title = textOf(row);
      return detail && title.length <= 120 && /동의|개인정보|약관|수칙|유의사항/.test(title) ? { check, row, optional: /^\W*선택/.test(title) || /[\[(]선택[\])]/.test(title) } : null;
    }).filter(Boolean);
  }
  async function agreeInDetail(d) {
    const layers = () => [...document.querySelectorAll('[role="dialog"],[class*="modal" i],[class*="popup" i],[class*="layer" i]')].filter(visible);
    const before = new Set(layers());
    press(d.check);
    let layer = null;
    for (let t = 0; t < 10 && !layer; t++) { await sleep(150); layer = layers().find(e => !before.has(e)) || null; }
    if (!layer) return isOn(d.check); // 창 없이 바로 체크되는 화면
    const yes = [...layer.querySelectorAll('button,a,label,[role="button"],[role="checkbox"]')].filter(visible).find(b => { const t = norm(textOf(b)); return t.length <= 80 && /(동의합니다|동의함|동의하기|확인했습니다|확인하였습니다)[.]?$|^동의$/.test(t) && !/하지않|거부|미동의/.test(t); });
    if (yes) { press(yes); for (let t = 0; t < 8 && !isOn(d.check); t++) await sleep(100); }
    if (layer.isConnected && visible(layer)) { const close = [...layer.querySelectorAll('button,a,[role="button"]')].find(b => /close|닫기/i.test([b.className, b.title, b.getAttribute('aria-label'), textOf(b)].join(' '))); if (close) press(close); await sleep(150); }
    return isOn(d.check);
  }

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
    // 2) 내용 창 안에서 동의하는 항목. 창이 겹치지 않게 하나씩
    for (const d of detailRows()) {
      if (isOn(d.check)) { r.already++; mark(d.check, true); continue; }
      if (d.optional) { r.optional++; continue; }
      const ok = await agreeInDetail(d); mark(d.check, ok);
      if (ok) r.checked++; else r.disabled++;
    }
    // 3) 필수 동의를 하나씩. 선택 동의는 누르지 않음
    for (const b of items) if (optionalBoxes.includes(b)) { if (!b.checked) r.optional++; } else tick(b);
    for (const c of choices) if (optionalChoices.includes(c)) { if (!c.yes.checked) r.optional++; } else tick(c.yes);
    return r;
  };

  PF.add('agree', {});
})(window.PubFillEngine);
