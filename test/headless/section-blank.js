// 구역 가산점 재현: 이름표가 맞는 칸(학교명·전공·회사명·자격증명·시험명)만 채우고, 비고·순번·빈 이름표 칸은 비워야 함
(async () => {
  await window.__pubFill(window.SAMPLE, {});
  const v = n => document.querySelector(`[name="${n}"]`).value;
  return ['eduSchool1', 'eduMajor1', 'eduNote1', 'carCompany1', 'carNote1', 'certSeq1', 'certName1', 'x1', 'langTest1'].map(n => n + '=' + v(n)).join(' ');
})()
