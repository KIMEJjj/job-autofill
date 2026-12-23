// 화면 구조 복사: 칸이 있는 줄과 펼쳐진 창·목록의 모양만 글로 만듦. 안 되는 사이트를 같은 구조로 재현할 때 씀
// 개인정보인지 판단하지 않음. '아는 단어'만 남기고 나머지 글자와 모든 숫자를 무조건 ■로 가림 → 이름·주소·번호는 목록에 없어서 저절로 가려짐
(PF => {
  if (PF.has('shape')) return;
  const { SCALAR_FIELDS, LISTS, SYN, visible, textOf, ENGINE, state, widgetScan } = PF;

  // ---------- 아는 단어 ----------
  // ① 항목 정의의 이름표(schema.js) ② 지원서 화면에서 흔히 쓰는 말. 새 말은 COMMON에 더함
  // 보기 값(군필·서울 같은 것)은 고른 값일 수 있어 여기에 넣지 않고, 보기가 나란히 있는 목록을 적을 때만 CHOICE로 씀
  const COMMON = `필수 선택 입력 검색 저장 등록 등록하기 추가 추가하기 삭제 수정 확인 취소 닫기 조회 찾기 이전 다음 임시저장 신청 미신청 여부 유무 사항 정보 기본정보 인적사항 지원 지원자 지원서 지원분야 지원부문 분야 부문 희망 근무 근무지 근무지역 지역 지망 해당 해당사항 대상 대상자 비대상 구분 종류 유형 없음 있음 아니오 아니요
영어 영문 한글 국문 한자 한문 전화 전화번호 휴대 비상 연락 관계 가족 보호자 사진 첨부 첨부파일 파일 업로드 서류 증명서 동의 동의함 동의합니다 동의하지 않음 않습니다 미동의 전체 모두 전체동의 개인정보 민감정보 고유식별정보 수집 이용 제공 위탁 처리 약관 규정 내용 상세 상세보기 보기 열기 체크 사이즈 맨투맨 상의 하의 신발 면접 전형 서류전형 필기 필기시험 면접전형 시험장 응시 응시지역 편의지원 편의 체험형 채용형 인턴 인턴십 수료 수료자 가점 가산점 우대 우대사항 우수 일반 특별 증빙
입력해 입력하세요 입력해주세요 입력해주십시오 선택해 선택하세요 선택해주세요 선택해주십시오 검색해 검색하세요 검색해주세요 등록해주세요 확인해주세요 주세요 해주세요 하세요 클릭 버튼 목록 항목 직접 직접입력 기타 국내 해외 국가 도시 시도 시군구 읍면동 지번 건물명 건물번호 결과 검색결과 안내 안내사항 유의사항 주의사항 예시 형식 숫자 숫자만 하이픈 없이 최대 최소 이내 이상 이하 글자 공백 제외 포함 이력 이력서 경험 경력사항 학력 학력사항 자격사항 어학사항 기타사항 활동사항 교육사항 병역 보훈 보훈번호 보훈구분 장애 장애등급 장애정도 장애유형 장애인 등급 저소득층 한부모 다문화 북한 이탈 주민 자립 준비 청년 석탄산업전환지역인재 석탄산업 전환 인재 지역인재
최종학력 최종 최초 현재 이전직장 직장 업체 업무 담당 근속 재직 재직중 퇴직 휴직 전공명 학과명 학부 대학 대학교 고등학교 전문대학 대학원 석사 박사 학사 전문학사 학위 주전공 복수전공 부전공 평점 만점 학기 학년 편입 입학 졸업 예정 졸업예정 재학 휴학 중퇴 검정고시 본교 주간 야간 시작 시작일 종료 종료일 년도 연도 년월 연월일 년월일 날짜 일자 달력 오늘 개월 기간 부터 까지 처음 마지막 처음으로 마지막으로 작성 작성중 완료 제출 최종제출 최종확인 단계 순번 번째 합계 국적 성별 나이 만나이 생년 생월일 성씨 이메일주소 아이디 도메인 비밀번호 인증 인증번호 본인인증 자기소개서 지원동기 문항 답변 질문 자유 양식 비고 메모 참고 링크 주소검색 주소찾기 우편번호검색 우편번호찾기 나머지 동일 현주소와 같음 다른 새로 새창 창 팝업 화면 페이지 메뉴
name first last full middle given family phone tel mobile email mail address street city state zip postal country date birth year month day school university college degree major field study gpa start end company title position department employer current upload attach file resume cover letter search select choose required optional yes no next previous save submit cancel close add remove edit please enter your type here format number only option other`.split(/\s+/);
  const SUFFIX = ['을', '를', '이', '가', '은', '는', '의', '에', '와', '과', '및', '또는', '등', '로', '으로', '도', '만', '중', '시', '용', '별', '란', '칸', '명', '일', '월', '년', '님', '자', '서', '표', '증'];
  const norm1 = s => s.toLowerCase().replace(/[^0-9a-z가-힣]/g, '');
  const pieces = s => s.split(/[^0-9A-Za-z가-힣]+/).map(x => x.toLowerCase()).filter(x => x.length >= 2 && !/\d/.test(x));
  const fields = [...SCALAR_FIELDS, ...LISTS.flatMap(l => l.fields)];
  const WORDS = new Set([...COMMON.map(norm1), ...fields.flatMap(f => [f.label.replace(/\(예:.*?\)/g, ''), ...(f.kw || [])]).flatMap(s => [...pieces(s), norm1(s)])].filter(x => x.length >= 2 && !/\d/.test(x)));
  const CHOICE = new Set([...fields.flatMap(f => f.choices || []), ...SYN.flat()].flatMap(s => [...pieces(String(s)), norm1(String(s))]).filter(x => x && !/\d/.test(x)));

  // 낱말 전체가 아는 단어의 이어짐일 때만 남김. 일부만 맞으면(예: 이름 속 '영어') 낱말 전체를 가림
  function known(word, more) {
    const w = word.toLowerCase();
    if (/^[a-z]+$/.test(w)) return WORDS.has(w) || !!(more && more.has(w)) || (more && /^[A-Z]{1,3}$/.test(word));
    const ok = new Array(w.length + 1).fill(false); ok[0] = true;
    for (let i = 0; i < w.length; i++) if (ok[i]) {
      for (let j = i + 2; j <= w.length; j++) { const s = w.slice(i, j); if (WORDS.has(s) || (more && more.has(s))) ok[j] = true; }
      if (i) for (const s of SUFFIX) if (w.startsWith(s, i)) ok[i + s.length] = true;
      if (more && more.has(w[i])) ok[i + 1] = true;
    }
    return ok[w.length];
  }
  const mask = (text, more) => String(text || '').replace(/\s+/g, ' ').trim().slice(0, 300)
    .replace(/[^\s!-/:-@[-`{-~·…※＊○●◦▶▼▲◀□■✓※「」『』［］（）〔〕]+/g, w => w.replace(/[0-9]+|[^0-9]+/g, p => (/^[0-9]/.test(p) ? '■' : known(p, more) ? p : '■'))).replace(/■+/g, '■').replace(/(■ ?){3,}/g, '■ … ');

  // ---------- 모양 ----------
  // 속성은 아래 이름만. 값이 들어갈 수 있는 속성(value·data-*·href·src·alt)은 이름도 값도 담지 않음
  const KEEP = ['type', 'name', 'id', 'class', 'role', 'for', 'maxlength', 'size', 'readonly', 'disabled', 'required', 'inputmode', 'autocomplete', 'aria-expanded', 'aria-haspopup', 'aria-controls', 'aria-checked', 'tabindex'];
  const ident = v => String(v).replace(/[^\x20-\x7e]+/g, s => mask(s)).replace(/\S*@\S*/g, '■').replace(/\d{3,}/g, '■').replace(/\s+/g, ' ').trim().slice(0, 90);
  function tag(el) {
    const a = KEEP.filter(n => el.hasAttribute(n)).map(n => { const v = ident(el.getAttribute(n)); return n === 'aria-checked' ? '' : v ? `${n}="${v}"` : n; }).filter(Boolean);
    for (const n of ['placeholder', 'title', 'aria-label']) { const v = mask(el.getAttribute(n)); if (v) a.push(`${n}="${v}"`); }
    for (const { name, value } of el.attributes) if (/^on/.test(name)) { const f = [...new Set([...value.matchAll(/([A-Za-z_$][\w$.]*)\s*\(/g)].map(m => ident(m[1])))]; a.push(`${name}=${f.slice(0, 3).join(',') || '…'}`); }
    return `<${[el.tagName.toLowerCase(), ...a].join(' ')}>`;
  }
  const ownText = el => mask([...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' '));
  const isField = el => /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName);
  const list = xs => xs.slice(0, 25).map(x => mask(x, CHOICE) || '■').join(' / ') + (xs.length > 25 ? ` …(${xs.length}개)` : '');
  // 나란한 보기가 셋 이상인 묶음(li·option·버튼)은 하나씩 적지 않고 목록 한 줄로. 무엇을 골랐는지는 적지 않음
  function outline(root, max = 45) {
    const out = []; let left = max;
    const walk = (el, depth) => {
      if (left <= 0 || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|PATH|G|USE|RECT|CIRCLE)$/i.test(el.tagName) || (!isField(el) && !visible(el))) return;
      left--;
      const pad = '  '.repeat(depth);
      if (el.tagName === 'SELECT') { out.push(`${pad}${tag(el)} 보기: ${list([...el.options].map(o => o.text))}`); return; }
      const kids = [...el.children], first = kids[0];
      const same = kids.length >= 3 && kids.every(k => k.tagName === first.tagName && k.className.toString().split(' ')[0] === first.className.toString().split(' ')[0] && !k.querySelector('input,select,textarea') && textOf(k).length <= 60);
      out.push(`${pad}${tag(el)}${ownText(el) ? ' "' + ownText(el) + '"' : ''}`);
      if (/^svg$/i.test(el.tagName)) return;
      if (same && !isField(first)) { out.push(`${pad}  ${kids.length}개 같은 모양: ${list(kids.map(textOf))}`); walk(first, depth + 1); return; }
      kids.forEach(k => walk(k, depth + 1));
    };
    walk(root, 1);
    return out.join('\n') + (left <= 0 ? '\n  … (줄임)' : '');
  }

  // 칸이 들어 있는 줄: 칸 밖의 글자(이름표)가 처음 나오는 조상. 이름표가 다른 상자에 있어도 잡힘
  function labelText(box) {
    const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), t = [];
    while (w.nextNode()) { const p = w.currentNode.parentElement; if (p && !p.closest('select,button,textarea,script,style')) t.push(w.currentNode.textContent); }
    return t.join(' ').replace(/\s+/g, ' ').trim(); // 상자가 다른 글자끼리 붙으면 아는 단어도 가려지므로 띄움
  }
  function rowOf(el) {
    let row = el.parentElement || el;
    for (let k = 0; k < 7 && row.parentElement && row.parentElement !== document.body; k++) {
      if (/[가-힣A-Za-z]{2,}/.test(mask(labelText(row))) || row.matches('tr,li,dl,fieldset')) break; // 가린 뒤에도 남는 글자(이름표)가 있어야 멈춤
      if (row.parentElement.querySelectorAll('input,select,textarea').length > 12) break;
      row = row.parentElement;
    }
    return row;
  }
  // 지금 펼쳐져 있는 창·목록: 떠 있는(absolute·fixed) 상자나 listbox·dialog 가운데 누를 것이 있는 가장 바깥 것
  function openLayers() {
    const cand = [...document.querySelectorAll('[role="listbox"],[role="dialog"],[role="menu"],ul,ol,div,section')].filter(e => {
      if (!visible(e)) return false;
      const s = getComputedStyle(e), r = e.getBoundingClientRect(); if (r.width < 40 || r.height < 20) return false;
      return (/^(listbox|dialog|menu)$/.test(e.getAttribute('role') || '') || /^(absolute|fixed)$/.test(s.position)) && !!e.querySelector('li,button,a,[role="option"],td,input') && !e.closest('header,nav,footer');
    });
    return cand.filter(e => !cand.some(x => x !== e && x.contains(e) && x.getBoundingClientRect().width < window.innerWidth * 0.98)).filter(e => e.getBoundingClientRect().width < window.innerWidth * 0.98 || /dialog|modal|popup|layer/i.test(e.className + (e.getAttribute('role') || ''))).slice(0, 4);
  }

  window.__pubShape = function () {
    const rows = new Map();
    for (const { w, t } of widgetScan(state.curMappings)) {
      const s = w.scanRow(t), el = (w.statusEl && w.statusEl(t)) || (w.anchor && w.anchor(t)); if (!el || !el.isConnected) continue;
      const real = w.kind === 'input' ? w.anchor(t) : el, row = rowOf(real);
      if (!rows.has(row)) rows.set(row, []);
      const mark = (el.dataset && el.dataset.pubfill) || '', filled = isField(real) ? (real.type === 'radio' ? [...document.getElementsByName(real.name)].some(r => r.checked) : real.tagName === 'SELECT' ? real.selectedIndex > 0 : !!real.value) : null;
      rows.get(row).push({ s, real, mark, filled, ok: /^[a-zA-Z.]+$/.test(s.인식) && mark !== 'check' });
    }
    const out = []; let n = 0;
    const ordered = [...rows].sort((a, b) => (a[0].compareDocumentPosition(b[0]) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    for (const [row, fs] of ordered) {
      out.push(`줄 ${++n} "${mask(labelText(row)).slice(0, 120)}"`);
      const seen = new Set();
      for (const f of fs) {
        const key = f.real.type === 'radio' ? 'radio:' + f.real.name : f.real; if (seen.has(key)) continue; seen.add(key);
        out.push(`  ${f.s.인식 === '-' ? '못 알아봄' : f.s.인식}${f.s.구역 ? ' (' + f.s.구역 + ')' : ''} · ${tag(f.real)}${f.filled === null ? '' : f.filled ? ' · 값 있음' : ' · 빈 칸'}${f.mark === 'ok' ? ' · 초록' : f.mark === 'check' ? ' · 노랑' : ''}${f.s.근거 ? ' · 근거:' + f.s.근거 : ''}`);
      }
      if (fs.some(f => !f.ok)) out.push(outline(row)); // 안 된 줄만 모양 전체
    }
    // 창을 줄보다 앞에: 긴 지원서는 글자 수 제한에 뒤쪽이 잘림
    const layers = openLayers().map((e, i) => `펼쳐진 창 ${i + 1}\n${outline(e, 60)}`);
    return { engine: ENGINE, count: ordered.length, text: [...layers, ...out].join('\n'), layers: layers.length };
  };

  PF.add('shape', { maskWords: mask });
})(window.PubFillEngine);
