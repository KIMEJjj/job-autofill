// 등록표 시험: 칸 알려 주기 대상 수, 칸 목록 복사의 종류, 채우기 결과 기록(칸별 결과·근거, 값 없음)
(async () => {
  const r = await window.__pubFill(window.SAMPLE, {});
  const rec = (r.records || []).map(x => `${x.종류}:${x.인식}:${x.결과}${x.근거 ? ':' + x.근거 : ''}`).join(' ');
  const scan = window.__pubScan().map(x => x.종류).join('/');
  const teach = window.__pubTeachStart({}); if (window.__pubTeachCancel) window.__pubTeachCancel();
  const leak = JSON.stringify(r.records || []).includes('홍길동');
  return `teach=${teach.fields} scan=${scan} leak=${leak} records=${rec}`;
})()
