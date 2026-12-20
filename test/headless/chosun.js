(async()=>{
  const p={...window.SAMPLE, nationality:'대한민국', militaryDischarge:'만기제대'};
  const r=await window.__pubFill(p,{});
  const v=id=>document.getElementById(id).value;
  const rg=id=>{ const c=document.querySelector(`#${id} [role="radio"][aria-checked="true"]`); return c?c.textContent.trim():''; };
  const cb=id=>document.querySelector(`#${id} .cb-val`).textContent.trim();
  const zp=document.getElementById('zip_disp').textContent.trim();
  return `name=${v('in_name')} birth=${v('in_birth')} phone=${v('in_p1')}-${v('in_p2')}-${v('in_p3')} email=${v('in_email')} local=${rg('rg_local')} gender=${rg('rg_gender')} mil=${cb('cb_mil')}/${cb('cb_branch')}/${cb('cb_rank')}/${cb('cb_dis')} zip=${zp} result=${r.filled}/${r.check}`;
})()
