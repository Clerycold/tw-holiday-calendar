import {mkdir,readFile,writeFile,copyFile,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const backend=fileURLToPath(new URL('.',import.meta.url));
const output=fileURLToPath(new URL('.worker-assets/',import.meta.url));
if(path.dirname(path.resolve(output))!==path.resolve(backend)||path.basename(output)!=='.worker-assets')throw new Error('Unexpected asset output directory');
await rm(output,{recursive:true,force:true});
await mkdir(path.join(output,'chill'),{recursive:true});
await mkdir(path.join(output,'assets'),{recursive:true});
const files=['index.html','island.css','island-ocean.css','island-core.js','ocean-countdown.js','island-wash.js','multiplayer-config.js','island-multiplayer.js','island.js'];
for(const file of files){
  const source=new URL('../../chill/'+file,import.meta.url),target=path.join(output,'chill',file);
  if(file==='index.html')await writeFile(target,(await readFile(source,'utf8')).replace('href="../" aria-label="回到放假日曆"','href="https://fangjiatw.com/" aria-label="回到放假日曆"'));
  else await copyFile(source,target);
}
await copyFile(new URL('../../assets/holiday.js',import.meta.url),path.join(output,'assets','holiday.js'));
await copyFile(new URL('../../favicon.svg',import.meta.url),path.join(output,'favicon.svg'));
console.log('Prepared 11 public game assets for Cloudflare.');
