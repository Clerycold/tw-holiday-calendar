// Verify every published navigation after deployment. Run from the repository root.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {execFile,execFileSync} from 'node:child_process';
import {promisify} from 'node:util';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..'),run=promisify(execFile);
const base=process.env.SITE_AUDIT_BASE||'https://fangjiatw.com';
const files=execFileSync('git',['ls-files','-z','--','*.html'],{cwd:root,encoding:'utf8'}).split('\0').filter(f=>f&&!f.startsWith('_src/')&&readFileSync(path.join(root,f),'utf8').includes('id="siteNav"'));
const island='https://fangjiatw-island.holiday-island-multiplayer.workers.dev/chill/?room=breeze';
const results=[];let cursor=0;
await Promise.all(Array.from({length:6},async()=>{
  while(cursor<files.length){
    const file=files[cursor++],route=file==='index.html'?'/':'/'+file.replace(/index\.html$/,'');
    try{
      const{stdout}=await run('curl.exe',['--fail','--silent','--show-error','--max-time','20',base+route],{maxBuffer:2_000_000});
      const nav=stdout.match(/<nav class="site-nav"[^>]*>([\s\S]*?)<\/nav>/)?.[1]||'';
      results.push({route,ok:nav.includes(`href="${island}"`)&&nav.includes('href="/tools/"')&&stdout.includes('media="print" onload="this.media=\'all\'"')});
    }catch(error){results.push({route,ok:false,error:error.message});}
  }
}));
results.sort((a,b)=>a.route.localeCompare(b.route));
const report={base,checkedAt:new Date().toISOString(),total:results.length,passed:results.filter(r=>r.ok).length,results};
const output=path.resolve(root,'../_review/site-shell-live.json');mkdirSync(path.dirname(output),{recursive:true});writeFileSync(output,JSON.stringify(report,null,2));
console.log(JSON.stringify({base,total:report.total,passed:report.passed,failures:results.filter(r=>!r.ok),report:output},null,2));
if(report.passed!==report.total)process.exitCode=1;
