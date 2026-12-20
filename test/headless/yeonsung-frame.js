(async()=>{
  const f=document.getElementById('sbpFrame');
  while(!f.contentWindow || !f.contentWindow.__pubFill || !f.contentWindow.SAMPLE) await new Promise(z=>setTimeout(z,50));
  const w=f.contentWindow, d=w.document;
  const p={...w.SAMPLE, nationality:'대한민국'};
  await w.__pubFill(p,{}); await new Promise(z=>setTimeout(z,700)); await w.__pubFill(p,{keepMarks:true});
  const v=id=>d.getElementById(id).value;
  return `combo=${v('cbbGenderRcd_text')}/${v('cbbNatRcd_text')}/${v('cbbMilsvDivRcd_text')} topOpen=${document.querySelectorAll('.lst').length}`;
})()
