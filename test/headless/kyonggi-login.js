(async()=>{
  const scan=window.__pubScan();
  const kind=n=>(scan.find(x=>x.name===n)||{}).인식||'?';
  const r=await window.__pubFill(window.SAMPLE,{});
  const v=id=>document.getElementById(id).value;
  return `fields=${['kname','email','jumin2'].map(kind).join('/')} values=${v('loginId')}/${v('loginEmail')}/${v('loginNum')}/${v('loginPw')} result=${r.filled}/${r.check}`;
})()
