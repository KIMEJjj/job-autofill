// 학교를 검색해서 고르는 학력 화면: 학교명 검색(치면 목록이 뜸), 학교 묶음 안의 버튼(졸업구분·주야간·학위·입학·본교)
(PF => {
  if (PF.has('school')) return;
  const {
    sleep, norm, textOf, visible, choiceMemo, LISTS, variants, listValue, isEmpty, schoolBlocks, schoolItem, nativeSet, fireAt0, mark,
    buttonGroups, isOn,
    emit
  } = PF;

  // 검색어와 목록의 표기 차이: '○○고' = '○○고등학교'
  const schoolKey = s => norm(s).replace(/고등학교$/, '고').replace(/대학교$/, '대');
  const shortName = s => String(s).trim().replace(/고등학교$/, '고').replace(/대학교$/, '대');

  // 학교명을 치고, 새로 뜬 목록에서 이름이 같은 것 하나만 누름. '○○ 등록하기'(직접 등록)와 비슷한 이름은 누르지 않음
  async function pickSchool(el, name) {
    const want = schoolKey(name), near = e => { const a = el.getBoundingClientRect(), b = e.getBoundingClientRect(); return b.right >= a.left - 60 && b.left <= a.right + 200 && b.bottom >= a.top - 400 && b.top <= a.bottom + 500; };
    const list = () => [...document.querySelectorAll('li,button,a,p,span,div,[role="option"]')].filter(e => !e.contains(el) && visible(e) && near(e) && textOf(e).length <= 60);
    fireAt0(el); if (el.focus) el.focus();
    const before = new Set(list());
    for (const query of [...new Set([String(name).trim(), shortName(name)])]) {
      nativeSet(el, query);
      emit(el, new Event('input', { bubbles: true }));
      for (const type of ['keydown', 'keyup']) emit(el, new KeyboardEvent(type, { key: query.slice(-1), bubbles: true }));
      for (let t = 0, seen = 0; t < 14 && seen < 3; t++) {
        await sleep(200);
        const fresh = list().filter(e => !before.has(e));
        if (fresh.length) seen++; // 목록이 떴는데 같은 이름이 없으면 조금 더 보고 그만둠
        const same = fresh.filter(e => schoolKey(textOf(e)) === want);
        const hits = same.filter(e => !same.some(x => x !== e && e.contains(x)));
        if (!hits.length) continue;
        if (hits.length > 1) return false; // 같은 이름이 여러 개면 사용자가 고름
        fireAt0(hits[0].closest('button,a,[role="option"]') || hits[0]); await sleep(350);
        return true;
      }
    }
    return false;
  }
  // 학교 묶음마다 내 학력의 맞는 줄로 학교명을 고름
  async function fillSchools(profile, overwrite) {
    let n = 0, check = 0;
    for (const b of schoolBlocks()) {
      const item = schoolItem(b.input, profile), name = item && item.school;
      if (!name || (!overwrite && !isEmpty(b.input)) || choiceMemo.get(b.input) === name) continue;
      const ok = await pickSchool(b.input, name);
      if (ok) choiceMemo.set(b.input, name); // 고른 뒤 칸을 비우고 이름표만 남기는 화면에서 2차 때 다시 고르지 않음
      mark(b.input, ok); if (ok) n++; else check++;
    }
    return { n, check };
  }

  const ALT = { 신입학: ['입학', '신입'], 편입학: ['편입'], 재입학: ['재입'] };
  const CHOICES = LISTS.find(l => l.key === 'education').fields.filter(f => ['status', 'dayNight', 'degree', 'campus', 'admission'].includes(f.key));
  // 학교 묶음 안의 버튼: 보기 글자로 항목을 알아봄('학교정보' 한 이름표 아래 주간/야간과 본교/분교가 함께 있음)
  function fillSchoolButtons(profile) {
    let n = 0;
    const words = v => [...new Set([...variants(v), ...(ALT[v] || [])])];
    for (const [, bs] of buttonGroups()) {
      const item = schoolItem(bs[0], profile); if (!item) continue;
      const ts = bs.map(b => norm(textOf(b)));
      const field = CHOICES.find(f => f.choices.filter(Boolean).filter(c => words(c).some(w => ts.includes(w))).length >= 2);
      const v = field && listValue('education', item, field); if (!v) continue;
      const b = words(v).map(w => bs.find(x => norm(textOf(x)) === w)).find(Boolean); if (!b) continue;
      if (isOn(b)) { mark(b, true); continue; }
      fireAt0(b); mark(b, true); n++;
    }
    return n;
  }

  PF.add('school', { fillSchools, fillSchoolButtons });
})(window.PubFillEngine);
