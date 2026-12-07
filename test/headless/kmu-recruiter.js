(async()=>{
  const profile={
    ...window.SAMPLE,
    military:'군필',
    militaryStart:'2019-05-01',
    militaryEnd:'2020-10-31',
    militaryDischarge:'만기제대',
    nationality:'대한민국',
    hobby:'독서',
    talent:'문서정리',
    availableDate:'2027-01-28',
    applySource:'채용사이트'
  };
  const scan=window.__pubScan();
  const recognized=(re)=>scan.find(x=>re.test(x.칸설명))?.인식||'-';
  const named=name=>scan.find(x=>x.name===name)?.인식||'-';
  const r=await window.__pubFill(profile,{});
  const v=id=>document.getElementById(id).value;
  const selected=id=>[...document.querySelectorAll(`#${id} button`)].find(b=>b.getAttribute('aria-pressed')==='true')?.textContent.trim()||'';
  const buttons=id=>document.getElementById(id).querySelector('p').textContent.trim();
  return `fields=${recognized(/입대일/)}/${recognized(/제대일/)}/${recognized(/입사가능일자/)}/${named('etcGroupResumeItemAnswers.hobby')}/${named('etcGroupResumeItemAnswers.specialAbility')}`
    + ` values=${v('military-start')}/${v('military-end')}/${v('available-date')}/${v('hobby')}/${v('talent')}`
    + ` groups=${selected('military-status')}/${selected('military-months')} dropdowns=${buttons('discharge')}/${buttons('nationality')}/${buttons('apply-source')} result=${r.filled}/${r.check}`;
})()
