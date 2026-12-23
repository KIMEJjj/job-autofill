(async () => {
  const t = window.__pubShape().text, bad = ['홍길동', '길동', '서울', '중구', '을지로', '테스트', '군필', 'hong', 'gildong', 'testuser', 'gmail', '010', '1234', '5678', '2026', '118', '0042', '1999', '1001', '구혼리'].filter(x => t.toLowerCase().includes(x));
  const need = ['성명(한글)', '전화번호', '현주소', '학교정보', '학교명을 검색해주세요', 'id="TEL1"', '등록하기', 'role="listbox"', '비대상', '펼쳐진 창'].filter(x => !t.includes(x));
  return `leak=${bad.join(',')} lost=${need.join(',')}`;
})()
