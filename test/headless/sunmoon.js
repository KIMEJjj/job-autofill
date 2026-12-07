(async()=>{
  const r=await window.__pubFill(window.SAMPLE,{});
  const q=n=>document.querySelector(`[name="${n}"]`); const v=n=>{const e=q(n); return e.tagName==='SELECT'?(e.selectedIndex>0?e.options[e.selectedIndex].text:''):e.value;};
  const bohun=(document.querySelector('[name=bohunYn]:checked')||{}).value||'';
  const edu=n=>[v('degreeClsCd'+n),v('admsYm'+n),v('getYm'+n),v('schNm'+n),v('getPoint'+n)].join(',');
  const t=new Date(); let age=t.getFullYear()-1999; if(t.getMonth()+1<3||(t.getMonth()+1===3&&t.getDate()<7)) age--;
  return `age=${v('age')===String(age)?'ok':v('age')} basic=${v('nameEng')}/${v('sex')}/${v('mobile')}/${v('tel')}/${v('zipCd')}/${v('addr1')}/${v('add2')}/bohun:${bohun}/${v('armyDiv')}/${v('hobby')} edu1=${edu(1)} edu2=${edu(2)} edu3=${edu(3)} minor=${v('minorKind2')}${v('minorNm2')}${v('huhakReason')} result=${r.filled}/${r.check}`;
})()
