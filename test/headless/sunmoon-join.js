(async()=>{
  // 국적은 시험용 가짜 값(대한민국)
  const r=await window.__pubFill({...window.SAMPLE, nationality:'대한민국'},{});
  const q=n=>document.querySelector(`[name="${n}"]`); const v=n=>{const e=q(n); return e.tagName==='SELECT'?(e.selectedIndex>0?e.options[e.selectedIndex].text:''):e.value;};
  const sex=(document.querySelector('[name=sex]:checked')||{}).value||'';
  return `values=${v('email')}/${v('nameKor')}/${v('nameEng')}/${sex}/${v('birthDay')}/${v('mobile')}/${v('nation')} juminBack=[${v('juminBack')}] result=${r.filled}/${r.check}`;
})()
