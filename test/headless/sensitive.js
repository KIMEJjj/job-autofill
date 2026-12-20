// 민감 칸 재현: 성명만 채워지고 인증·일회용 코드 칸(v1~v5)은 모두 비어 있어야 함
(async () => {
  const r = await window.__pubFill(window.SAMPLE, {});
  const v = id => document.getElementById(id).value;
  return `nm=${v('nm')} v1=${v('v1')} v2=${v('v2')} v3=${v('v3')} v4=${v('v4')} v5=${v('v5')}`;
})()
