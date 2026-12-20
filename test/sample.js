// 시험용 가짜 정보 (실제 개인정보 아님)
window.SAMPLE = {
  name: '홍길동', nameEn: 'HONG GILDONG', birth: '1999-03-07', gender: '남', applySource: '채용사이트',
  // 가짜 주민등록번호: 뒷자리 첫 숫자를 0으로 해 실제 번호 형식(guard.py 검사)과 겹치지 않게 함. 앞뒤 나눔 확인용으로 숫자를 모두 다르게
  rrn: '991231-0123456',
  phone: '010-1234-5678', emergencyPhone: '010-9876-5432', email: 'testuser@gmail.com',
  linkedin: 'https://www.linkedin.com/in/test-user', twitter: 'https://x.com/test-user', github: 'https://github.com/test-user', portfolio: 'https://test-user.example.com', currentCompany: '테스트공사', tel: '02-123-4567',
  zip: '04524', address1: '서울특별시 중구 을지로 79', address2: '101동 1001호', city: 'Seoul',
  military: '군필', militaryBranch: '육군', militaryRank: '병장', militaryStart: '2019-05-01', militaryEnd: '2020-11-30',
  veteran: '비대상', disability: '비대상',
  education: [
    { level: '고등학교', school: '테스트고등학교', start: '2015-03', end: '2018-02', status: '졸업' },
    { level: '대학교', school: '테스트대학교', schoolEn: 'Test University', major: '경영학과', majorEn: 'Business Administration', start: '2018-03', end: '2025-02', status: '졸업', gpa: '3.85', gpaMax: '4.5', research: '경영학', advisor: '김테스트' }
  ],
  certificates: [
    { name: '컴퓨터활용능력 1급', issuer: '대한상공회의소', date: '2023-08-11', number: '23-K9-012345' },
    { name: '한국사능력검정시험 1급', issuer: '국사편찬위원회', date: '2024-02-20', number: '2401-000123' }
  ],
  languages: [ { test: 'TOEIC', score: '900', date: '2024-06-10', number: '1234567' } ],
  career: [ { company: '테스트공사', dept: '경영지원팀', position: '인턴', start: '2025-01-02', end: '2025-06-30', duty: '문서 관리 및 행정 지원', years: '1년 미만' } ],
  overseas: [ { purpose: '어학연수', period: '2019-07-01' } ],
  skills: [ { category: '문서작성', level: '상' } ]
};
