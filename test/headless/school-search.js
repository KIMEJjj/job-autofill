(async () => {
  const E = window.SAMPLE.education, p = { ...window.SAMPLE, education: [
    { ...E[0], level: '고등학교', school: '테스트고등학교', region: '서울', track: '인문계', dayNight: '주간', status: '졸업', start: '2015-03', end: '2018-02' },
    { ...E[1], level: '대학교', school: '테스트대학교', track: '자연계', campus: '본교', degree: '', admission: '편입학', status: '졸업', start: '2018-03', end: '2024-02' }] };
  if (/none=1/.test(location.search)) p.education[0].school = '없는고등학교';
  const a = await window.__pubFill(p, {}); await new Promise(r => setTimeout(r, 700));
  const b = await window.__pubFill(p, { overwrite: false, keepMarks: true }); await new Promise(r => setTimeout(r, 1200));
  return [...document.querySelectorAll('.blk')].map(s => { const i = s.querySelector('input[placeholder^="학교명"]');
    return [i.dataset.ok || '-', i.dataset.pubfill, s.querySelector('.s').value, s.querySelector('.e').value, ...[...s.querySelectorAll('.dd')].map(d => d.dataset.k + '=' + (d.dataset.v || '-')), ...[...s.querySelectorAll('.seg')].filter(g => g.dataset.k !== 'y').map(g => g.dataset.k + '=' + g.querySelector('[aria-pressed=true]').textContent)].join(','); }).join(' / ') + ` registered=${window.registered} result=${a.filled}/${a.check}+${b.filled}/${b.check}`;
})()
