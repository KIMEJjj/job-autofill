(async()=>{
  // 팝업처럼 두 번 채움(역종을 고른 뒤 열린 칸은 두 번째에 채워짐). ?type=1이면 복무형태(현역병)가 있는 프로필
  const p={...window.SAMPLE}; if(new URLSearchParams(location.search).has('type')) p.militaryType='현역병';
  const scan=window.__pubScan();
  const kind=n=>(scan.find(x=>x.name===n)||{}).인식||'?';
  const r1=await window.__pubFill(p,{});
  await new Promise(r=>setTimeout(r,700));
  const r=await window.__pubFill(p,{keepMarks:true});
  const f=document.myform, sv=s=>s.options[s.selectedIndex].text;
  return `fields=${['ename','jumin2','jumin1','zip1','juso','bunji','hyun_tel','tel_hp','email','byungyuk_gb1'].map(kind).join('/')} values=${f.ename.value}/${sv(f.jumin2)}/${f.jumin1.value}/${f.zip1.value}/${f.zip.value}/${f.juso.value}/${f.bunji.value}/${f.hyun_tel.value}/${f.tel_hp.value}/${f.email.value} mil=${sv(f.byungyuk_gb1)}/${sv(f.byungyuk_gb2)}/${f.byungyuk_grade.value}/${f.byungyuk_from.value}/${f.byungyuk_to.value} alerts=${window.__alerts.length} addrSearch=${!!(r1.addrSearch||r.addrSearch)}`;
})()
