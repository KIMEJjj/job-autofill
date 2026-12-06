(async()=>{
  const before=window.__pubScan().find(x=>x.name==='phone');
  const r=await window.__pubFill(window.SAMPLE,{});
  const value=document.getElementById('phone').value;
  return `match=${before?before.인식:'-'} section=${before?before.구역:'-'} phone=${value} result=${r.filled}/${r.check}`;
})()
