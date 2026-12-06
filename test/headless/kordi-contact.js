(async()=>{
  const scan=window.__pubScan();
  const recognized=name=>scan.find(x=>x.name===name)?.인식||'-';
  const r=await window.__pubFill(window.SAMPLE,{});
  const value=id=>document.getElementById(id).value;
  return `fields=${recognized('input-384')}/${recognized('emergency_number')}/${recognized('input-394')}/${recognized('input-397')} values=${value('emergency-prefix')}/${value('emergency-number')}/${value('birth-month')}/${value('birth-day')} selected=${window.__contactSelections} result=${r.filled}/${r.check}`;
})()
