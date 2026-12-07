(async()=>{
  const scan=window.__pubScan();
  const kind=n=>(scan.find(x=>x.name===n)||{}).인식||'?';
  const shape=(scan.find(x=>x.name==='mystery')||{}).구조||'';
  const r=await window.__pubFill({...window.SAMPLE, education:[{level:'고등학교',school:'H',status:'졸업',end:'2018-02'},{level:'대학교',school:'A',schoolEn:'Test University',status:'졸업',end:'2025-02'}]},{});
  const v=n=>{const e=document.querySelector(`[name="${n}"]`); return e.selectedIndex>0?e.options[e.selectedIndex].text:'';};
  const edu9=(document.querySelector('[name=edu9]:checked')||{}).value||''; const uni=(s=>s.options[s.selectedIndex].text)(document.querySelector('[name=uni]'));
  return `final=${kind('edu9')}:${edu9} uni=${kind('uni')}:${uni} kinds=${['x1','x2','x3','x4','x5','mystery'].map(kind).join('/')} values=${['x1','x2','x4'].map(v).join('/')} leak=${/비밀값/.test(shape)} shape=${/name="mystery"/.test(shape)&&/maxlength="20"/.test(shape)&&/onfocus/.test(shape)&&/옆 버튼: 찾기/.test(shape)}`;
})()
