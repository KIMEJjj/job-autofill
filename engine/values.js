// 값 형식·동의어·계산 값. 화면(DOM)을 읽지 않음
(PF => {
  if (PF.has('values')) return;
  const {
    n2, norm
  } = PF;

  const GRADE = /(심화|기본)?\s*([1-9])\s*급|\b(N[1-5])\b|(level|레벨)\s*([1-9])/i;
  function splitGrade(v) {
    const m = String(v || '').match(GRADE);
    if (!m) return { base: String(v || '').trim(), grade: '' };
    const grade = m[2] ? m[2] + '급' : (m[3] ? m[3].toUpperCase() : (m[5] ? 'Level ' + m[5] : ''));
    return { base: String(v).replace(m[0], '').replace(/[()\s]+$/, '').trim(), grade };
  }
  const ALIAS = (window.PUBFILL_ALIAS || []).map(([canon, al]) => ({ canon, al: al.map(n2).filter(Boolean) }));
  // Q-Net 국가자격 종목명도 공식 명칭으로 사용 (별칭 목록에 없는 종목)
  for (const [n] of (window.PUBFILL_QNET || [])) { const a = n2(n); if (a.length >= 4 && !ALIAS.some(e => e.al.includes(a))) ALIAS.push({ canon: n, al: [a] }); }
  function canonOf(text) {
    const t = n2(splitGrade(text).base) || n2(text);
    if (!t) return null;
    // 1) 정확히 같은 표기 우선  2) 표기 안에 별칭이 들어 있으면 가장 긴 별칭
    for (const e of ALIAS) if (e.al.includes(t)) return e.canon;
    let best = null, len = 0;
    for (const e of ALIAS) for (const a of e.al) {
      if (a.length >= 3 && t.includes(a) && a.length > len) { best = e.canon; len = a.length; }
    }
    return best;
  }
  // 사이트마다 다른 선택지 표현 (내 정보 값 → 같은 뜻의 선택지들)
  const SYN = [
    ['비대상', '미해당', '해당없음', '해당사항없음', '비해당', '아니오', '아니요', '없음', '무', 'n', 'no'],
    ['대상', '해당', '예', '있음', '유', 'y', 'yes'],
    ['군필', '병역필', '필', '군필자', '만기전역', '전역', '복무완료'],
    ['육군', 'army', '대한민국육군'], ['해군', 'navy', '대한민국해군'], ['공군', 'airforce', '대한민국공군'], ['해병대', '해병', 'marine', 'marinecorps'],
    ['미필', '병역미필', '미필자', '미복무'],
    ['면제', '병역면제', '군면제'],
    ['복무중', '복무', '군복무중', '재복무'],
    ['남', '남자', '남성', 'm', 'male'],
    ['여', '여자', '여성', 'f', 'female'],
    ['사회복무요원', '공익근무요원', '공익'], ['현역병', '현역'], ['대한민국', '한국', 'korea', 'southkorea', 'korea,republicof', 'republicofkorea'], ['신입', '경력없음', '경력 없음', '해당없음'], ['경력', '경력있음', '경력 있음', '경력자'], ['졸업', '졸업자'], ['졸업예정', '졸업예정자'], ['재학', '재학중'], ['수료', '수료자'], ['학사', "bachelor's degree", "bachelor's", 'bachelor', 'bachelors'], ['전문학사', "associate's degree", "associate's", 'associate'], ['석사', "master's degree", "master's", 'master', 'masters'], ['박사', 'doctor of philosophy (ph.d.)', 'ph.d.', 'phd', 'doctorate'], ['고등학교', 'high school', 'high school diploma', '고졸', '고등학교졸업'], ['신입학', '입학', '일반입학', '신입생'], ['편입학', '편입', '편입생'], ['재입학', '재입생'],
    ['채용사이트', 'external job board', 'external job site', 'job board'],
    ['충북', '충청북도'], ['충남', '충청남도'], ['전북', '전라북도', '전북특별자치도'], ['전남', '전라남도'], ['경북', '경상북도'], ['경남', '경상남도'], ['강원', '강원도', '강원특별자치도'],
    ['대학교', '학사', '대졸', '4년제'], ['전졸', '전문대졸', '초대졸', '전문대졸업'], ['대졸', '대졸이상', '대학졸업', '대학교졸업'], ['전문대학', '전문학사', '전문대', '초대졸'], ['대학원(석사)', '석사'], ['대학원(박사)', '박사'],
  ];
  function variants(v) {
    const w = norm(String(v));
    const g = SYN.find(list => list.some(x => norm(x) === w));
    // 비교는 norm 끼리 하므로 띄어쓰기 있는 동의어('high school')도 norm 형태로 넣고, 실제 키 입력용 원래 글자는 뒤에 붙임
    return g ? [...new Set([...g.map(norm), ...g])] : [w];
  }
  const NEG = /^(비|미|무|불|해당없|아니)/;

  function dateParts(v) { const m = String(v).match(/(\d{4})\D?(\d{1,2})?\D?(\d{1,2})?/); return m ? [m[1], m[2] || '', m[3] || ''] : [v]; }
  function phoneParts(v) {
    const d = String(v).replace(/\D/g, '');
    if (d.startsWith('02')) return [d.slice(0, 2), d.slice(2, d.length - 4), d.slice(-4)];
    return [d.slice(0, 3), d.slice(3, d.length - 4), d.slice(-4)];
  }

  // ---------- 입력칸이 아닌 선택 버튼·목록 (구글 설문 등: role=radio / role=listbox) ----------
  const SIDO = [['서울', '서울'], ['부산', '부산'], ['대구', '대구'], ['인천', '인천'], ['광주', '광주'], ['대전', '대전'], ['울산', '울산'], ['세종', '세종'], ['경기', '경기'], ['강원', '강원'], ['충청북', '충북'], ['충북', '충북'], ['충청남', '충남'], ['충남', '충남'], ['전라북', '전북'], ['전북', '전북'], ['전라남', '전남'], ['전남', '전남'], ['경상북', '경북'], ['경북', '경북'], ['경상남', '경남'], ['경남', '경남'], ['제주', '제주']];
  // 우편번호(5자리) 앞 두 자리로 시·도 판단
  const ZIP_SIDO = [[1, 9, '서울'], [10, 20, '경기'], [21, 23, '인천'], [24, 26, '강원'], [27, 29, '충북'], [30, 30, '세종'], [31, 33, '충남'], [34, 35, '대전'], [36, 40, '경북'], [41, 43, '대구'], [44, 45, '울산'], [46, 49, '부산'], [50, 53, '경남'], [54, 56, '전북'], [57, 60, '전남'], [61, 62, '광주'], [63, 63, '제주']];
  function sidoOf(addr, zip) {
    const t = String(addr || '').replace(/[\s()\[\]\d-]/g, '');
    // 주소 맨 앞 → 주소 안 어디든 (예: '(12345) 경기도 …')
    let e = SIDO.find(([k]) => t.startsWith(k)) || SIDO.find(([k]) => k.length >= 3 && t.includes(k)) || SIDO.find(([k]) => t.includes(k + '도') || t.includes(k + '시') || t.includes(k + '특별') || t.includes(k + '광역'));
    if (e) return e[1];
    const z = String(zip || '').replace(/\D/g, '');
    if (z.length === 5) { const n = +z.slice(0, 2); const r = ZIP_SIDO.find(([a, b]) => n >= a && n <= b); if (r) return r[2]; }
    return '';
  }
  // ---------- 칸 모양 등록표 ----------
  // 화면에서 다룰 대상을 칸 모양별로 찾는 방법을 한곳에 모음. 칸 목록 복사(__pubScan)와 칸 알려 주기(__pubTeachStart)가
  // 이 표 하나를 보므로 두 기능이 보는 칸이 항상 같음. 새 칸 모양은 이 표에 항목 하나({ kind, find, scanRow, teachTarget })를 넣으면 두 곳에 함께 나타남.
  //  find(c): 대상 목록. c = { maps: 이 사이트 연결, seen: 앞 모양이 이미 잡은 요소(같은 요소를 두 번 세지 않게) }
  //  anchor(t): 그 대상의 화면 요소(seen에 넣음) · scanRow(t): 칸 목록 복사 한 줄(값 없음)
  //  teachTarget(t): 칸 알려 주기에서 누를 요소와 지문 { el, fp, now } (알려 줄 수 없는 모양은 없음)
  const pathOf = (list, field) => field ? (list ? (typeof list === 'string' ? list : list.key) + '.' : '') + field.key : '';

  // 학력 칸이 학교 단계별로 나뉜 사이트(highschool / college[0] / graduateSchool[0])에서 맞는 줄 고르기
  const LEVEL_OF = it => it.level || '';
  const DEGREE = { '대학교': '학사', '전문대학': '전문학사', '대학원(석사)': '석사', '대학원(박사)': '박사' };
  function listValue(list, item, field) {
    if (!item) return '';
    if (field.type === 'period') return (item[field.from] || item[field.to]) ? [item[field.from], item[field.to]] : '';
    if (list === 'education' && field.key === 'degree' && !item.degree) return DEGREE[item.level] || '';
    if (field.type === 'yearOf') { const m = String(item[field.from] || '').match(/(\d{4})/); return m ? m[1] : ''; }
    if (field.type === 'monthNameOf') { const m = String(item[field.from] || '').match(/\d{4}\D?(\d{1,2})/); return m ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][+m[1] - 1] || '' : ''; }
    return item[field.key];
  }

  const addressNorm = s => (s || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

  // 계산해서 쓰는 값(저장 안 함)을 프로필에 더함: 거주 국가·병역 역종·최종학력·최근 대학·만 나이·사회복무요원 군별
  function deriveProfile(profile) {
    // 계산해서 쓰는 값(저장 안 함): 주소가 한국 주소(한글)면 거주 국가 = 대한민국. 사용자가 값을 넣었다면 그대로
    if (profile && !profile.residenceCountry && /[가-힣]/.test(profile.address1 || '')) profile = { ...profile, residenceCountry: '대한민국' };
    // 이름표가 '전화번호'뿐인 칸(저장 안 함): 자택전화가 있으면 자택전화, 없으면 휴대폰
    if (profile && (profile.tel || profile.phone)) profile = { ...profile, anyPhone: profile.tel || profile.phone };
    // 병역 역종(현역/보충역/면제) 목록용 계산 값(저장 안 함): 복무형태로 정할 수 있을 때만
    if (profile && !profile.militaryClass) {
      const t = profile.militaryType || '';
      const c = profile.military === '면제' ? '면제' : /^(현역병|장교|부사관)$/.test(t) ? '현역' : /사회복무|전문연구|산업기능/.test(t) ? '보충역' : '';
      if (c) profile = { ...profile, militaryClass: c };
    }
    // 최종학력(저장 안 함): 졸업한 학력 중 가장 높은 것 → 고졸/전졸/대졸/석사/박사. 학교 목록용 최근 대학 이름
    if (profile && Array.isArray(profile.education) && profile.education.length) {
      const rank = { '고등학교': 1, '전문대학': 2, '대학교': 3, '대학원(석사)': 4, '대학원(박사)': 5 };
      const name = ['', '고졸', '전졸', '대졸이상', '석사', '박사']; // 대졸이상: 보기 '대졸 이상'과 바로 맞고, 보기 '대졸'은 같은 말 묶음으로 맞음
      const done = profile.education.filter(e => e && rank[e.level] && (!e.status || e.status === '졸업'));
      const top = done.reduce((m, e) => Math.max(m, rank[e.level]), 0);
      if (top && !profile.finalEdu) profile = { ...profile, finalEdu: name[top] };
      const univ = profile.education.filter(e => e && rank[e.level] >= 2).sort((a, b) => String(b.end || b.start || '').localeCompare(String(a.end || a.start || '')))[0];
      if (univ && !profile.lastUniversity) profile = { ...profile, lastUniversity: univ.schoolEn || univ.school || '' };
    }
    // 만 나이(저장 안 함): 생년월일과 오늘 날짜로 계산 (선문대 '나이(만)')
    if (profile && !profile.age && profile.birth) {
      const [by, bm, bd] = dateParts(profile.birth);
      if (/^\d{4}$/.test(by) && bm) {
        const t = new Date(); let a = t.getFullYear() - +by;
        if (t.getMonth() + 1 < +bm || (t.getMonth() + 1 === +bm && t.getDate() < +(bd || 1))) a--;
        if (a > 0 && a < 120) profile = { ...profile, age: String(a) };
      }
    }
    // 사회복무요원(공익)은 군별을 따로 적지 않았으면 육군으로 봄(사용자 결정 2026-12-07, 저장 안 함)
    if (profile && !profile.militaryBranch && /사회복무|공익/.test(profile.militaryType || '')) profile = { ...profile, militaryBranch: '육군' };
    return profile;
  }

  // 성·이름이 나뉜 칸: 한글은 성 1글자(복성 2글자), 영문은 첫 단어 = 성. 띄어쓰기 없는 영문은 한글 성의 로마자로 앞부분을 떼어 냄
  const KO_SURNAME2 = ['남궁', '황보', '제갈', '선우', '독고', '사공', '서문', '동방'];
  const ROMAN = { '김': ['KIM', 'GIM'], '이': ['LEE', 'YI', 'RHEE', 'RI', 'I'], '박': ['PARK', 'PAK', 'BAK'], '최': ['CHOI', 'CHOE'], '정': ['JUNG', 'JEONG', 'CHUNG', 'CHEONG'], '강': ['KANG', 'GANG'], '조': ['CHO', 'JO'], '윤': ['YOON', 'YUN'], '장': ['JANG', 'CHANG'], '임': ['LIM', 'IM', 'YIM'], '한': ['HAN'], '오': ['OH', 'O'], '서': ['SEO', 'SUH'], '신': ['SHIN', 'SIN'], '권': ['KWON', 'GWON'], '황': ['HWANG'], '안': ['AHN', 'AN'], '송': ['SONG'], '류': ['RYU', 'YOO', 'YU'], '유': ['YOO', 'YU', 'RYU'], '전': ['JEON', 'JUN', 'CHUN'], '홍': ['HONG'], '고': ['KO', 'GO'], '문': ['MOON', 'MUN'], '양': ['YANG'], '손': ['SON', 'SOHN'], '배': ['BAE'], '백': ['BAEK', 'BAIK', 'PAIK'], '허': ['HEO', 'HUR', 'HUH'], '남': ['NAM'], '심': ['SHIM', 'SIM'], '노': ['NOH', 'ROH', 'NO'], '하': ['HA'], '곽': ['KWAK', 'GWAK'], '성': ['SUNG', 'SEONG'], '차': ['CHA'], '주': ['JOO', 'JU', 'CHOO'], '우': ['WOO', 'U'], '구': ['KOO', 'KU', 'GU'], '민': ['MIN'], '진': ['JIN', 'CHIN'], '나': ['NA', 'RA'], '지': ['JI', 'CHI'], '엄': ['UM', 'EOM'], '채': ['CHAE'], '원': ['WON'], '천': ['CHUN', 'CHEON'], '방': ['BANG'], '공': ['KONG', 'GONG'], '현': ['HYUN', 'HYEON'], '함': ['HAM'], '변': ['BYUN', 'BYEON'], '염': ['YEOM', 'YUM'], '여': ['YEO', 'YOO'], '추': ['CHOO', 'CHU'], '도': ['DO', 'DOH'], '소': ['SO'], '석': ['SEOK', 'SUK'], '선': ['SUN', 'SEON'], '설': ['SEOL', 'SUL'], '마': ['MA'], '길': ['GIL', 'KIL'], '연': ['YEON', 'YUN'], '위': ['WI', 'WEE'], '표': ['PYO'], '명': ['MYUNG', 'MYEONG'], '기': ['KI', 'GI'], '반': ['BAN'], '왕': ['WANG'], '금': ['KEUM', 'GEUM'], '옥': ['OK'], '육': ['YOOK', 'YUK'], '인': ['IN'], '맹': ['MAENG'], '제': ['JE'], '모': ['MO'], '탁': ['TAK'], '국': ['KOOK', 'GUK'], '어': ['EO', 'UH'], '은': ['EUN'], '편': ['PYUN', 'PYEON'], '용': ['YONG'] };

  PF.add('values', {
    GRADE, splitGrade, ALIAS, canonOf, SYN, variants, NEG, dateParts, phoneParts, SIDO, ZIP_SIDO, sidoOf, pathOf, LEVEL_OF, DEGREE, listValue,
    addressNorm, deriveProfile, KO_SURNAME2, ROMAN
  });
})(window.PubFillEngine);
