// 국립중앙의료원형: 휴대전화 세 칸이 autocomplete=one-time-code여도 채우고, 비밀번호·인증 표시 칸은 비워야 함
(async () => {
  const r = await window.__pubFill(window.SAMPLE, {});
  const v = id => document.getElementById(id).value;
  return `name=${v('name')} mobile=${v('mobile1')}-${v('mobile2')}-${v('mobile3')} email=${v('email')}/${v('emailConfirm')} pw=${v('pw')}${v('pw2')} cert=${v('certificated')} result=${r.filled}/${r.check}`;
})()
