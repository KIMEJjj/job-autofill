(async()=>{
  const scan=window.__pubScan();
  const recognition=name=>scan.find(x=>x.name===name)?.인식||'-';
  const r=await window.__pubFill(window.SAMPLE,{requireCertificateName:true});
  const value=id=>document.getElementById(id).value;
  return `fields=${recognition('certificateName1')}/${recognition('certificateNumber1')}/${recognition('certificateName2')}/${recognition('certificateNumber2')} blank=${value('cert-name-1')}/${value('cert-number-1')}/${value('cert-issuer-1')}/${value('cert-date-1')} manual=${value('cert-name-2')}/${value('cert-number-2')}/${value('cert-issuer-2')}/${value('cert-date-2')} result=${r.filled}/${r.check}`;
})()
