// 내 정보 항목 정의. 설정 화면(options.js)과 입력 엔진(engine/)이 함께 씁니다.
// kw: 칸 옆 글자에 이 단어가 들어 있으면 이 항목으로 봅니다 (공백 무시, 소문자 비교)
// ex: 이 단어가 들어 있으면 이 항목이 아닙니다
// section: 학력·자격증처럼 화면의 구역 제목으로 구분해야 하는 항목
// type: text | date | month | select(choices) | phone | email
(function (root) {
  const SCALAR = [
    { group: '인적사항', fields: [
      { key: 'name', label: '성명(한글)', kw: ['성명', '이름', '지원자명'], ex: ['영문', '한자', '한문', '영어', '회사', '학교', '기관', '자격', '보호자', '추천', '부모', '시험', '교육', '과정', '파일', '대학', '아이디'] },
      { key: 'nameEn', label: '성명(영문)', kw: ['영문성명', '영문이름', '영문명', '성명(영문)', '이름(영문)', '영어성명', '영어이름', '성명(영어)', '이름(영어)', 'englishname'] },
      { key: 'nameHanja', label: '성명(한자)', kw: ['한자성명', '한자이름', '성명(한자)', '이름(한자)', '한문성명', '한문이름', '성명(한문)', '이름(한문)', '한자'] },
      { key: 'birth', label: '생년월일', type: 'date', kw: ['생년월일', '생일', 'birth'] },
      // 주민등록번호: 다른 내 정보와 같이 암호화해 이 컴퓨터에만 저장하고 지원서 칸에 채움(밖으로 보내지 않음). 설정 화면에서는 가려서 표시(secret)
      { key: 'rrn', label: '주민등록번호', type: 'rrn', secret: true, placeholder: '000000-0000000', kw: ['주민등록번호', '주민번호', '주민등록', 'residentregistrationnumber'], ex: ['생년월일', '주소', '우편', '등본', '거주', '소재지'] },
      { key: 'gender', label: '성별', type: 'select', choices: ['', '남', '여'], kw: ['성별'] },
      { key: 'nationality', label: '국적', placeholder: '대한민국', kw: ['국적', 'country', 'nationality'] },
      // 거주 국가(해외 지원서 'currently based' 질문): 저장하지 않고 채울 때 주소가 한국 주소면 '대한민국'으로 계산(fill.js derive)
      { key: 'residenceCountry', label: '거주 국가', hidden: true, derived: true, kw: ['거주국가', '거주국', '거주지국가', 'countryofresidence', 'residencecountry', 'currentlybased', 'currentlylocated', 'whatisyourlocation', 'countryyouliveinnow', 'countrywhereyoulive'] },
      { key: 'phone', label: '휴대폰', type: 'phone', placeholder: '010-1234-5678', kw: ['휴대폰', '휴대전화', '핸드폰', '이동전화', '연락처', 'mobile', 'cellphone'], ex: ['비상', '긴급', '보호자', '자택', '집', '인증', '회사', '추천', '유선'] },
      { key: 'tel', label: '자택전화', type: 'phone', kw: ['자택전화', '집전화', '전화번호(자택)', '유선전화', '일반전화', 'telephonenumber'] },
      { key: 'emergencyPhone', label: '비상연락처', type: 'phone', kw: ['비상연락', '긴급연락'] },
      { key: 'email', label: '이메일', type: 'email', kw: ['이메일', 'e-mail', 'email', '전자우편', '메일'], ex: ['확인', '재입력', '수신'] },
      // 주소 이름은 사이트마다 다름: 현주소·실거주지·현거주지·현재 주소 / 주민등록지·주민등록상 주소·등본상 주소·영구주소. 주민등록 쪽 칸은 현주소로 채우지 않음(주민등록 칸은 fill.js가 '주소 찾기'로만 넣음)
      { key: 'zip', label: '우편번호', kw: ['우편번호', 'zipcode', 'zip'], ex: ['등본', '영구주소'] },
      { key: 'address1', label: '주소', kw: ['주소', '기본주소', '도로명', '현주소', '거주지', '실거주지', '현거주지', '실제거주지', '현재주소', '거주지주소'], ex: ['이메일', '상세', '나머지', '우편', 'mail', 'ip', 'url', '홈페이지', '블로그', '등본', '영구주소'] },
      { key: 'addressEn', label: '주소(영문, 영문 이력서용)', placeholder: '79 Eulji-ro, Jung-gu, Seoul', kw: [] },
      { key: 'address2', label: '상세주소', kw: ['상세주소', '나머지주소', '주소상세', '상세'] , needWith: '주소', ex: ['등본', '영구주소'] },
      // 주민등록지: 기본은 현주소와 같음(지원서의 주민등록지 묶음을 현주소로 채움). '다른 주소'면 아래 세 칸을 씀. 글자 규칙(kw)으로는 찾지 않고 fill.js가 '주민등록' 묶음의 주소 찾기로 넣음
      { key: 'regSame', label: '주민등록지', type: 'select', choices: ['현주소와 같음', '다른 주소'], kw: [] },
      { key: 'regZip', label: '주민등록지 우편번호', showWhen: ['regSame', '다른 주소'], kw: [] },
      { key: 'regAddress1', label: '주민등록지 주소', placeholder: '서울특별시 중구 을지로 79', showWhen: ['regSame', '다른 주소'], kw: [] },
      { key: 'regAddress2', label: '주민등록지 상세주소', showWhen: ['regSame', '다른 주소'], kw: [] },
      { key: 'city', label: '거주 도시(영문)', placeholder: 'Seoul', kw: ['location(city)', 'currentlocation', 'currentcity', 'cityofresidence', '거주도시', '위치(도시)'] },
    ]},
    { group: '병역', fields: [
      { key: 'military', label: '병역구분', type: 'select', choices: ['', '군필', '미필', '면제', '비대상', '복무중'], kw: ['병역구분', '병역사항', '병역여부', '병역', '군필여부'] },
      { key: 'militaryType', label: '복무형태', type: 'select', choices: ['', '현역병', '상근예비역', '사회복무요원', '전문연구요원', '산업기능요원', '장교', '부사관'], kw: ['복무형태', '복무구분', '역종', '병역구분'] },
      { key: 'militaryBranch', label: '군별', kw: ['군별', '복무군', '군구분', '군종', '병역(군별)'] },
      { key: 'militaryRank', label: '최종계급', kw: ['계급', '최종계급', '병역(계급)'] },
      { key: 'militaryStart', label: '입대일', type: 'date', kw: ['입대일', '입영일', '복무시작', '복무기간시작'] },
      { key: 'militaryEnd', label: '전역일', type: 'date', kw: ['전역일', '제대일', '소집해제일', '복무종료', '복무기간종료'] },
      { key: 'militarySpecialty', label: '병과(특기)', kw: ['병과', '군사특기', '병과(특기)'] },
      { key: 'militaryMonths', label: '복무 개월 버튼 (18/21/24 개월 버튼이 있는 사이트)', type: 'select', choices: ['', '18', '21', '24'], kw: ['복무개월수'] },
      { key: 'militaryDischarge', label: '제대구분', type: 'select', choices: ['', '만기제대', '소집해제', '의가사제대', '의병제대', '기타'], kw: ['제대구분', '전역구분', '제대사유', '전역사유'] },
      // "복무기간" 이름표 하나에 칸 두 개(시작~종료)인 경우. 설정 화면에는 보이지 않음
      { key: 'militaryPeriod', label: '복무기간', type: 'period', from: 'militaryStart', to: 'militaryEnd', hidden: true, kw: ['복무기간', '군복무기간', '병역기간'] },
    ]},
    { group: '온라인 프로필 · 현재 직장 (해외 지원서용)', fields: [
      { key: 'linkedin', label: 'LinkedIn 주소', placeholder: 'https://www.linkedin.com/in/...', kw: ['linkedin', '링크드인'] },
      { key: 'twitter', label: 'Twitter / X 주소', placeholder: 'https://...', kw: ['twitterurl', 'twitter', '트위터'], ex: ['company', 'employer', '회사', 'username', 'user name', 'handle', '아이디', '사용자 이름'] },
      { key: 'github', label: 'GitHub 주소', placeholder: 'https://github.com/...', kw: ['github', '깃허브'] },
      { key: 'portfolio', label: '포트폴리오 주소', placeholder: 'https://...', kw: ['portfolio', '포트폴리오'] },
      { key: 'website', label: '개인 웹사이트·블로그', placeholder: 'https://...', kw: ['website', 'personalsite', '홈페이지', '블로그', '개인사이트'], ex: ['회사', 'company'] },
      { key: 'currentCompany', label: '현재 회사 (재직 중일 때)', kw: ['currentcompany', 'currentemployer', 'currentorganization', '현재회사', '현직장', '재직회사', '현재직장'] },
    ]},
    { group: '기타', fields: [
      { key: 'hobby', label: '취미', kw: ['취미'] },
      { key: 'talent', label: '특기', kw: ['특기'], ex: ['병과', '군사', '복무'] },
      { key: 'colorBlind', label: '색약여부', type: 'select', choices: ['', '정상', '색약', '색맹'], kw: ['색약', '색맹', '색각'] },
      { key: 'applySource', label: '지원경로 (예: 채용사이트, 지인추천)', kw: ['지원경로', '알게된경로', '알게 된 경로', '지원 경로', 'how did you come across', 'how did you hear about', 'how did you learn about'] },
      { key: 'desiredSalary', label: '희망연봉 (만원)', kw: ['희망연봉', '희망 연봉'] },
      { key: 'careerStatus', label: '신입/경력', type: 'select', choices: ['', '신입', '경력'], kw: ['경력여부', '신입/경력', '경력구분', '경력사항유무'] },
      { key: 'availableDate', label: '입사 가능일', type: 'date', kw: ['입사가능일', '입사 가능일', '근무가능일', '출근가능일'] },
      { key: 'referrerName', label: '추천인 이름', kw: ['추천인이름', '추천인 이름', '추천인성명', '추천인명'] },
      { key: 'referrerRelation', label: '추천인과의 관계', kw: ['추천인과의관계', '추천인과의 관계', '추천 대상자와의 관계', '추천대상자와의관계'] },
      { key: 'referrerOrg', label: '추천인 소속', kw: ['추천인소속', '추천인 소속'] },
    ]},
    { group: '우대사항', fields: [
      { key: 'veteran', label: '보훈대상', type: 'select', choices: ['', '비대상', '대상'], kw: ['보훈', '취업지원대상'] , ex: ['번호', '관계', '비율', '가점'] },
      { key: 'disability', label: '장애여부', type: 'select', choices: ['', '비대상', '대상'], kw: ['장애여부', '장애인여부', '장애구분', '장애'], ex: ['정도', '종류', '등급', '유형'] },
      { key: 'youth', label: '청년(만 15~34세)', type: 'select', choices: ['', '대상', '비대상'], kw: ['청년여부', '청년(만', '청년'], ex: ['인턴', '자립'] },
      { key: 'basicLiving', label: '기초생활수급자', type: 'select', choices: ['', '비대상', '대상'], kw: ['기초생활', '수급자', '차상위', '저소득'] },
      { key: 'singleParent', label: '한부모가족', type: 'select', choices: ['', '비대상', '대상'], kw: ['한부모'] },
      { key: 'defector', label: '북한이탈주민', type: 'select', choices: ['', '비대상', '대상'], kw: ['북한이탈', '탈북'] },
      { key: 'multicultural', label: '다문화가족', type: 'select', choices: ['', '비대상', '대상'], kw: ['다문화'] },
      { key: 'careerBreak', label: '경력단절여성', type: 'select', choices: ['', '비대상', '대상'], kw: ['경력단절'] },
      { key: 'selfReliance', label: '자립준비청년', type: 'select', choices: ['', '비대상', '대상'], kw: ['자립준비', '보호종료', '보호조치'] },
      { key: 'relocatedTalent', label: '이전지역인재', type: 'select', choices: ['', '비대상', '대상'], kw: ['이전지역인재', '이전지역', '혁신도시'] },
      { key: 'localTalent', label: '비수도권 지역인재', type: 'select', choices: ['', '비대상', '대상'], kw: ['비수도권', '지역인재'], ex: ['이전지역', '혁신도시'] },
    ]},
  ];

  // 여러 줄로 들어가는 항목. 화면에서 n번째로 나오는 칸에 n번째 항목을 넣습니다.
  const LISTS = [
    { key: 'education', label: '학력', section: ['학력', '학교', '교육사항(학력)'], fields: [
      { key: 'level', label: '구분', type: 'select', choices: ['', '고등학교', '전문대학', '대학교', '대학원(석사)', '대학원(박사)'], kw: ['학력구분', '학교구분', '학위', '과정'] },
      { key: 'school', label: '학교명', kw: ['학교명', '학교', '출신교'] },
      { key: 'schoolEn', label: '학교명(영문)', kw: [] },
      { key: 'majorEn', label: '전공(영문)', kw: [] },
      { key: 'major', label: '전공', kw: ['전공', '학과'], ex: ['부전공', '복수', '계열'] },
      { key: 'region', label: '학교소재지', type: 'select', choices: ['', '서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주', '해외'], kw: ['학교소재지', '소재지', '학교지역'] },
      { key: 'track', label: '계열 (예: 인문계, 자연계, 상경계열)', kw: ['계열', '전공계열'], ex: ['학교소재지'] },
      { key: 'dayNight', label: '주간/야간', type: 'select', choices: ['', '주간', '야간'], kw: ['주간/야간', '주야간', '주/야'] },
      { key: 'admission', label: '입학구분', type: 'select', choices: ['', '신입학', '편입학', '재입학'], kw: ['입학구분', '입학유형', '입학형태', '입학방법', '편입여부', '편입학여부', '편입구분', '편입학구분'] },
      { key: 'start', label: '입학일', type: 'month', kw: ['입학일', '입학년월', '입학일자', '입학연월', '입학시기', '입학'], ex: ['입학구분', '입학유형', '입학형태', '입학방법', '편입'] },
      { key: 'end', label: '졸업일', type: 'month', kw: ['졸업일', '졸업년월', '졸업(예정)일', '졸업연월', '졸업시기'] },
      { key: 'status', label: '졸업구분', type: 'select', choices: ['', '졸업', '졸업예정', '재학', '휴학', '수료', '중퇴'], kw: ['졸업구분', '졸업여부', '졸업상태', '학적', '재학여부'] },
      { key: 'degree', label: '학위 (비우면 학교구분으로 자동)', type: 'select', choices: ['', '전문학사', '학사', '석사', '박사'], kw: ['학위구분', '학위종류', '학위과정'] },
      { key: 'gpa', label: '학점', kw: ['평점', '학점', '평균', '성적'], ex: ['만점', '기준', '이수'] },
      { key: 'gpaMax', label: '만점', kw: ['만점', '기준학점'] },
      { key: 'credits', label: '총 이수학점', kw: ['총이수학점', '이수학점'] },
      { key: 'campus', label: '본교/분교', type: 'select', choices: ['', '본교', '분교'], kw: ['본교/분교', '본분교', '분교'] },
      { key: 'research', label: '연구분야', kw: ['연구분야', '연구 분야'] },
      { key: 'advisor', label: '지도교수', kw: ['지도교수', '지도 교수'] },
      { key: 'period', label: '기간', type: 'period', from: 'start', to: 'end', hidden: true, kw: ['재학기간', '학업기간', '수학기간'] },
      // 해외 지원서(Greenhouse)처럼 입학·졸업을 연도 칸과 월 칸으로 나눠 받는 경우: 입학일·졸업일에서 꺼내 씀(화면에는 안 보임)
      { key: 'startYear', label: '입학 연도', type: 'yearOf', from: 'start', hidden: true, kw: [] },
      { key: 'startMonth', label: '입학 월', type: 'monthNameOf', from: 'start', hidden: true, kw: [] },
      { key: 'endYear', label: '졸업 연도', type: 'yearOf', from: 'end', hidden: true, kw: [] },
      { key: 'endMonth', label: '졸업 월', type: 'monthNameOf', from: 'end', hidden: true, kw: [] },
    ]},
    { key: 'certificates', label: '자격증', section: ['자격', '면허'], fields: [
      { key: 'name', label: '자격증명', kw: ['자격증명', '자격명', '자격증', '자격종류', '종목', '면허명', '명칭', '자격(면허)', '자격내용', '면허내용'], ex: ['주관', '발급', '발행', '시행'] },
      { key: 'nameEn', label: '자격증명(영문)', kw: [] },
      { key: 'grade', label: '등급', kw: ['등급', '급수'] },
      { key: 'issuer', label: '발급기관', kw: ['주관처', '주관기관', '발급기관', '발행기관', '시행기관', '발행처', '발급처', '기관'] },
      { key: 'date', label: '취득일', type: 'date', kw: ['취득일', '취득년월', '합격일', '취득연월', '취득'] },
      { key: 'number', label: '자격번호', kw: ['자격번호', '자격증번호', '등록번호', '관리번호', '번호'] },
    ]},
    { key: 'languages', label: '어학', section: ['어학', '외국어', '공인영어'], fields: [
      { key: 'language', label: '외국어 (예: 영어)', kw: ['외국어', '언어선택', '언어'], ex: ['시험', '점수', '등급', '성적', '수준'] },
      { key: 'speak', label: '회화 수준', type: 'select', choices: ['', '상', '중', '하'], kw: ['회화수준', '회화'] },
      { key: 'write', label: '작문 수준', type: 'select', choices: ['', '상', '중', '하'], kw: ['작문수준', '작문'] },
      { key: 'read', label: '독해 수준', type: 'select', choices: ['', '상', '중', '하'], kw: ['독해수준', '독해'] },
      { key: 'org', label: '시험 주최기관 (예: ETS, YBM)', kw: ['주최기관', '시험주관', '시행처'] },
      { key: 'test', label: '시험명', kw: ['시험명', '시험종류', '어학시험', '외국어시험', '종류', '시험'] },
      { key: 'score', label: '점수/등급', kw: ['점수', '등급', '성적', '급수'] },
      { key: 'date', label: '응시일', type: 'date', kw: ['응시일', '취득일', '시험일', '응시'] },
      { key: 'number', label: '수험번호', kw: ['수험번호', '등록번호', '번호'] },
    ]},
    { key: 'career', label: '경력', section: ['경력', '근무', '경험'], fields: [
      { key: 'type', label: '고용형태', type: 'select', choices: ['', '정규직', '계약직', '인턴', '아르바이트', '프리랜서'], kw: ['고용형태', '근무형태', '고용구분', '채용형태', '고용유형'] },
      { key: 'company', label: '회사명', kw: ['회사명', '기관명', '근무처', '직장명', '회사', '기관'] },
      { key: 'companyEn', label: '회사명(영문)', kw: [] },
      { key: 'positionEn', label: '직위(영문)', kw: [] },
      { key: 'dutyEn', label: '담당업무(영문)', kw: [] },
      { key: 'dept', label: '부서', kw: ['부서', '소속'] },
      { key: 'position', label: '직위', kw: ['직위', '직급', '직책'] },
      { key: 'start', label: '시작일', type: 'date', kw: ['입사', '시작', '근무시작', '부터'] },
      { key: 'end', label: '종료일', type: 'date', kw: ['퇴사', '종료', '근무종료', '까지'] },
      { key: 'salary', label: '연봉 (만원)', kw: ['직전연봉', '최종연봉', '연봉'], ex: ['희망'] },
      { key: 'reason', label: '퇴직사유', kw: ['퇴직사유', '퇴사사유', '이직사유'] },
      { key: 'years', label: '경력 연차', type: 'select', choices: ['', '1년 미만', '1~2년', '2~5년', '5~10년', '10년 이상'], kw: ['경력연차', '총경력', '경력기간선택'] },
      { key: 'duty', label: '담당업무', kw: ['담당업무', '업무내용', '직무내용', '담당', '업무'] },
      { key: 'period', label: '기간', type: 'period', from: 'start', to: 'end', hidden: true, kw: ['근무기간', '재직기간', '경력기간'] },
    ]},
    { key: 'trainings', label: '교육이수', section: ['교육이수', '교육사항', '직업교육', '교육훈련', '교육'], fields: [
      { key: 'name', label: '교육명', kw: ['교육명', '과정명', '교육과정', '프로그램명'] },
      { key: 'org', label: '교육기관', kw: ['교육기관', '기관명', '기관'] },
      { key: 'start', label: '시작일', type: 'date', kw: ['시작', '부터'] },
      { key: 'end', label: '종료일', type: 'date', kw: ['종료', '수료', '까지'] },
      { key: 'hours', label: '시간', kw: ['교육시간', '이수시간', '시간'] },
      { key: 'period', label: '기간', type: 'period', from: 'start', to: 'end', hidden: true, kw: ['교육기간', '이수기간', '훈련기간'] },
    ]},
    { key: 'projects', label: '프로젝트', section: ['프로젝트'], fields: [
      { key: 'name', label: '프로젝트명', kw: ['프로젝트명', '과제명'] },
      { key: 'client', label: '발주처', kw: ['발주처', '고객사'] },
      { key: 'start', label: '시작일', type: 'date', kw: ['프로젝트기간', '시작'] },
      { key: 'end', label: '종료일', type: 'date', kw: ['종료'] },
      { key: 'role', label: '참여 역할', kw: ['참여역할', '역할'] },
      { key: 'share', label: '기여도 (%)', kw: ['기여도', '참여율', '%'] },
      { key: 'desc', label: '프로젝트 내용', kw: ['프로젝트내용', '수행내용'] },
    ]},
    { key: 'awards', label: '수상', section: ['수상', '상훈'], fields: [
      { key: 'name', label: '상훈명', kw: ['상훈명', '수상명', '상이름'] },
      { key: 'nameEn', label: '상훈명(영문)', kw: [] },
      { key: 'org', label: '수여기관', kw: ['수여기관', '시상기관', '주최'] },
      { key: 'date', label: '수상일', type: 'date', kw: ['수상일', '수상일자', '수상연월'] },
      { key: 'desc', label: '수상 내역', kw: ['수상내역', '수상내용'] },
    ]},
    { key: 'activities', label: '대외활동', section: ['대외활동', '동아리', '봉사활동'], fields: [
      { key: 'type', label: '활동 구분 (예: 동아리, 봉사, 대외활동)', kw: ['활동구분', '활동유형'] },
      { key: 'org', label: '기관·조직명', kw: ['기관및조직명', '기관 및 조직명', '활동기관', '조직명', '단체명'] },
      { key: 'role', label: '역할', kw: ['역할', '직책'] },
      { key: 'start', label: '시작일', type: 'date', kw: ['활동기간', '시작'] },
      { key: 'end', label: '종료일', type: 'date', kw: ['종료'] },
      { key: 'desc', label: '활동 내용', kw: ['활동내역', '활동내용'] },
    ]},
    { key: 'overseas', label: '해외경험', section: ['해외경험', '해외연수', '해외활동'], fields: [
      { key: 'purpose', label: '목적 (예: 어학연수)', kw: ['해외경험목적', '경험목적', '연수목적'] },
      { key: 'period', label: '기간 (출국일)', type: 'date', kw: ['해외경험기간', '연수기간', '출국일', '출국'] },
      { key: 'end', label: '입국일', type: 'date', kw: ['입국일', '입국'] },
    ]},
    { key: 'skills', label: '컴퓨터 활용능력', section: ['활용능력', '컴퓨터활용', 'oa능력'], fields: [
      { key: 'category', label: '구분 (예: 문서작성)', kw: ['활용능력구분', '능력구분'] },
      { key: 'level', label: '수준', type: 'select', choices: ['', '상', '중', '하'], kw: ['활용수준'] },
    ]},
  ];

  // 웹과 문서의 정규화 방식은 각각 유지한다. 정적 사전만 최초 비교 시 가공한다.
  function createFieldScorer(norm) {
    const cache = new WeakMap();
    return function scoreField(field, text) {
      let terms = cache.get(field);
      if (!terms) {
        terms = { exclude: field.ex?.map(norm), required: field.needWith && norm(field.needWith), words: field.kw.map(norm) };
        cache.set(field, terms);
      }
      if (terms.exclude?.some(word => text.includes(word))) return 0;
      if (terms.required && !text.includes(terms.required)) return 0;
      let best = 0;
      for (const word of terms.words) if (text.includes(word)) best = Math.max(best, word.length);
      return best;
    };
  }

  root.PUBFILL_SCHEMA = { SCALAR, LISTS, createFieldScorer };
})(typeof window !== 'undefined' ? window : globalThis);
