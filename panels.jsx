import React,{useEffect,useRef,useState} from 'react';
import {ArrowUpRight,Bookmark,BookOpen,CalendarDays,Check,Clipboard,Download,FileText,GitCompareArrows,Globe2,Layers3,Link,RefreshCw,Scale,Search,ShieldCheck,Upload,X} from 'lucide-react';
import {boe,dateLabel,missing,officialId,sources,today} from './catalog.js';
import {documentMatches,extractReference,isCurrent,keyFor,status,versionLink} from './search.js';
import {readPref,writePref} from './storage.js';

export const Icon=({as:Glyph,size=18,...props})=><Glyph size={size} strokeWidth={1.75} aria-hidden="true" {...props}/>;
export const Out=({href,children,className=''})=><a className={className} href={href} target="_blank" rel="noreferrer">{children}<Icon as={ArrowUpRight} size={15}/></a>;
const copy=async text=>{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return;}throw Error();};
export function State({value}){return <span className={'state '+(value.startsWith('Vigente')?'green':value.startsWith('Pendiente')?'orange':'muted')}><i/>{value}</span>;}
export function Empty({children}){return <div className="empty">{children}</div>;}
export function PanelTitle({icon,title,description}){return <header className="panel-title"><span className="panel-icon"><Icon as={icon}/></span><h1>{title}</h1>{description&&<p>{description}</p>}</header>;}

function LegalText({lines}){
 const groups=[];
 for(const line of lines){
   if(line.includes(' | ')){
     if(!groups.at(-1)?.rows)groups.push({rows:[]});
     groups.at(-1).rows.push(line.split(' | '));
   }else groups.push({line});
 }
 return groups.map((group,i)=>group.rows?<div className="legal-table" key={i}><table><tbody>{group.rows.map((row,j)=><tr key={j}>{row.map((cell,k)=><td key={k}>{cell}</td>)}</tr>)}</tbody></table></div>:<p key={i}>{group.line}</p>);
}

function ArticleActions({item,refData,onOpen,onFavorite,saved,onToast}){
 const send=async mode=>{
   try{
     if(mode==='copy'){await copy(extractReference(refData));onToast('Referencia copiada.');return;}
     const url=new URL(location.pathname,location.origin);
     url.searchParams.set('norm',item.norm.id);url.searchParams.set('art',item.block.anchor);
     if(navigator.share){await navigator.share({title:item.title,url:url.href});return;}
     await copy(url.href);onToast('Enlace al artículo copiado.');
   }catch(error){if(error?.name!=='AbortError')onToast('No se pudo copiar. Puedes abrir el artículo desde el enlace al BOE.');}
 };
 return <div className="article-actions">
   <button className="action" onClick={()=>onOpen(item)}><Icon as={BookOpen} size={16}/> <span>Ver artículo</span></button>
   <button className="action" onClick={()=>send('copy')}><Icon as={Clipboard} size={16}/><span>Copiar</span></button>
   <button className="action" onClick={()=>send('share')}><Icon as={Link} size={16}/><span>Compartir</span></button>
   <button className={'action bookmark '+(saved?'saved':'')} aria-pressed={saved} onClick={()=>onFavorite(item.key)}><Icon as={Bookmark} size={16}/><span>{saved?'Guardado':'Guardar'}</span></button>
 </div>;
}
export function ArticleCard({record,onOpen,onFavorite,favorites,onToast}){
 const {item,excerpts,part}=record;
 return <article className="article-card">
   <div className="article-head"><span className="article-icon"><Icon as={FileText} size={20}/></span><div><div className="article-kicker">{item.norm.label} <span>·</span> {item.norm.number}</div><h3>{item.title}{part&&<span className="part">Apartado {part}</span>}</h3></div><State value={item.state}/></div>
   <p className="article-disposition">{item.norm.title}</p><p className="article-context">{item.block.context}</p>
   <div className="quote"><span>TEXTO OFICIAL DEL BOE</span>{excerpts.length?<LegalText lines={excerpts}/>:<p>Abre el artículo para consultar el texto íntegro.</p>}</div>
   <div className="article-dates"><span><Icon as={CalendarDays} size={15}/> Redacción desde <b>{dateLabel(item.version.date)}</b></span><span>BOE consultado el <b>{dateLabel(item.norm.checked)}</b></span><Out className="official-link" href={versionLink(item.norm,item.block,item.version)}>Ver en el BOE</Out></div>
   <ArticleActions item={item} refData={record} onOpen={onOpen} onFavorite={onFavorite} saved={favorites.includes(item.key)} onToast={onToast}/>
 </article>;
}
export function Results({result,query,busy,onOpen,onFavorite,favorites,onToast,onStudy}){
 if(busy)return <section className="results" aria-live="polite"><Empty>Buscando artículos y comprobando referencias…</Empty></section>;
 if(!result)return null;
 return <section className="results" aria-live="polite">
   <div className="section-head"><div className="section-heading"><span className="section-symbol"><Icon as={Scale} size={21}/></span><div><h2>Resultado de la consulta</h2><p>{query}</p></div></div>{result.refs.length>0&&<div className="section-tools"><button className="ghost" onClick={()=>onStudy(result.refs)}><Icon as={Layers3} size={16}/> Practicar</button><button className="ghost" onClick={()=>import('./export').then(x=>x.exportAnswer(query,result)).catch(()=>onToast('No se pudo crear el PDF.'))}><Icon as={Download} size={16}/> PDF</button></div>}</div>
   {result.answer?<div className="response"><span className="response-icon"><Icon as={ShieldCheck} size={22}/></span><div><div className="response-label">RESPUESTA BREVE <span>{result.mode}</span></div><p>{result.answer}</p></div></div>:<Empty>{result.refs.length&&result.mode==='Consulta por artículo'?'Se han localizado los siguientes artículos.':missing}{Boolean(result.refs.length&&result.mode!=='Consulta por artículo')&&<p>Estos pasajes pueden ayudarte a contrastar la consulta.</p>}{result.error&&<p>{result.error}</p>}</Empty>}
   {result.refs.map((ref,i)=><ArticleCard record={ref} key={ref.item.key+':'+i} onOpen={onOpen} onFavorite={onFavorite} favorites={favorites} onToast={onToast}/>)}
   {result.example&&<div className="example"><Icon as={Globe2} size={20}/><div><h3>Ejemplo práctico</h3><p>{result.example}</p></div></div>}
 </section>;
}
export function ArticleDialog({item,onClose,onCompare}){
 const dialog=useRef(null);
 const [selected,setSelected]=useState(0);
 useEffect(()=>{
   if(item){setSelected(item.block.versions.indexOf(item.version));if(!dialog.current.open)dialog.current.showModal();}
   else if(dialog.current.open)dialog.current.close();
 },[item]);
 const version=item?.block.versions[selected]??item?.version;
 return <dialog ref={dialog} onClose={onClose} className="article-dialog" aria-label="Detalle del artículo">
   {item&&<><header className="dialog-head"><span className="section-symbol"><Icon as={BookOpen}/></span><div><strong>{item.title}</strong><p>{item.norm.label}</p></div><button className="icon-btn" onClick={onClose} aria-label="Cerrar artículo"><Icon as={X}/></button></header>
   <div className="dialog-body"><p>{item.norm.title}</p><p className="subtle">{item.block.context}</p><label className="select-label">Redacción del artículo<select value={selected} onChange={e=>setSelected(Number(e.target.value))}>{item.block.versions.map((v,i)=><option key={i} value={i}>{dateLabel(v.date)} · {status(item.norm,item.block,v)}</option>)}</select></label>
   <div className="article-dates"><State value={status(item.norm,item.block,version)}/><span>BOE consultado el {dateLabel(item.norm.checked)}</span><Out className="official-link" href={versionLink(item.norm,item.block,version)}>Ver en el BOE</Out></div>
   <div className="full-text"><LegalText lines={version.lines}/></div>
   {version.notes.length>0&&<details className="notes"><summary>Notas del BOE sobre esta redacción</summary>{version.notes.map((note,i)=><p key={i}>{note}</p>)}</details>}
   <div className="article-dates">{version.modifier&&version.modifier!==item.norm.id&&<Out className="official-link" href={'https://www.boe.es/buscar/doc.php?id='+version.modifier}>Norma que introdujo el cambio</Out>}<button className="ghost" onClick={()=>onCompare(item)}><Icon as={GitCompareArrows}/> Comparar redacciones</button></div></div></>}
 </dialog>;
}
const presets=[
 {label:'Antes y después',a:'BOE-A-2015-11722:a35',b:'BOE-A-2015-11722:a35',history:true},
 {label:'Dentro y fuera de poblado',a:'BOE-A-2003-23514:a50',b:'BOE-A-2003-23514:a48'},
 {label:'Bicicletas y VMP',a:'BOE-A-2003-23514:a1-6',b:'BOE-A-2003-23514:a1-8',byNumber:['153','155']},
 {label:'Obligación y recomendación',a:'BOE-A-2015-11722:a35',b:'BOE-A-2015-11722:a35',study:true},
];

function ComparePicker({label,index,choice,setChoice}){
 const [key,version]=choice;
 const selected=index.find(x=>x.key===key)??index[0];
 const norm=selected?.norm.id;
 const options=[...new Map(index.map(x=>[x.norm.id,x.norm])).values()];
 return <div className="compare-picker"><h3>{label}</h3>
   <label className="select-label">Disposición<select value={norm??''} onChange={e=>{const target=index.find(x=>x.norm.id===e.target.value);if(target)setChoice([target.key,target.block.versions.indexOf(target.version)]);}}>{options.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
   <label className="select-label">Artículo o disposición<select value={selected?.key??''} onChange={e=>{const target=index.find(x=>x.key===e.target.value);setChoice([target.key,target.block.versions.indexOf(target.version)]);}}>{index.filter(x=>x.norm.id===norm).map(x=><option key={x.key} value={x.key}>{x.title}</option>)}</select></label>
   <label className="select-label">Redacción<select value={version} onChange={e=>setChoice([selected.key,Number(e.target.value)])}>{selected?.block.versions.map((v,i)=><option key={i} value={i}>{dateLabel(v.date)} · {status(selected.norm,selected.block,v)}</option>)}</select></label>
 </div>;
}
function versionView(index,[key,i]){
 const item=index.find(x=>x.key===key);
 return item&&{item,version:item.block.versions[i]??item.version};
}
function Diff({line,other}){
 return <div className="diff">{line.filter((p,i)=>i===0||!other.includes(p)).map((p,i)=><p key={i}>{p}</p>)}{line.slice(1).every(p=>other.includes(p))&&<p className="subtle">Sin diferencias en estos párrafos.</p>}</div>;
}
export function Compare({index,presetKey}){
 const fallback=index.find(x=>x.key===presets[0].a)??index[0];
 const requested=index.find(x=>x.key===presetKey)??fallback;
 const calc=(item,older)=>[item.key,Math.max(0,item.block.versions.indexOf(item.version)-(older?1:0))];
 const [left,setLeft]=useState(()=>calc(requested,true)),[right,setRight]=useState(()=>calc(requested,false));
 const [study,setStudy]=useState(false),[changed,setChanged]=useState(true);
 const a=versionView(index,left),b=versionView(index,right);
 function apply(preset){
   const first=preset.byNumber?index.find(x=>x.norm.id==='BOE-A-2003-23514'&&x.no===preset.byNumber[0]&&isCurrent(x)):index.find(x=>x.key===preset.a);
   const second=index.find(x=>x.key===preset.b);
   if(first&&second){setLeft(calc(first,preset.history));setRight(calc(second,false));setStudy(Boolean(preset.study));setChanged(Boolean(preset.history));}
 }
 return <><PanelTitle icon={GitCompareArrows} title="Comparador de normativa" description="Consulta dos artículos o dos redacciones y localiza qué cambió y desde cuándo."/>
   <div className="chips comparison-chips">{presets.map(p=><button key={p.label} onClick={()=>apply(p)}>{p.label}</button>)}</div>
   {study&&a&&<div className="table-box"><table><thead><tr><th>Obligación legal · Artículo 35.4</th><th>Recomendación de estudio</th></tr></thead><tbody><tr><td>{a.version.lines.find(line=>line.startsWith('4.'))}</td><td>Practica identificar el número de carriles y el espacio disponible antes de decidir cómo realizar la maniobra. <p className="subtle">Orientación didáctica.</p></td></tr></tbody></table></div>}
   {!study&&<><div className="compare-grid"><ComparePicker label="Referencia A" index={index} choice={left} setChoice={setLeft}/><ComparePicker label="Referencia B" index={index} choice={right} setChoice={setRight}/></div>
   {a&&b&&<div className="table-box"><div className="table-toolbar"><label><input type="checkbox" checked={changed} onChange={e=>setChanged(e.target.checked)}/> Mostrar solo párrafos distintos</label></div><table><thead><tr><th>Dato</th><th>{a.item.title}</th><th>{b.item.title}</th></tr></thead><tbody>
   <tr><th>Estado</th><td><State value={status(a.item.norm,a.item.block,a.version)}/></td><td><State value={status(b.item.norm,b.item.block,b.version)}/></td></tr>
   <tr><th>Aplicación</th><td>{dateLabel(a.version.date)}</td><td>{dateLabel(b.version.date)}</td></tr>
   <tr><th>Origen</th>{[a,b].map(({item,version},i)=><td key={i}>{version.modifier&&version.modifier!==item.norm.id?<Out className="official-link" href={'https://www.boe.es/buscar/doc.php?id='+version.modifier}>{version.notes.find(x=>x.includes(version.modifier))??version.modifier}</Out>:'Redacción original o sin norma modificadora identificada'}</td>)}</tr>
   <tr><th>Texto</th><td><Diff line={a.version.lines} other={changed?b.version.lines:[]}/></td><td><Diff line={b.version.lines} other={changed?a.version.lines:[]}/></td></tr>
   <tr><th>BOE</th><td><Out className="official-link" href={versionLink(a.item.norm,a.item.block,a.version)}>Ver redacción A</Out></td><td><Out className="official-link" href={versionLink(b.item.norm,b.item.block,b.version)}>Ver redacción B</Out></td></tr>
   </tbody></table></div>}</>}
 </>;
}

export function Sources({norms,index,onRefresh,onAdd,loading,onOpen,onToast}){
 const [input,setInput]=useState(''),[external,setExternal]=useState('');
 const [additional,setAdditional]=useState(()=>readPref('source-links',[]));
 function addLink(e){
   e.preventDefault();
   try{
     const url=new URL(external);
     if(url.protocol!=='https:'||url.username||url.password||!/(^|\.)(boe\.es|dgt\.es|europa\.eu|gob\.es)$/.test(url.hostname))throw Error();
     if(!additional.includes(url.href)){const next=[...additional,url.href];setAdditional(next);writePref('source-links',next);}
     setExternal('');
   }catch{onToast('Introduce un enlace HTTPS de un dominio institucional admitido: BOE, DGT, UE o gob.es.');}
 }
 return <><PanelTitle icon={Globe2} title="Fuentes oficiales" description="Textos consolidados del BOE y acceso a otras fuentes institucionales."/>
   <div className="source-grid">{sources.map(source=><Out key={source.short} href={source.url} className="source-catalog"><span className="source-emblem">{source.short}</span><span><b>{source.name}</b><small>{source.usage}</small></span></Out>)}</div>
   <div className="subhead"><h2>Normas indexadas</h2><button className="ghost" disabled={loading} onClick={onRefresh}><Icon as={RefreshCw} size={16}/>{loading?'Consultando BOE…':'Actualizar desde el BOE'}</button></div>
   <div className="norm-list">{norms.map(n=><div key={n.id}><div><strong>{n.label} {n.number&&'· '+n.number}</strong><p>{n.id} · {n.blocks.length} bloques · {n.original?'Publicación original':'Texto consolidado'} · Consultado {dateLabel(n.checked)}</p></div><button className="action" onClick={()=>{const match=index.find(x=>x.norm.id===n.id&&x.no&&isCurrent(x))??index.find(x=>x.norm.id===n.id);if(match)onOpen(match);}}>Explorar</button><Out href={n.original?'https://www.boe.es/buscar/doc.php?id='+n.id:boe(n.id)} className="official-link">BOE</Out></div>)}</div>
   <form className="add-source" onSubmit={e=>{e.preventDefault();const id=input.toUpperCase().match(/BOE-A-\d{4}-\d{1,8}/)?.[0];if(id&&officialId.test(id))onAdd(id);else onToast('Introduce un identificador BOE-A válido.');}}><label htmlFor="official-id">Añadir legislación del BOE</label><div className="input-row"><input id="official-id" placeholder="Identificador BOE-A o enlace al BOE" value={input} onChange={e=>setInput(e.target.value)} required pattern=".*[Bb][Oo][Ee]-[Aa]-[0-9]{4}-[0-9]{1,8}.*"/><button className="primary" disabled={loading}>Añadir</button></div></form>
   <form className="add-source" onSubmit={addLink}><label htmlFor="official-link">Guardar otro enlace oficial</label><p className="subtle">Los enlaces guardados se pueden abrir desde aquí. La búsqueda indexada consulta el BOE.</p><div className="input-row"><input id="official-link" type="url" required placeholder="https://…" value={external} onChange={e=>setExternal(e.target.value)}/><button className="primary">Guardar enlace</button></div></form>
   {!!additional.length&&<div className="norm-list extra-sources">{additional.map(url=><div key={url}><Out href={url} className="official-link">{url}</Out><button className="icon-btn" aria-label="Quitar enlace" onClick={()=>{const next=additional.filter(x=>x!==url);setAdditional(next);writePref('source-links',next);}}><Icon as={X} size={16}/></button></div>)}</div>}
 </>;
}
export function Notes({docs,load,remove,uploading,runOfficial,official,onOpen}){
 const file=useRef(null);
 const [q,setQ]=useState(''),[applied,setApplied]=useState('');
 const hits=applied?documentMatches(applied,docs):[];
 return <><PanelTitle icon={FileText} title="Mis documentos" description="Busca en tus PDF y apuntes. Los fragmentos conservan su propia referencia y número de página."/>
   <div className="upload-box"><span className="panel-icon"><Icon as={Upload}/></span><div><h2>Subir PDF o apuntes</h2><p>PDF con texto seleccionable o TXT · Hasta 25 MB</p></div><button className="primary" disabled={uploading} onClick={()=>file.current.click()}>{uploading?'Leyendo…':'Seleccionar archivo'}</button><input ref={file} type="file" accept=".pdf,.txt,application/pdf,text/plain" hidden onChange={e=>{const f=e.target.files[0];e.target.value='';if(f)load(f);}}/></div>
   <div className="norm-list">{docs.map(doc=><div key={doc.id}><div><strong>{doc.name}</strong><p>{doc.pages.length} {doc.pages[0]?.page?'páginas con texto':'bloque de texto'}</p></div><button className="icon-btn" aria-label={'Quitar '+doc.name} onClick={()=>remove(doc.id)}><Icon as={X}/></button></div>)}</div>
   {docs.length>0&&<form className="document-search" onSubmit={e=>{e.preventDefault();if(q.trim())setApplied(q.trim());}}><label htmlFor="notes-query">Buscar en mis documentos</label><div className="input-row"><input id="notes-query" value={q} onChange={e=>setQ(e.target.value)} required maxLength={500} placeholder="Ej. velocidad en travesías"/><button className="primary"><Icon as={Search} size={16}/> Buscar</button></div></form>}
   {applied&&<><div className="subhead"><h2>Coincidencias en tus archivos</h2><button className="ghost" onClick={()=>runOfficial(applied)}>Contrastar con el BOE</button></div>
   <div className="notes-grid"><div><h3>Documento aportado</h3>{hits.length?hits.map((h,i)=><article key={i} className="note-hit"><strong>{h.name}</strong><p className="subtle">{h.page?'Página '+h.page:'TXT sin paginación'}</p><p>{h.text}</p></article>):<Empty>No hay coincidencias en los archivos.</Empty>}</div>
   {official?.query===applied&&<div><h3>Normativa oficial</h3><p className="subtle">Comprueba los dos textos por separado. Cualquier diferencia debe verificarse en el artículo del BOE.</p>{official.refs?.length?official.refs.map((r,i)=><article key={i} className="note-hit official-hit"><button className="official-link" onClick={()=>onOpen(r.item)}>{r.item.title}</button><p className="subtle">{r.item.norm.label}</p>{r.excerpts.map((line,j)=><p key={j}>{line}</p>)}</article>):<Empty>{missing}</Empty>}</div>}</div></>}
 </>;
}
