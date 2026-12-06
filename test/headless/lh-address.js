(async()=>{
  const scan=window.__pubScan();
  const recognized=name=>scan.find(x=>x.name===name)?.인식||'-';
  const r=await window.__pubFill(window.SAMPLE,{});
  const value=id=>document.getElementById(id).value;
  return `fields=${recognized('zipEncpt')}/${recognized('roadNmAddrEncpt1')}/${recognized('roadNmAddrEncpt2')} values=${value('zip')}/${value('road1')}/${value('road2')} result=${r.filled}/${r.check}`;
})()
