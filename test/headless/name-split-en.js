// 영문 성·이름이 두 칸일 때 나눠 넣는지. 띄어쓰기 있는 이름과 붙여 쓴 이름 모두 확인
(async () => {
  const ids = ['last-name', 'first-name', 'p-last-name', 'p-first-name'];
  const run = async nameEn => {
    ids.forEach(id => { document.getElementById(id).value = ''; });
    await window.__pubFill({ ...window.SAMPLE, nameEn }, {});
    await new Promise(r => setTimeout(r, 80));
    return ids.map(id => document.getElementById(id).value).join('/');
  };
  return `spaced=${await run('HONG GILDONG')} joined=${await run('HONGGILDONG')}`;
})()
