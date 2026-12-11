import {XMLParser} from 'fast-xml-parser';
import {clean,mainCatalog,officialId,today,validDate} from './catalog.js';
const parser=new XMLParser({ignoreAttributes:false,preserveOrder:true,trimValues:false,parseTagValue:false,processEntities:true,htmlEntities:true});
const children=(tag,node)=>node?.find(x=>tag in x)?.[tag]??[];
const text=(nodes)=>nodes.map(x=>typeof x['#text']==='string'?x['#text']:Object.entries(x).filter(([k,v])=>k!==':@'&&Array.isArray(v)).map(([,v])=>text(v)).join('')).join('');
const value=(nodes,tag)=>clean(text(children(tag,nodes)));
function readXml(xml) {
 if(xml.length>12_000_000||/<!DOCTYPE|<!ENTITY/i.test(xml))throw new Error('Formato del BOE no admitido.');
 const root=children('response',parser.parse(xml));
 if(value(children('status',root),'code')!=='200')throw new Error('El BOE no ha devuelto un documento consolidado.');
 return children('data',root);
}
function bodyLines(nodes){
 const lines=[];
 for(const node of nodes){
   if(node.p){const value=clean(text(node.p));if(value)lines.push(value);}
   if(node.table||node.div||node.ul||node.ol||node.section||node.tbody||node.thead)lines.push(...bodyLines(node.table??node.div??node.ul??node.ol??node.section??node.tbody??node.thead));
   if(node.tr){const cells=node.tr.filter(x=>x.td||x.th).map(x=>clean(text(x.td??x.th)));if(cells.some(Boolean))lines.push(cells.join(' | '));}
   if(node.li){const value=clean(text(node.li));if(value)lines.push(value);}
 }
 return lines;
}
export function consolidate(id, metaXml, bodyXml, checked=today()) {
 const m=children('metadatos',readXml(metaXml));
 if(value(m,'identificador')!==id)throw new Error('El identificador del BOE no coincide.');
 const [,label,type]=mainCatalog.find(x=>x[0]===id)??[];
 const title=value(m,'titulo'), rango=value(m,'rango');
 const meta={id,label:label??title,title,type:type??rango,number:value(m,'numero_oficial'),date:validDate(value(m,'fecha_vigencia')),updated:validDate(value(m,'fecha_actualizacion').slice(0,8)),repeal:value(m,'estatus_derogacion'),repealed:validDate(value(m,'fecha_derogacion')),annulment:value(m,'estatus_anulacion'),annulled:validDate(value(m,'fecha_anulacion')),expired:value(m,'vigencia_agotada'),checked};
 const nodes=children('texto',readXml(bodyXml));
 const blocks=[];
 let context={title:'',chapter:'',section:''};
 for(const node of nodes){
   if(!node.bloque)continue;
   const {'@_id':anchor,'@_tipo':type,'@_titulo':heading,'@_fecha_caducidad':until}=node[':@']??{};
   if(!/^[a-zA-Z0-9._-]{1,100}$/.test(anchor??''))continue;
   const versions=node.bloque.filter(x=>x.version).map(x=>{
     const attrs=x[':@']??{};
     const lines=bodyLines(x.version);
     const modifier=attrs['@_id_norma']??'';
     return {date:validDate(attrs['@_fecha_vigencia']),published:validDate(attrs['@_fecha_publicacion']),modifier:officialId.test(modifier)?modifier:'',lines,notes:x.version.filter(x=>x.blockquote&&!x[':@']?.['@_caduca']).flatMap(x=>bodyLines(x.blockquote))};
   }).filter(x=>x.lines.length).sort((a,b)=>(a.date||a.published).localeCompare(b.date||b.published)||a.published.localeCompare(b.published));
   if(!versions.length)continue;
   if(type==='encabezado'){
     const active=versions.filter(v=>v.date&&v.date<=checked).at(-1)??versions[0];
     const headingText=active.lines.join(' · ');
     if(/^T[ÍI]TULO|^LIBRO/i.test(heading??''))context={title:headingText,chapter:'',section:''};
     else if(/^CAP[ÍI]TULO/i.test(heading??''))context={...context,chapter:headingText,section:''};
     else if(/^SECCI[ÓO]N/i.test(heading??''))context={...context,section:headingText};
     continue;
   }
   if(!heading||type==='preambulo'||type==='nota_inicial')continue;
   blocks.push({anchor,heading,type,context:Object.values(context).filter(Boolean).join(' › '),until:validDate(until),versions});
 }
 if(!title||!blocks.length)throw new Error('No se han encontrado preceptos en el documento oficial.');
 return {...meta,blocks};
}
export async function fetchNorm(id) {
 if(!officialId.test(id))throw new Error('Identificador BOE no válido.');
 const base='https://www.boe.es/datosabiertos/api/legislacion-consolidada/id/'+id;
 const read=async url=>{
   const response=await fetch(url,{headers:{Accept:'application/xml'},signal:AbortSignal.timeout(14000)});
   if(!response.ok)throw Object.assign(new Error('El BOE no ha devuelto esta disposición.'),{status:response.status});
   return response.text();
 };
 try{
   const [meta,body]=await Promise.all([read(base),read(base+'/texto')]);
   return consolidate(id,meta,body);
 }catch(error){
   if(![400,404].includes(error.status))throw error;
   return originalDocument(id,await read('https://www.boe.es/diario_boe/xml.php?id='+id));
 }
}

export function originalDocument(id,xml,checked=today()){
 if(xml.length>12_000_000||/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('Formato del BOE no admitido.');
 const root=children('documento',parser.parse(xml));
 const meta=children('metadatos',root);
 if(value(meta,'identificador')!==id)throw Error('El identificador del BOE no coincide.');
 const [,label,type]=mainCatalog.find(x=>x[0]===id)??[];
 const title=value(meta,'titulo');
 const date=validDate(value(meta,'fecha_vigencia'));
 const published=validDate(value(meta,'fecha_publicacion'));
 const blocks=[];
 let active=null;
 for(const node of children('texto',root)){
   const heading=node.p&&node[':@']?.['@_class']==='articulo'?clean(text(node.p)):'';
   if(heading){
     active={anchor:'original-'+(blocks.length+1),heading,type:'precepto',context:'Publicación original en el BOE',until:'',versions:[{date,published,modifier:id,lines:[heading],notes:[]}]};
     blocks.push(active);
   }else if(active&&!/^firma/.test(node[':@']?.['@_class']??'')){
     active.versions[0].lines.push(...bodyLines(node.blockquote??[node]));
   }
 }
 if(!title||!blocks.length)throw Error('No se han encontrado preceptos en la publicación original.');
 return {id,label:label??title,title,type:type??value(meta,'rango'),number:value(meta,'numero_oficial'),date,updated:published,repeal:value(meta,'estatus_derogacion'),repealed:validDate(value(meta,'fecha_derogacion')),annulment:value(meta,'judicialmente_anulada'),annulled:'',checked,original:true,blocks};
}
