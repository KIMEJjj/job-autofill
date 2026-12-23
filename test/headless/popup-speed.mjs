// node test/headless/popup-speed.mjs [--check] [--baseline=기존폴더] — 별도 프로필과 시험용 확장 복사본에서만 측정
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pubfill-speed-'));
function prepare(dir, name) {
  const ext = path.join(tmp, name);
  fs.mkdirSync(ext);
  for (const f of ['manifest.json','engine','options.html','popup.html',...fs.readdirSync(dir).filter(x => x.endsWith('.js'))])
    fs.cpSync(path.join(dir,f), path.join(ext,f), {recursive:true});
  fs.writeFileSync(path.join(ext,'fixture.html'), '<!doctype html><title>Test</title><script src="vault.js"></script>');
  // 실사용 키체인을 부르지 않음. status 경로의 대기 시험은 별도 모의 응답 사용.
  fs.appendFileSync(path.join(ext,'vault.js'), `
  if(typeof window !== 'undefined'){
    const stateFn=PubVault.state.bind(PubVault), read=chrome.storage.local.get.bind(chrome.storage.local);
    window.stats={full:false};
    chrome.storage.local.get=(keys,...args)=>{if(!keys||JSON.stringify(keys).includes('vault'))stats.full=true;return read(keys,...args)};
    PubVault.state=async()=>{const s=await stateFn();stats.state=s;stats.at=performance.now();return s};
    PubVault.keychainStatus=async()=>({ok:false});
  }`);
  return ext;
}
const baseline = process.argv.find(v=>v.startsWith('--baseline='))?.slice(11);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', `--user-data-dir=${path.join(tmp, 'prof')}`, '--window-size=1280,1200', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
const pipeOut = chrome.stdio[3], pipeIn = chrome.stdio[4];
let buf = '', id = 0; const pend = {};
pipeIn.setEncoding('utf8');
pipeIn.on('data', d => {
  buf += d;
  for(let i; (i=buf.indexOf('\0'))>=0;){
    const m=JSON.parse(buf.slice(0,i)); buf=buf.slice(i+1);
    if(pend[m.id]){pend[m.id](m); delete pend[m.id]}
  }
});
const send=async(method,params={},sessionId)=>{
  const m=await new Promise(resolve=>{
    const i=++id; pend[i]=resolve;
    pipeOut.write(JSON.stringify({id:i,method,params,sessionId})+'\0');
  });
  if(m.error)throw Error(method+': '+m.error.message);
  return m.result;
};
const attach=async targetId=>(await send('Target.attachToTarget',{targetId,flatten:true})).sessionId;
const ev=async(s,expression)=>{
  const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},s);
  if(r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
  return r.result.value;
};
async function until(fn){
  for(let start=Date.now(); Date.now()-start<6000;await sleep(5)){
    const v=await fn(); if(v)return v;
  }
  throw Error('popup timeout');
}
const exit=new Promise(resolve=>chrome.once('exit',resolve));
async function setup(dir,name){
  const ext=prepare(dir,name);
  const {id:extension}=await send('Extensions.loadUnpacked',{path:ext});
  const base='chrome-extension://'+extension+'/';
  const {targetId}=await send('Target.createTarget',{url:base+'fixture.html'});
  const tab=await attach(targetId);
  await until(()=>ev(tab,'!!window.PubVault'));
  await ev(tab,fs.readFileSync('test/sample.js','utf8')+';true');
  return {base,targetId,tab,extension,name};
}
try{
  const tests=[await setup('.', 'current')];
  if(baseline) tests.push(await setup(baseline,'baseline'));
  let failed=false;
  for(const mode of ['empty','unlocked','locked']){
    for(const test of tests){
      const {tab}=test;
      if(mode==='unlocked')await ev(tab,"PubVault.create('fake-only',{...SAMPLE,padding:'x'.repeat(3*1024*1024)})");
      if(mode==='locked')await ev(tab,'PubVault.lock()');
      test.results=[];
    }
    for(let n=0;n<(baseline?15:7);n++)for(const test of (n%2 ? [...tests].reverse() : tests)){
      const {targetId,base,extension,results,name}=test;
      await send('Target.activateTarget',{targetId});
      const toolbarTab=(await send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos.find(t=>t.url===base+'fixture.html');
      const start=Date.now();
      await send('Extensions.triggerAction',{id:extension,targetId:toolbarTab.targetId});
      const info=await until(async()=>(await send('Target.getTargets')).targetInfos.find(t=>t.url===base+'popup.html'));
      const s=await attach(info.targetId);
      const r=await until(()=>ev(s,`window.stats?.state && document.getElementById('fill')?.onclick && ({
        ...stats,origin:performance.timeOrigin,load:performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,
        visible:document.getElementById('fill').offsetWidth>0,
        paint:performance.getEntriesByName('first-contentful-paint')[0]?.startTime
      })`));
      if(!r.visible||r.state!==mode)throw Error('state mismatch');
      if(name==='current' && process.argv.includes('--check') && await ev(s,'!!window.PubFillFlow'))throw Error('eager load');
      if(!r.paint){await sleep(80);r.paint=await ev(s,"performance.getEntriesByName('first-contentful-paint')[0]?.startTime")}
      if(!r.paint)throw Error('first paint missing');
      results.push({ready:Math.round(r.origin+Math.max(r.load,r.at)-start),paint:r.paint?Math.round(r.origin+r.paint-start):null,full:r.full});
      await send('Target.closeTarget',{targetId:info.targetId});
      await sleep(90);
    }
    for(const {name,results} of tests){
      const median=k=>results.map(r=>r[k]).sort((a,b)=>a-b)[Math.floor(results.length/2)];
      console.log(mode,name,{ready:median('ready'),paint:median('paint'),maxPaint:Math.max(...results.map(r=>r.paint)),reads:results.filter(r=>r.full).length,n:results.length});
      if(name==='current') failed ||= results.some(x=>x.full);
    }
  }
  if(process.argv.includes('--check')&&failed)throw Error('popup initialization requested full vault');
}finally{
  chrome.kill();await exit;fs.rmSync(tmp,{recursive:true,force:true});
}
