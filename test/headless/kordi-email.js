(async()=>{
  const scan=window.__pubScan();
  const recognized=name=>scan.find(x=>x.name===name)?.인식||'-';
  const r=await window.__pubFill(window.SAMPLE,{});
  const value=id=>document.getElementById(id).value;
  return `fields=${recognized('person_name')}/${recognized('input-email_account')}/${recognized('input-email_domain')}/${recognized('input-206')}/${recognized('email_confirmation_account')}/${recognized('email_confirmation_domain')}/${recognized('input-214')}/${recognized('verification_code')} values=${value('person')}/${value('email-id')}/${value('email-domain')}/${value('confirm-id')}/${value('confirm-domain')} domains=${value('email-select')}/${value('confirm-select')} selected=${window.__domainSelections} auth=${value('auth')} result=${r.filled}/${r.check}`;
})()
