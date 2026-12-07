(async()=>{
  const r=await window.__pubFill(window.SAMPLE,{});
  const v=id=>document.getElementById(id).value;
  return `birth=${v('birth')} ok=${document.getElementById('birth').dataset.ok||''} name=${v('name')} result=${r.filled}/${r.check}`;
})()
