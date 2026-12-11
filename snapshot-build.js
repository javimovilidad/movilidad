import {readFile,writeFile} from 'node:fs/promises';
import {mainCatalog,today} from './catalog.js';
import {consolidate,originalDocument} from './ingest.js';
const root=process.argv[2]??'../vial-xml';
const prepared=await Promise.allSettled(mainCatalog.map(async([id])=>{
 try{
   const [meta,body]=await Promise.all(['metadata','texto'].map(suffix=>readFile(root+'/'+id+'-'+suffix+'.xml','utf8')));
   return consolidate(id,meta,body,today());
 }catch(error){
   if(error.code!=='ENOENT')throw error;
   return originalDocument(id,await readFile(root+'/'+id+'-original.xml','utf8'),today());
 }
}));
const norms=prepared.flatMap((item,i)=>{
 if(item.status==='fulfilled')return [item.value];
 console.error(mainCatalog[i][0]+': '+item.reason.message);
 return [];
});
if(norms.length<6)throw Error('Faltan disposiciones principales.');
await writeFile('snapshot.json',JSON.stringify(norms));
console.log(norms.map(norm=>[norm.id,norm.blocks.length,norm.updated,norm.repeal,norm.expired]));
