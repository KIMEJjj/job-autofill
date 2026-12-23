// 칸 하나가 어떤 항목인지 정하는 규칙표(MATCH_RULES). 위에서부터 처음 답한 규칙이 이기므로 순서가 곧 동작
(PF => {
  if (PF.has('rules')) return;
  const {
    norm, LISTS, scalarField, textOf, SCALAR_FIELDS, mappedField, cellText, isSensitiveEl, isHardSkip, radioLabelEl, rrnBirthOnly, groupTitle
  } = PF;

  const SKIP = ['자격요건', '인증번호', '인증', '비밀번호', 'password', 'captcha', '보안문자', 'verification code', 'verify code', 'security code', 'one-time code', 'one time code', '인증코드', '자기소개', '지원동기', '성장과정', '입사후', '포부', '검색', 'search', '아이디', '로그인'];

  // 칸 내부 이름(마지막 마디) → 내 정보 항목. 그리팅은 회사가 달라도 이름이 같아 한 번 배우면 모든 회사에 적용됨
  const NAME_HINTS = {
    hobby: 'hobby', specialskill: 'talent', specialability: 'talent', colorblindness: 'colorBlind', applicationsource: 'applySource',
    totalcreditsearned: 'education.credits', maincampusbranchcampus: 'education.campus',
    department: 'career.dept', annualsalary: 'career.salary', previoussalary: 'career.salary', reasonforresignation: 'career.reason', positionrank: 'career.position',
    foreignlanguage: 'languages.language', conversationalproficiency: 'languages.speak', writingproficiency: 'languages.write', readingproficiency: 'languages.read',
    programname: 'trainings.name', traininghours: 'trainings.hours',
    projectname: 'projects.name', client: 'projects.client', roleparticipationrole: 'projects.role', contribution: 'projects.share', projectdescription: 'projects.desc',
    awardname: 'awards.name', awardinginstitution: 'awards.org', awarddate: 'awards.date', awarddetail: 'awards.desc',
    institutionorganizationname: 'activities.org', activityclassification: 'activities.type', activityperiod: 'activities.start', activitydescription: 'activities.desc',
    referrername: 'referrerName', relationshiptoreferrer: 'referrerRelation', referrerorganization: 'referrerOrg',
    researchfield: 'education.research', academicadviser: 'education.advisor',
    purposeofoverseasexperience: 'overseas.purpose', periodofoverseasexperience: 'overseas.period', completionperiod: 'trainings.start', servicecategory: 'activities.type',
    skillcategory: 'skills.category', skilllevel: 'skills.level',
    // 대상(그리팅) 봉사활동 주관기관: 자격증 발급기관으로 잡히지 않게
    hostorganization: 'activities.org',
    // 선문대(eGov) 지원서: 줄 번호가 붙은 이름(admsYm1…)은 끝 숫자를 떼고 찾음. __skip = 사람이 판단할 칸(부전공·휴학)
    admsym: 'education.start', getym: 'education.end', schnm: 'education.school', getpoint: 'education.gpa', degreeclscd: 'education.level',
    zipcd: 'zip', addr1: 'address1', addr2: 'address2', add2: 'address2', bohunyn: 'veteran',
    minorkind: '__skip', minornm: '__skip', huhakreason: '__skip', bohunnum: '__skip', armydiv: 'military',
  };
  function nameHint(el) {
    const nm = (el.name || '').toLowerCase(); if (!nm) return null;
    const segs = nm.split('.').filter(x => !/^\d+$/.test(x));
    const last = segs[segs.length - 1] || '';
    if (last === 'salary' && /desiredsalary/.test(nm)) return mappedField('desiredSalary');
    // 그리팅 현주소 우편번호(personalInformation.currentAddress.postalCode). 주민등록지 우편번호는 글자 규칙(제외)에 맡김
    if (last === 'postalcode') return /registered/.test(nm) ? null : mappedField('zip');
    // 기간 칸: 앞 마디(재학·근무·복무 기간) + startDate/endDate
    const prev = segs[segs.length - 2] || '';
    if (last === 'role' && /extracurricular|activit/.test(nm)) return mappedField('activities.role');
    if (/^(start|end)date$/.test(last)) {
      const s0 = last === 'startdate';
      if (prev === 'enrollmentperiod') return mappedField(s0 ? 'education.start' : 'education.end');
      if (prev === 'employmentperiod') return mappedField(s0 ? 'career.start' : 'career.end');
      if (prev === 'serviceperiod') return mappedField(s0 ? 'militaryStart' : 'militaryEnd');
      if (prev === 'projectperiod') return mappedField(s0 ? 'projects.start' : 'projects.end');
    }
    const hit = NAME_HINTS[last] || (/[a-z]\d+$/.test(last) ? NAME_HINTS[last.replace(/\d+$/, '')] : null);
    if (hit === '__skip') return { skip: true };
    return hit ? mappedField(hit) : null;
  }

  // 화면 도구가 붙인 칸 id에서 뜻 부분만 떼어 항목을 찾음. 사람이 판단할 칸(최종제출·면제사유·실력 등급 등)은 skip
  const FW_ID = [
    // 주민등록번호 칸(jumin·resno·rrn·ssn): 내 정보 주민등록번호로 채움. 1·2로 나뉜 앞뒤 칸도 같은 항목(나뉜 칸 묶기)
    [/^(jumin|juminno|jumin1|jumin2|resno|resno1|resno2|rrn|rrn1|rrn2|ssn|ihidnum|residentno)$/, 'rrn'],
    [/finalsubmit|submit|aply(yn|cnfm)|agree|consent|pw|passw|pwd/, '__skip'],
    [/exemptrsn|reason|rsn$|grd$|grade$|lvl$|level$|scr$|score$|msg$|browse|file|img|photo|memo|intro|self/, '__skip'],
    [/^(eng|en)(nm|name)$|^nm(eng|en)$/, 'nameEn'], [/^(cha|chn|chi|hanja|hj|chinese)(nm|name)$/, 'nameHanja'],
    [/^(kor|kr|han)?(nm|name)$/, 'name'], [/^(birthday|birthdt|birthdate|brthdy|birdt|birth|bthdt)$/, 'birth'],
    [/^(gender|genderrcd|gendercd|sex|sexcd|sexrcd)$/, 'gender'],
    [/^(ctelno|ctel|hpno|hp|mobileno|mobile|cellno|celltelno|cellphone|handphone|mtelno|mbtelno)$/, 'phone'],
    [/^(telno|tel|hometelno|hometel|htelno)$/, 'tel'], [/^(email|emailaddr|mail|emailid)$/, 'email'],
    [/^(zipcode|zipcd|zipno|zip|postno|postcode|postcd)$/, 'zip'], [/^(addr1|addr|address|address1|baseaddr|bsaddr)$/, 'address1'],
    [/^(addr2|address2|dtladdr|detailaddr|dtaddr)$/, 'address2'],
    [/^(natrcd|natcd|nation|nationality|ntncd|natnlty|nat)$/, 'nationality'],
    [/^(milsvdivrcd|milsvdiv|milsv|militarydiv|military|milsvrcd|armydiv)$/, 'military'],
    [/^(vayn|vetyn|bohunyn|veteran|vetrcd)$/, 'veteran'],
  ];
  function frameworkIdHint(el) {
    if (el.name && !/^radio_item_/.test(el.name)) return null;
    const raw = (el.name && /^radio_item_/.test(el.name) ? el.name.replace(/^radio_item_/, '') : (el.id || ''));
    const m = raw.match(/^(ipb|cbb|dip|edm|rdb|chk|cmb|msk|cal|txa|nbe)([A-Z][A-Za-z0-9]*?)(_text|_btn)?$/);
    if (!m) return null;
    const core = m[2].toLowerCase();
    for (const [re, path] of FW_ID) if (re.test(core)) {
      if (path === '__skip') return { skip: true };
      const f = mappedField(path); return f ? { ...f, score: 99 } : null;
    }
    return null;
  }

  // ---------- 항목 맞추기 ----------
  const scoreField = window.PUBFILL_SCHEMA.createFieldScorer(norm);
  function birthInputPart(el, desc = '') {
    const text = norm([el.placeholder || '', el.title || '', el.getAttribute('aria-label') || '', desc].join(' '))
      .replace(/생년월일|birthdate|dateofbirth/g, '')
      // '일'이 들어 있지만 날짜의 일이 아닌 말(이메일 등): 경기대 첫 화면에서 이메일 칸이 생년월일 '일' 칸으로 잡혔음
      .replace(/이메일|e-?mail|메일|일반|일련|일정|일괄/g, '');
    if (/월|(^|[^a-z])month([^a-z]|$)/.test(text)) return 'month';
    if (/일|(^|[^a-z])day([^a-z]|$)/.test(text)) return 'day';
    return '';
  }
  function birthFieldContext(el, desc = '') {
    if (/생년월일|birthdate|dateofbirth/.test(norm(desc + ' ' + (el.name || '') + ' ' + (el.id || '')))) return true;
    for (let box = el, depth = 0; box && depth < 5; box = box.parentElement, depth++) {
      const controls = box.querySelectorAll('input,select,textarea').length;
      if (controls > 4 && !box.matches('tr,td,dd,li,fieldset')) break;
      const text = norm(cellText(box));
      if (text && text.length < 180 && /생년월일|birthdate|dateofbirth/.test(text)) return true;
    }
    return false;
  }
  // 칸 내부 이름(영문)이 분명하면 글자 설명보다 먼저 판단 (recruiter 계열 사이트 등)
  const ATTR_LIST = {
    // Greenhouse 학력 구역(id: school--0, degree--0, discipline--0, start-month--0, start-year--0 …)
    education: { schoolEn: /(^|\s)school--\d/, majorEn: /(^|\s)discipline--\d/, startYear: /(^|\s)start-year--\d/, startMonth: /(^|\s)start-month--\d/, endYear: /(^|\s)end-year--\d/, endMonth: /(^|\s)end-month--\d/, region: /location|region|sido|area_?code/, track: /category|affiliation|series|track/, dayNight: /day_?or_?night|daynight/, admission: /admission_?(type|kind|cd|code)|entr\w*_?(type|kind)|transfer/, school: /school_?(name|nm)\b|schoolname/, major: /major/, start: /entrance|admission_?date|start_?date|str_?yymm/, end: /graduation_?date|end_?date|end_?yymm/, status: /graduation_?type|graduation_?status|gradu_?type/, degree: /degree/, gpaMax: /(^|_)credit$|scale/, gpa: /\bgpa\b|grade_?point|score\b|sch_?point/ },
    certificates: { grade: /rating|grade|level/, issuer: /issu|agency|publisher|inst_?nm/, date: /acqu|_dt\b|date/, number: /cert\w*_?(no|num)|licen\w*_?(no|num)|credential_?(no|num)/ },
    languages: { score: /score|rating|grade/, number: /exam_?(no|num)|test_?(no|num)|registration_?(no|num)/ },
    // reason을 end보다 먼저: 그리팅 reasonForResignation이 end(/resign/)로 잡히지 않게
    career: { reason: /reason/, type: /criteria|employ\w*type|career_?type|employee_?type/, company: /company|corp/, dept: /dept|department/, position: /position|rank/, start: /start_?date|join_?date|str_?(yymm|dt)/, end: /end_?date|leave_?date|resign|end_?(yymm|dt)/ },
  };
  function attrList(el) {
    const a = ((el.name || '') + ' ' + (el.id || '')).toLowerCase();
    // 그리팅식 이름(languagesCertifications….certificatesLicenses.0.rating)은 두 번째 마디로 판단
    const seg = (el.name || '').includes('.') ? (el.name.split('.')[1] || '').toLowerCase() : '';
    const list = seg ? (/language/.test(seg) ? 'languages' : /certificat|licen/.test(seg) ? 'certificates' : null)
      : null;
    if (list) { const a2 = (el.name.split('.').pop() || '').toLowerCase(); for (const [key, re] of Object.entries(ATTR_LIST[list])) if (re.test(a2)) { const f = LISTS.find(l => l.key === list).fields.find(x => x.key === key); if (f) return { list, field: f, score: 50 }; } return null; }
    // 일반 이름(CJ 등 zz_*) 보강: 경력 → 자격증 → 학력 순으로 판단
    const list0 = (/career|company|employee|position|salary|workexperience|(^|_)work(_|$)/.test(a) && !/milit|army|desiredsalary/.test(a)) ? 'career'
      : /certificat|(^|_)lic_|(^|_)inst_?nm/.test(a) ? 'certificates'
      : (/highschool|college|graduate|univ|education|school|major|sch_?point|gradu|(^|_)credit$|(^|_)(str|end)_?yymm/.test(a) || /(^|\s)(degree|discipline|(start|end)-(month|year))--\d/.test(a)) ? 'education' : null;
    if (!list0) return null;
    for (const [key, re] of Object.entries(ATTR_LIST[list0])) if (re.test(a)) {
      const list = list0; const f = LISTS.find(l => l.key === list).fields.find(x => x.key === key);
      if (f) return { list, field: f, score: 50 };
    }
    return null;
  }
  // ---------- 항목 맞추기: 규칙표 ----------
  // 칸 하나를 어떤 항목으로 볼지 정하는 규칙들. 위에서부터 차례로 보고, 처음으로 답(항목·제외·null)을 낸 규칙이 이깁니다.
  // 규칙은 run(c)에서 답이 없으면 아무것도 돌려주지 않고(undefined), 답이 있으면 { list, field, score } 또는 { skip: true } 또는 null(더 보지 않음)을 돌려줍니다.
  // 새 사이트·새 칸 모양 규칙은 match()를 고치지 않고 알맞은 순서 자리에 규칙 하나를 넣습니다. 결과에는 규칙 id(rule)가 붙어 칸 목록 복사·결과 기록에 남습니다.
  // c: { el, desc, d(norm한 설명), attr(norm한 name+id), section, textInput, registeredAddress, nameAttr(소문자 name+id) }
  const MATCH_RULES = [
    { id: 'available-date', why: '입사 가능일은 지원자가 정할 항목이라 제외', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      // 입사 가능 시점은 지원자가 직접 판단하는 항목이며, 경력 시작일로 대신 채우지 않음
      if (/입사가능일|출근가능일|근무가능일|availabledate|availabilitydate/.test(d)) return { skip: true };
    } },
    { id: 'sensitive-element', why: '칸 자체 표시로 민감 칸(비밀번호·인증번호 등) 제외', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      if (isSensitiveEl(el)) return { skip: true };
    } },
    { id: 'framework-id', why: '화면 도구 id 단어(eXria 등)', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      // 화면 도구(eXria 등)가 만든 칸: name이 없고 id가 'ipb/cbb/dip/edm/rdb + 뜻 있는 영어'(ipbTelNo_text, cbbGenderRcd_text, radio_item_rdbVaYn).
      // 이런 화면은 이름표가 칸과 떨어져 있어 엉뚱한 글자가 잡히므로(연성대: 전화 칸에 '비밀번호') id 단어를 이름표보다 먼저 봄
      { const hit = frameworkIdHint(el); if (hit) return hit; }
    } },
    { id: 'mobile-label', why: '휴대전화 이름표', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      // 명시적인 휴대전화 라벨은 화면 구역이 잘못 이어져도 자격번호로 분류하지 않음
      const phone = scalarField('phone');
      if (!isHardSkip(d) && el.tagName === 'INPUT' && ['text', 'tel'].includes(el.type) && phone && scoreField(phone, d) > 0
        && ['휴대폰', '휴대전화', '핸드폰', '이동전화', 'mobile', 'cellphone'].some(k => d.includes(norm(k)))) {
        return { list: null, field: phone, score: 100 };
      }
    } },
    { id: 'country-options', why: '나라 목록 보기 → 국적', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      // 나라 목록(보기 20개 이상에 대한민국·Korea가 있음, 이름표 '국가' 등): 국적
      if (el.tagName === 'SELECT' && el.options.length >= 20 && !/거주|residence|based|출생|birth/.test(d)) {
        const ot = [...el.options].map(o => norm(o.text));
        const nat = scalarField('nationality');
        if (nat && ot.some(t => /^(대한민국|한국|korea|southkorea|republicofkorea|korea,republicof|korea\(republicof\))$/.test(t))) return { list: null, field: nat, score: 100 };
      }
    } },
    { id: 'final-edu-radio', why: '최종학력 라디오 보기', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      // 최종학력 라디오(보기: 고졸·전졸·대졸 이상 등, 그리팅 hanamts): 졸업한 학력 중 가장 높은 것
      if (el.type === 'radio' && el.name) {
        const rt = [...document.querySelectorAll(`input[type=radio][name="${CSS.escape(el.name)}"]`)].map(r => norm(textOf(radioLabelEl(r) || r.closest('label') || r.parentElement)));
        if (rt.some(t => /^고졸/.test(t)) && rt.some(t => /^(대졸|전졸|전문대졸|초대졸|학사)/.test(t))) return { list: null, field: { key: 'finalEdu', label: '최종학력', type: 'select' }, score: 100 };
      }
    } },
    { id: 'school-list', why: '학교 이름 목록', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      // 학교 이름 목록(보기 200개 이상, 이름표에 university·school·대학·학교): 최근 대학 이름과 같은 보기만 (Lever Palantir)
      if (el.tagName === 'SELECT' && el.options.length >= 200 && /university|college|school|대학|학교/.test(d)) return { list: null, field: { key: 'lastUniversity', label: '최근 대학', type: 'select' }, score: 100 };
    } },
    { id: 'age', why: '나이 칸', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      // 나이 칸: 생년월일로 계산한 만 나이(저장 안 함). 사이트가 계산하는 읽기 전용 칸(경기대 myAge)은 건드리지 않음
      if (el.tagName === 'INPUT' && ['text', 'tel', 'number'].includes(el.type) && !el.readOnly) {
        const core = norm(desc).replace(/[()（）\[\]]/g, '');
        if (/^(나이만?|만나이|연령|age)$/.test(core) || /^age$/i.test(el.name || el.id || '')) return { list: null, field: { key: 'age', label: '나이(만)', type: 'text' }, score: 100 };
      }
    } },
    { id: 'option-content', why: '목록 보기 글자(학력·졸업구분·군별·병역)', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      // 칸 안 내용(목록 보기)으로 먼저 판단: 이름표 표현이 학교마다 달라도 보기 글자는 거의 같음 (사용자 결정 2026-12-07 '일반화')
      if (el.tagName === 'SELECT') {
        const ot = [...el.options].map(o => norm(o.text)).filter(t => t && !/선택|^-+$/.test(t));
        const has = re => ot.some(t => re.test(t));
        const eduList = LISTS.find(l => l.key === 'education');
        const eduF = k => eduList && eduList.fields.find(f => f.key === k);
        const F = k => scalarField(k);
        // 학력 구분(고졸·전문학사·학사·석사·박사 중 둘 이상). '최종학력'처럼 한 칸짜리는 이름표 규칙에 맡김
        const lv = ['^(고졸|고등학교|고등학교졸업)$', '^(전문학사|전문대학?|초대졸)$', '^(학사|대학교|대졸|4년제)$', '^(석사|대학원\\(?석사\\)?)$', '^(박사|대학원\\(?박사\\)?)$'].filter(r => has(new RegExp(r))).length;
        if (lv >= 2 && !/최종/.test(d) && eduF('level')) return { list: 'education', field: eduF('level'), score: 100 };
        // 졸업구분(졸업 + 재학·졸업예정·휴학·수료·중퇴)
        if (has(/^졸업$/) && has(/^(재학|재학중|졸업예정|휴학|수료|중퇴)$/) && !/최종/.test(d) && eduF('status')) return { list: 'education', field: eduF('status'), score: 100 };
        // 군별(육군 + 해군·공군)
        if (has(/^육군$/) && has(/^(해군|공군)$/) && F('militaryBranch')) return { list: null, field: F('militaryBranch'), score: 100 };
        // 병역구분(군필 + 미필·면제)
        if (has(/^(군필|병역필)$/) && has(/^(미필|면제|병역면제)$/) && F('military')) return { list: null, field: F('military'), score: 100 };
      }
    } },
    { id: 'military-class-options', why: '병역 역종 보기', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      // 병역 역종 목록(보기: 현역/보충역/면제, 경기대): 내 정보 '복무형태'로 계산한 값(militaryClass)
      if (el.tagName === 'SELECT') {
        const ot = [...el.options].map(o => norm(o.text));
        if (ot.includes('현역') && ot.includes('보충역') && !ot.includes('군필')) return { list: null, field: { key: 'militaryClass', label: '복무형태(병역 역종)', type: 'select' }, score: 100 };
      }
    } },
    { id: 'gender-options', why: '남·여 보기 → 성별', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      // 보기가 남·여뿐인 목록은 이름표가 '생년월일(성별)'이어도 성별(경기대 jumin2)
      if (el.tagName === 'SELECT') {
        const opts = [...el.options].map(o => norm(o.text)).filter(t => t && !/선택|^-+$|^—+$/.test(t.replace(/-/g, '')) && !/^-+선택-+$/.test(t));
        const g = scalarField('gender');
        if (g && opts.length >= 2 && opts.length <= 3 && opts.every(t => /^(남|여|남자|여자|남성|여성|male|female|m|f)$/.test(t))) return { list: null, field: g, score: 100 };
      }
    } },
    { id: 'zip-label', why: '우편번호 이름표', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      const zip = scalarField('zip');
      if (!isHardSkip(d) && textInput && zip && !registeredAddress && scoreField(zip, d) > 0) {
        return { list: null, field: zip, score: 100 };
      }
    } },
    { id: 'road-address-name', why: '도로명 주소 칸 name', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      // 국내 지원서의 도로명 주소 입력칸은 검색 UI 문구 때문에 일반 SKIP에 걸리지 않도록 name으로 구분
      const addressName = (el.name || el.id || '').toLowerCase();
      if (!isHardSkip(d) && textInput && !registeredAddress && /roadnmaddr.*[12]$/.test(addressName)) {
        const key = /2$/.test(addressName) ? 'address2' : 'address1';
        const field = scalarField(key);
        if (field) return { list: null, field, score: 100 };
      }
    } },
    { id: 'person-name-attr', why: '성명 칸 name(person_name)', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      // Applyin 입력 이름: 인증 안내가 같은 묶음 설명에 있어도 성명·이메일 도메인 칸은 채움
      if (!isHardSkip(d) && textInput && /(^|[^a-z])person_?name\b/.test(nameAttr) && /성명|이름/.test(d)) {
        const field = scalarField('name');
        if (field) return { list: null, field, score: 100 };
      }
    } },
    { id: 'email-domain-attr', why: '이메일 도메인 칸 name', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      if (!isHardSkip(d) && textInput && /email_(?:confirmation_)?domain\b/i.test(nameAttr)) {
        const field = scalarField('email');
        if (field) return { list: null, field, score: 100 };
      }
    } },
    { id: 'emergency-number-attr', why: '비상연락처 칸 name', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      if (!isHardSkip(d) && textInput && /emergency_?number\b/i.test(nameAttr)) {
        const field = scalarField('emergencyPhone');
        if (field) return { list: null, field, score: 100 };
      }
    } },
    { id: 'birth-part', why: '생년월일 나뉜 칸', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      const birthPart = birthInputPart(el, d);
      if (!isHardSkip(d) && textInput && birthPart && birthFieldContext(el, d)) {
        const field = scalarField('birth');
        if (field) return { list: null, field, score: 100 };
      }
    } },
    { id: 'korean-legal-name', why: '영어 지원서의 한국어 법적 이름', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      // Greenhouse 이름 칸: 한국어 법적 이름은 SCALAR name, Preferred First Name은 영문 nameEn.
      // 라벨 판정을 속성 힌트보다 먼저 해 Legal First Name (Korean)이 영문 이름으로 분류되지 않게 함.
      if (/legalfirstname.*korean|legallastname.*korean/.test(d)) {
        const field = scalarField('name');
        if (field) return { list: null, field, score: 100 };
      }
    } },
    { id: 'full-name-en', why: '영어 Full name', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      // 해외 지원서의 영어 라벨 'Full name'(Recruitee·Lever 등): 영문 이름 전체 (Ashby Name과 같은 기준)
      if (/(^|[^a-z])fullname/.test(d) && !/preferred|korean|한글|국문/.test(d)) {
        const field = scalarField('nameEn');
        if (field) return { list: null, field, score: 100 };
      }
    } },
    { id: 'preferred-name', why: 'Preferred Name', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      // Ashby 'Preferred Name (if applicable)': 영문 이름 전체
      if (/preferredname/.test(d) && !/preferred(first|last)name|pronoun/.test(d)) {
        const field = scalarField('nameEn');
        if (field) return { list: null, field, score: 100 };
      }
    } },
    { id: 'preferred-first-name', why: 'Preferred First Name', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      if (/preferredfirstname/.test(d)) {
        const field = scalarField('nameEn');
        if (field) return { list: null, field, score: 100 };
      }
    } },
    { id: 'postcodify', why: '우편번호 검색어 칸', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      if (el.tagName === 'INPUT' && (/^postcodify_/i.test(el.name || '') || /^postcodify_/i.test(el.id || '') || el.matches('.postcodify_search_controls input.keyword'))) {
        return { list: null, field: { key: 'postcodifySearch', type: 'search', label: '우편번호 검색어' }, score: 100 };
      }
    } },
    { id: 'location-combo', why: '검색형 거주 도시 칸', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      // Ashby 'Location' 검색형 칸: 거주 도시를 넣고 뜨는 목록에서 같은 도시를 골라야 저장됨
      if (el.tagName === 'INPUT' && el.getAttribute('role') === 'combobox' && el.closest('[data-field-path="_systemfield_location"]')) {
        const field = scalarField('city');
        if (field) return { list: null, field, score: 100 };
      }
    } },
    { id: 'edu-date-selects', why: '학력 시작·끝 월/연도 목록', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      // Ashby 학력 기간은 "Start Date"·"End Date" 아래에 월 이름·연도 선택목록이 나뉘어 있음.
      // 의미 있는 name/id가 없으므로 교육 날짜 구역과 선택지 모양을 함께 확인해 기존 학력 날짜에 연결.
      if (el.tagName === 'SELECT') {
        const box = el.closest('[class*="educationFlexField"]');
        const label = norm(box ? cellText(box) : '');
        const dateKey = label.startsWith('startdate') ? 'start' : label.startsWith('enddate') ? 'end' : '';
        if (dateKey) {
          const options = [...el.options].map(o => norm(o.text || o.value));
          const isMonth = options.some(x => /^(january|february|march|april|may|june|july|august|september|october|november|december)$/.test(x));
          const isYear = options.some(x => /^\d{4}$/.test(x));
          const suffix = isMonth ? 'Month' : isYear ? 'Year' : '';
          const field = suffix && LISTS.find(l => l.key === 'education').fields.find(f => f.key === dateKey + suffix);
          if (field) return { list: 'education', field, score: 100 };
        }
      }
    } },
    { id: 'edu-ym-selects', why: '입학·졸업 연도/월이 나뉜 목록(칸 자체 이름표 또는 mtrc·grdt)', run: ({ el, section }) => {
      // 이름표 '입학/졸업 연도' 하나에 목록 네 칸: 칸마다 다른 title·aria-label('고등학교 입학월')이나 name 끝마디(mtrcYy·grdtMm)로 구분.
      // '고등학교 입학연도'의 '학교'가 학교명 칸으로 잡히기 전에 판단
      if (el.tagName !== 'SELECT') return;
      const own = norm(el.getAttribute('aria-label') || el.title || ''), last = (el.name || '').split('.').pop();
      const byTitle = /편입/.test(own) ? null : own.match(/(입학|졸업)(예정)?(년도|연도|년|월)$/), byName = last.match(/^(mtrc|grdt)(yy|yyyy|mm)$/i);
      const key = byTitle && (section === 'education' || /학교|대학/.test(own) || byName) ? (byTitle[1] === '입학' ? 'start' : 'end') : byName ? (/^mtrc/i.test(last) ? 'start' : 'end') : '';
      if (key) return { list: 'education', field: LISTS.find(l => l.key === 'education').fields.find(f => f.key === key), score: 100 };
    } },
    { id: 'school-search', why: '학교 검색 칸', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      // 학교 검색 칸: 학교명을 넣고 Enter (결과에서 고르는 것은 사용자)
      if (el.tagName === 'INPUT' && (el.type === 'search' || /학교검색|학교명을?검색/.test(d)) && (section === 'education' || /학교/.test(d))) return { list: 'education', field: { key: 'schoolSearch', type: 'search', label: '학교 검색' }, score: 60 };
    } },
    { id: 'attr-list', why: '칸 name·id 단어(ATTR_LIST)', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      const byAttr = el.tagName !== 'TEXTAREA' && attrList(el);
      if (byAttr) return byAttr;
    } },
    { id: 'local-talent', why: '비수도권 지역인재', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      if ((el.tagName === 'SELECT' || el.type === 'radio') && /비수도권/.test(d) && /지역인재/.test(d)) {
        const field = scalarField('localTalent');
        if (field) return { list: null, field, score: 100 };
      }
    } },
    { id: 'career-years-radio', why: '경력 연차 라디오', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      // 선택지 글자만 있는 경력 연차 라디오(1년 미만/1~2년/2~5년/직접입력). 회사별 예/아니오 질문은 여기에 넣지 않음
      if (el.type === 'radio' && /1년미만/.test(d) && /직접입력/.test(d)) {
        const field = LISTS.find(l => l.key === 'career').fields.find(f => f.key === 'years');
        if (field) return { list: 'career', field, score: 100 };
      }
    } },
    { id: 'name-hints', why: 'name·id 힌트(nameHint 등)', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      {
        const an = ((el.name || '') + ' ' + (el.id || '')).toLowerCase();
        const F = k => scalarField(k);
        // 그리팅 컴퓨터 활용능력 프로그램명: 내 정보에 맞는 항목이 없어 교육 과정명으로 잡히지 않게 제외(칸 알려 주기로 연결 가능)
        if (/computerskills.*\.programname$/i.test(el.name || '')) return { skip: true };
        const hint = nameHint(el); if (hint) return hint.skip ? hint : { ...hint, score: 96 };
        if (/^country$/i.test(el.id || '') && el.matches('input[role="combobox"]')) { const f = F('nationality'); if (f) return { list: null, field: f, score: 96 }; }
        // Ashby: 성명 한 칸(_systemfield_name, Name/Legal Name)은 해외 지원서라 영문 성명. 전화 칸(type=tel, Phone)은 휴대폰
        if (el.tagName === 'INPUT' && /^_systemfield_name$/.test(el.name || el.id || '')) { const f = F('nameEn'); if (f) return { list: null, field: f, score: 96 }; }
        if (el.tagName === 'INPUT' && el.type === 'tel' && /phone/.test(d) && !/emergency|home|work|office|비상|긴급|자택|회사|verif|code|otp|인증/.test(d) && !isHardSkip(d)) { const f = F('phone'); if (f) return { list: null, field: f, score: 96 }; }
        if (el.type === 'radio' && /army|milit/.test(an) && !/vet|dis/.test(an)) return { list: null, field: F('military'), score: 95 };
        if (el.type === 'radio' && el.name) { const o2 = norm([...document.querySelectorAll(`input[type=radio][name="${CSS.escape(el.name)}"]`)].map(r => textOf((r.id && document.querySelector(`label[for="${CSS.escape(r.id)}"]`)) || r.closest('label') || r.parentElement)).join('|')); if (/경력있음/.test(o2) && /경력없음|신입/.test(o2) || /^신입\|경력$|^경력\|신입$/.test(o2)) return { list: null, field: F('careerStatus'), score: 95 }; }
        // 지원경로 질문: 보기에 잡코리아·사람인·인크루트 같은 채용 사이트 이름이 있는 라디오 묶음 (그리팅 추가질문 8곳)
        if (el.type === 'radio' && el.name) { const opts = [...document.querySelectorAll(`input[type=radio][name="${CSS.escape(el.name)}"]`)].map(r => { const l = (r.id && document.querySelector(`label[for="${CSS.escape(r.id)}"]`)) || r.closest('label'); return textOf(l || r.parentElement); }).join(' '); if ((opts.match(/잡코리아|사람인|인크루트|링커리어|원티드|캐치|자소설/g) || []).length >= 2) return { list: null, field: F('applySource'), score: 95 }; }
        if (el.tagName === 'INPUT' && el.type !== 'radio' && /army_?(str|start)/.test(an)) return { list: null, field: F('militaryStart'), score: 95 };
        if (el.tagName === 'INPUT' && el.type !== 'radio' && /army_?end/.test(an)) return { list: null, field: F('militaryEnd'), score: 95 };
        if (el.tagName === 'INPUT' && /last[-_]?name|family[-_]?name|surname|first[-_]?name|given[-_]?name/.test(an))
          return { list: null, field: F(/eng/.test(an) || /영문|영어/.test(d) ? 'nameEn' : 'name'), score: 95 };
        // 이메일 아이디 칸 (CJ 등: email_id). '아이디' 금지어는 로그인 아이디용이라 여기서는 예외
        if (el.tagName === 'INPUT' && (/(^|[^a-z])e?mail_?(id|local)\b/.test(an) || /이메일아이디|메일id/.test(d))) return { list: null, field: F('email'), score: 95 };
      }
    } },
    { id: 'registered-address', why: '주민등록지 주소·우편번호 칸은 주소 찾기 흐름이 맡음(일반 주소 칸으로 채우지 않음)', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      if (/주민등록/.test(d) && /주소|우편|소재지|address|postal|zip/.test(d) && !/번호$/.test(d.replace(/우편번호/g, ''))) return { skip: true };
    } },
    { id: 'skip-words', why: '이름표의 제외 단어(SKIP)', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      if (SKIP.some(s => d.includes(norm(s)) && !(norm(s) === '주민등록' && rrnBirthOnly(d)))) return { skip: true };
    } },
    { id: 'placeholder-date', why: '칸 안 안내글이 날짜 항목 이름', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      // 칸 안 안내글이 날짜 항목 이름 그대로면(입대일·제대일 등) 그 항목으로 확정. 근처 오류 문구('복무기간을 입력해주세요')에 끌려 기간으로 오인식하는 것 방지
      const ph = norm(el.placeholder || '');
      if (ph && el.tagName === 'INPUT') {
        const exact = SCALAR_FIELDS.find(f => (f.type === 'date' || f.type === 'month') && f.kw.some(k => norm(k) === ph));
        if (exact) return { list: null, field: exact, score: 90 };
      }
    } },
    { id: 'label-score', why: '이름표·구역 점수(가장 긴 단어) → name·id 영문 단어', run: ({ el, desc, d, attr, section, textInput, registeredAddress, nameAttr }) => {
      let best = null;
      const isChoice = el.tagName === 'SELECT' || el.type === 'radio';
      const plainEmailCombo = el.tagName === 'INPUT' && el.type === 'text' && el.getAttribute('role') === 'combobox'
        && /^(?:이메일주소|emailaddress)$/.test(d) && !(el.closest && el.closest('[class*="select__control"]'));
      const emailBoxOk = el.tagName === 'SELECT' ? [...el.options].some(o => /\.(com|net|kr|co|org)\b|직접\s*입력/i.test(o.text + ' ' + o.value))
        : (!(el.type === 'radio' || el.type === 'checkbox' || el.getAttribute('role') === 'combobox' || (el.closest && el.closest('[class*="select__control"]')))) || plainEmailCombo;
      const consider = (cand, score) => {
        if (cand.field.type === 'period' && isChoice) return; // 기간 쌍은 날짜 칸에만
        // 이메일은 글자 칸(또는 도메인 고르는 목록: naver.com·직접입력)에만. '채용 소식을 이메일로 받기' 같은 예/아니오 목록·선택 목록(Agoda)에는 잇지 않음
        if (cand.field.type === 'email' && !emailBoxOk) return;
        if (cand.field.type === 'period' && /입대|전역|제대|입학|졸업|입사|퇴사|시작일|종료일/.test(d)) return; // '입대일자'처럼 한쪽 날짜면 기간 칸 아님
        if (score > 0 && (!best || score > best.score)) best = { ...cand, score };
      };
      const phN = el.tagName !== 'SELECT' ? norm(el.placeholder || '') : '';
      // 1) 해당 구역의 여러 줄 항목
      for (const l of LISTS) {
        if (section && section !== l.key) continue;
        for (const f of l.fields) {
          let s = scoreField(f, d);
          if (!section && s < 3) s = 0; // 구역을 모를 때는 '자격증명'처럼 분명한 단어만
          // 구역 안에서는 칸 안 안내글(나인하이어: 회사명·입사일·직급/직책·근무부서)이 묶음 제목('고용형태' 등)보다 정확함
          if (phN && (!section || section === l.key)) { const sp = scoreField(f, phN); if (sp >= 2) s = Math.max(s, sp + 6); }
          consider({ list: l.key, field: f }, s + (section && s > 0 ? 10 : 0)); // 구역 가산점은 이름표가 맞을 때만(빈 이름표·'비고'·'순번' 칸에 첫 항목이 들어가지 않게)
        }
      }
      // 2) 단일 항목
      for (const f of SCALAR_FIELDS) consider({ list: null, field: f }, scoreField(f, d));
      if (!best && (el.tagName === 'SELECT' || el.type === 'radio')) {
        // 3) "기초생활 수급자 여부(…)"처럼 위쪽에 긴 질문 문장이 있는 선택형 칸
        const q = norm(groupTitle(el.closest('label') || el, 160));
        for (const f of SCALAR_FIELDS) if (f.type === 'select') consider({ list: null, field: f }, scoreField(f, q));
        if (best) best.fromQuestion = true;
      }
      if (!best) {
        // 4) name/id 속성 (영문 이름만). 등본상·영구 주소 칸(registeredAddress.postalCode 등)은 현주소 우편번호로 채우지 않음
        if (/등본|영구주소/.test(d) || /registered|permanent/.test(attr)) return null;
        const ATTR = { militaryStart: /milit\w*start|enlist|mil\w*_?s(tart)?_?d(ate|t)/, militaryEnd: /milit\w*end|discharge_?d(ate|t)|mil\w*_?e(nd)?_?d(ate|t)/, militaryRank: /milit\w*(rank|position)/, militarySpecialty: /militaryrole|milit\w*special/, militaryBranch: /milit\w*branch/, militaryDischarge: /discharge(code|type)/, name: /^(user)?(kor)?name$|^nm$|kor_?nm/, nameHanja: /chinese_?name|hanja_?name|hanmun_?name/, email: /e?mail/, phone: /hp|mobile|cell|phone/, birth: /birth|brth/, zip: /zip|post/, nameEn: /eng.?n(a)?m|english_?name|name_?en(g)?\b/ };
        for (const [key, re] of Object.entries(ATTR)) if (re.test(attr)) { const f = scalarField(key); return { list: null, field: f, score: 1 }; }
      }
      return best;
    } },
  ];
  function matchContext(el, desc, section) {
    const d = norm(desc);
    const attr = norm((el.name || '') + ' ' + (el.id || ''));
    return { el, desc, d, attr, section,
      textInput: el.tagName === 'INPUT' && ['text', 'tel'].includes(el.type),
      registeredAddress: /등본|주민등록|영구주소|registered|permanent/.test(d + ' ' + attr),
      nameAttr: ((el.name || '') + ' ' + (el.id || '')).toLowerCase() };
  }
  function match(el, desc, section) {
    const c = matchContext(el, desc, section);
    for (const r of MATCH_RULES) {
      const res = r.run(c);
      if (res === undefined) continue;
      return res ? { ...res, rule: r.id } : null;
    }
    return null;
  }

  PF.add('rules', {
    SKIP, NAME_HINTS, nameHint, FW_ID, frameworkIdHint, scoreField, birthInputPart, birthFieldContext, ATTR_LIST, attrList, MATCH_RULES, matchContext,
    match
  });
})(window.PubFillEngine);
