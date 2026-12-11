function open(){
 return new Promise((resolve,reject)=>{
   const request=indexedDB.open('norma-vial',1);
   request.onupgradeneeded=()=>request.result.createObjectStore('records');
   request.onsuccess=()=>resolve(request.result);
   request.onerror=()=>reject(request.error);
 });
}
async function transact(mode,fn){
 const db=await open();
 return new Promise((resolve,reject)=>{
   const tx=db.transaction('records',mode);
   const request=fn(tx.objectStore('records'));
   tx.oncomplete=()=>{db.close();resolve(request.result);};
   tx.onerror=()=>{db.close();reject(tx.error);};
   tx.onabort=()=>{db.close();reject(tx.error);};
 });
}
export const readCache=(key)=>transact('readonly',store=>store.get(key));
export const writeCache=(key,value)=>transact('readwrite',store=>store.put(value,key));
export const readPref=(key,defaultValue)=>{try{return JSON.parse(localStorage.getItem('vial:'+key))??defaultValue;}catch{return defaultValue;}};
export const writePref=(key,value)=>{try{localStorage.setItem('vial:'+key,JSON.stringify(value));}catch{}};
export function packText(text){
 const slices=text.replace(/^\uFEFF/,'').split('\f');
 return slices.map((text,i)=>({page:slices.length>1?i+1:null,text:text.trim()})).filter(x=>x.text);
}
export async function readDocument(file){
 if(!/\.(pdf|txt)$/i.test(file.name)||file.size>25*1024*1024)throw new Error('Selecciona un PDF o TXT de hasta 25 MB.');
 if(/\.txt$/i.test(file.name)){
   const pages=packText(await file.text());
   if(!pages.length)throw Error('El archivo no contiene texto.');
   return pages;
 }
 const pdf=await import('pdfjs-dist');
 const {default:worker}=await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
 pdf.GlobalWorkerOptions.workerSrc=worker;
 const document=await pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise;
 try{
   if(document.numPages>250)throw Error('El PDF supera las 250 páginas.');
   const pages=[];
   for(let page=1;page<=document.numPages;page++){
     const {items}=await (await document.getPage(page)).getTextContent();
     const text=items.map(x=>('str' in x?x.str+(x.hasEOL?'\n':' '):'')).join('').trim();
     if(text)pages.push({page,text});
   }
   if(!pages.length)throw Error('El PDF no contiene texto seleccionable. Los escaneos requieren OCR previo.');
   return pages;
 }finally{await document.destroy();}
}
