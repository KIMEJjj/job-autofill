// 주민등록번호: 앞 6자리·뒤 7자리 칸에 나눠 채우고, 주민등록상 주소 칸은 건드리지 않음. 칸 목록 복사·결과 기록에는 번호가 없어야 함
(async () => {
  const r = await window.__pubFill(window.SAMPLE, {});
  const v = n => document.querySelector(`[name="${n}"]`).value;
  const digits = window.SAMPLE.rrn.replace(/\D/g, '');
  const scan = JSON.stringify(window.__pubScan()), rec = JSON.stringify(r.records || []);
  const leak = [digits, digits.slice(0, 6), digits.slice(6)].some(x => scan.includes(x) || rec.includes(x));
  return `name=${v('V2_01_0001')} front=${v('V2_01_0004_01')} back=${v('V2_01_0004_02')} regaddr=${v('V2_01_0099')} leak=${leak} result=${r.filled}/${r.check}`;
})()
