// 자격증명이 빈 줄은 취득일·발급기관도 비우고, 팝업에서 고른 줄은 고른 자격증의 값만 채우는지
(async () => {
  const v = id => document.getElementById(id).value, read = () => [0, 1].map(i => ['name', 'date', 'insti'].map(k => v(`certi-${k}${i}`)).join(',')).join(' / ');
  const run = async () => { await window.__pubFill(window.SAMPLE, {}); await new Promise(r => setTimeout(r, 80)); return read(); };
  const blank = await run();
  document.getElementById('certi-name1').value = '한국사능력검정시험 1급'; // 사용자가 둘째 줄만 고름(내 정보의 둘째 자격증)
  const picked = await run();
  document.getElementById('certi-name0').value = '내 정보에 없는 자격증';
  return `blank=${blank} | picked=${picked} | unknown=${await run()}`;
})()
