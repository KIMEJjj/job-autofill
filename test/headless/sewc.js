(async()=>{
  const scan=window.__pubScan();
  const kind=id=>(scan.find(x=>x.name===id)||{}).인식||'?';
  const v=id=>document.getElementById(id).value;
  const r=await window.__pubFill(window.SAMPLE,{});
  return `fields=${['ko','hj','en','bd','ph','em','zip','a2','a1'].map(kind).join('/')} values=${v('ko')}/${v('en')}/${v('bd')}/${v('ph')}/${v('em')}/${v('zip')}/${v('a1')}/${v('a2')} alerts=${window.__alerts.length} addrSearch=${!!r.addrSearch} result=${r.filled}/${r.check}`;
})()
