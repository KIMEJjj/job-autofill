(async()=>{
  const p={...window.SAMPLE, nationality:'대한민국'};
  const r1=await window.__pubFill(p,{}); await new Promise(z=>setTimeout(z,700)); const r=await window.__pubFill(p,{keepMarks:true});
  const v=id=>document.getElementById(id).value; const rad=n=>{const c=document.querySelector(`[name="${n}"]:checked`); return c?c.closest('label').textContent:'';};
  const c=id=>document.getElementById(id).dataset.committed||'';
  return `text=${['ipbNm_text','ipbEngNm_text','dipBirthday_text','ipbTelNo_text','ipbCtelNo_text','ipbEmail_text','edmZipcode_text','ipbAddr1_text','ipbAddr2_text'].map(v).join('/')} addrCommit=${['edmZipcode_text','ipbAddr1_text','ipbAddr2_text'].map(c).join('/')} combo=${v('cbbGenderRcd_text')}/${v('cbbNatRcd_text')}/${v('cbbMilsvDivRcd_text')} va=${rad('radio_item_rdbVaYn')} final=[${rad('radio_item_rdbFinalSubmit')}] exempt=[${v('ipbExemptRsn_text')}]`;
})()
