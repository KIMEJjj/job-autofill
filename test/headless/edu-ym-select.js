// 입학·졸업 연도/월 목록 네 칸이 학교 종류에 맞는 줄로 채워지는지. 전문대학이 없으면 그 구역은 비움
(async () => {
  const E = window.SAMPLE.education, junior = { level: '전문대학', school: '테스트전문대학', start: '2018-03', end: '2020-02', status: '졸업' };
  const read = () => ['highSchl', 'cllg', 'unvs'].map(k => ['mtrcYy', 'mtrcMm', 'grdtYy', 'grdtMm'].map(f => document.querySelector(`[name="rnaLeduDTO.${k}LeduDTOList[0].${f}"]`).value).join('.')).join('/');
  const run = async education => {
    document.querySelectorAll('select').forEach(s => { s.selectedIndex = 0; });
    await window.__pubFill({ ...window.SAMPLE, education }, {}); await new Promise(r => setTimeout(r, 80)); return read();
  };
  return `univ=${await run(E)} junior=${await run([E[0], junior])} schools=${[...document.querySelectorAll('.schlNm')].map(i => i.value).join('')}`;
})()
