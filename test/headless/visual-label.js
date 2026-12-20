(async()=>{
  const r=await window.__pubFill(window.SAMPLE,{});
  const v=id=>document.getElementById(id).value;
  return `vals=${['f1','f2','f3','f4','f5','f6','f7'].map(v).join('/')} pw=[${v('f8')}] result=${r.filled}/${r.check}`;
})()
