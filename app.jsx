import React,{useEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ArrowRight,ArrowUpRight,Bookmark,BookOpen,CarFront,Check,ChevronRight,Clock3,FileText,GitCompareArrows,Globe2,GraduationCap,History,Menu,Moon,Search,ShieldCheck,Signpost,SlidersHorizontal,Sun,X} from 'lucide-react';
import {dateLabel,mainCatalog,missing,officialId,questions,today} from './catalog.js';
import {articleNo,briefFor,isCurrent,keyFor,lookup,makeIndex} from './search.js';
import {readCache,readDocument,readPref,writeCache,writePref} from './storage.js';
import {ArticleCard,ArticleDialog,Compare,Empty,Icon,Notes,PanelTitle,Results,Sources} from './panels.jsx';
import './style.css';

const nav=[['search',Search,'Consultar normativa'],['explore',BookOpen,'Explorar artículos'],['compare',GitCompareArrows,'Comparador'],['notes',FileText,'Mis documentos'],['study',GraduationCap,'Modo estudio'],['favorites',Bookmark,'Favoritos'],['history',History,'Historial'],['sources',Globe2,'Fuentes oficiales']];
const categories=[
 ['Velocidad','Velocidades máximas'],['Adelantamientos','Adelantar a un ciclista'],['Señalización','Orden de prioridad de las señales'],['Prioridad de paso','Preferencia en cruce sin señalizar'],['Vehículos y VMP','Normas de los vehículos de movilidad personal'],['Seguridad vial','Cinturón y sistemas de retención infantil'],
];
const question0=questions[0][1];
const formatTime=iso=>new Intl.DateTimeFormat('es-ES',{dateStyle:'medium',timeStyle:'short',timeZone:'Atlantic/Canary'}).format(new Date(iso));
const fromRecord=item=>({item,excerpts:item.version.lines.slice(1,4),part:null});
const api=async(path,options)=>{const response=await fetch(path,options);const data=await response.json();if(!response.ok)throw Error(data.error??'No se pudo completar la solicitud.');return data;};
const merged=(base,more)=>[...new Map([...base,...more].map(x=>[x.id,x])).values()];
function uniqueSplit(records){return [...new Map(records.map(x=>[x.item.key,x])).values()];}

function Quiz({index,selection,onOpen}){
 const candidates=useMemo(()=>{
   const chosen=uniqueSplit(selection).map(x=>x.item);
   if(chosen.length)return chosen;
   return ['35','48','57','82','98','117'].map((no,i)=>index.find(x=>x.norm.id===mainCatalog[i===0?0:1][0]&&x.no===no&&isCurrent(x))).filter(Boolean);
 },[index,selection]);
 const [round,setRound]=useState(0),[choice,setChoice]=useState(null),[count,setCount]=useState(0),[score,setScore]=useState(0);
 const correct=candidates[round%candidates.length];
 const options=useMemo(()=>{
   if(!correct)return [];
   const others=index.filter(x=>x.norm.id===correct.norm.id&&x.no&&x.no!==correct.no&&isCurrent(x));
   const other=[...new Map(others.map(x=>[x.no,x])).values()];
   if(!other.length)return [correct];
   const distractors=Array.from({length:Math.min(3,other.length)},(_,i)=>other[(round*11+i*7)%other.length]);
   const list=[...new Map(distractors.map(x=>[x.no,x])).values()];
   list.splice((round+1)%(list.length+1),0,correct);
   return list;
 },[correct,index,round]);
 const fragment=correct?.version.lines.find(x=>x.length>70&&!/^Art[ií]culo/i.test(x));
 return <><PanelTitle icon={GraduationCap} title="Modo estudio" description="Practica cómo reconocer el artículo que respalda cada fragmento del BOE."/>
   {correct&&fragment&&<div className="quiz"><div className="subhead"><h2>Localiza el artículo</h2><span className="state green">{score} / {count} aciertos</span></div><p>¿En qué artículo de <strong>{correct.norm.label}</strong> aparece este texto?</p><blockquote>{fragment}</blockquote><div className="quiz-options">{options.map(option=><button key={option.key} disabled={Boolean(choice)} className={choice?(option.key===correct.key?'correct':choice===option.key?'incorrect':''):''} onClick={()=>{setChoice(option.key);setCount(count+1);if(option.key===correct.key)setScore(score+1);}}>Artículo {option.no}</button>)}</div>
   {choice&&<div className="quiz-feedback" role="status"><p>{choice===correct.key?'Correcto.':'La respuesta correcta es el artículo '+correct.no+'.'} {correct.title}</p><button className="ghost" onClick={()=>onOpen(correct)}>Leer el artículo</button><button className="primary" onClick={()=>{setRound(round+1);setChoice(null);}}>Siguiente pregunta</button></div>}</div>}
   {(!correct||!fragment)&&<Empty>No hay artículos con un pasaje adecuado para generar una pregunta.</Empty>}
 </>;
}

function App(){
 const [norms,setNorms]=useState([]),[docs,setDocs]=useState([]);
 const [tab,setTab]=useState('search'),[mode,setMode]=useState(()=>readPref('theme','light'));
 const [sidebar,setSidebar]=useState(false),[moreExamples,setMoreExamples]=useState(false),[query,setQuery]=useState(''),[applied,setApplied]=useState(question0),[type,setType]=useState('Todos');
 const [response,setResponse]=useState(null),[busy,setBusy]=useState(false),[ai,setAi]=useState(false);
 const [favorites,setFavorites]=useState(()=>readPref('favorites',[])),[history,setHistory]=useState(()=>readPref('history',[]));
 const [article,setArticle]=useState(null),[compareKey,setCompareKey]=useState(''),[study,setStudy]=useState([]);
 const [explore,setExplore]=useState(''),[exploreNorm,setExploreNorm]=useState(''),[limit,setLimit]=useState(18),[legalNotes,setLegalNotes]=useState(null);
 const [refreshing,setRefreshing]=useState(false),[uploading,setUploading]=useState(false),[notice,setNotice]=useState(''),[loadingError,setLoadingError]=useState('');
 const run=useRef(0),deepOpened=useRef(false),noticeTimer=useRef(null),refreshAttempted=useRef(false);
 const index=useMemo(()=>makeIndex(norms),[norms]);
 const counts=useMemo(()=>({docs:norms.length,articles:index.filter(x=>x.no&&isCurrent(x)).length}),[norms,index]);
 const toast=text=>{clearTimeout(noticeTimer.current);setNotice(text);noticeTimer.current=setTimeout(()=>setNotice(''),6500);};
 useEffect(()=>{
   Promise.allSettled([api('/api/corpus'),readCache('norms')]).then(([base,cached])=>{
     const initial=base.status==='fulfilled'?base.value:[];
     const cachedNorms=cached.status==='fulfilled'&&Array.isArray(cached.value)?cached.value:[];
     const usable=cachedNorms.filter(n=>!initial.some(x=>x.id===n.id&&(x.checked>n.checked||x.updated>n.updated)));
     const data=merged(initial,usable);
     setNorms(data);
     if(!data.length)setLoadingError('No se pudo cargar el índice del BOE. Actualiza la página para volver a intentarlo.');
   });
   readCache('docs').then(x=>Array.isArray(x)&&setDocs(x)).catch(()=>{});
   api('/api/status').then(x=>setAi(x.ai)).catch(()=>{});
 },[]);
 useEffect(()=>{document.documentElement.dataset.theme=mode;writePref('theme',mode);},[mode]);
 useEffect(()=>{
   if(!index.length||deepOpened.current)return;
   deepOpened.current=true;
   const params=new URLSearchParams(location.search);
   const id=params.get('norm'),anchor=params.get('art');
   if(id&&anchor&&officialId.test(id)){
     const local=index.find(x=>x.key===keyFor(id,anchor));
     if(local)setArticle(local);
     else api('/api/norm?id='+id).then(norm=>{const found=makeIndex([norm]).find(x=>x.block.anchor===anchor);if(found){setNorms(prev=>merged(prev,[norm]));setArticle(found);}else toast('No se ha encontrado el artículo del enlace.');}).catch(()=>toast('No se pudo abrir la disposición enlazada.'));
   }
 },[index]);
 useEffect(()=>{
   if(norms.length&&!refreshAttempted.current){
     refreshAttempted.current=true;
     if(norms.some(n=>n.checked<today()))refresh();
   }
 },[norms]);
 const initial=useMemo(()=>index.length?briefFor(question0,index):null,[index]);
 const navigate=view=>{setTab(view);setSidebar(false);window.scrollTo({top:0,behavior:'instant'});};
 function toggleFavorite(key){
   const next=favorites.includes(key)?favorites.filter(x=>x!==key):[key,...favorites];
   setFavorites(next);writePref('favorites',next);toast(next.includes(key)?'Artículo guardado.':'Artículo quitado de favoritos.');
 }
 async function search(value,filter=type){
   const text=value.trim();
   if(!text)return;
   const session=++run.current;
   setQuery(text);setType(filter);setApplied(text);setBusy(true);setResponse(null);navigate('search');
   const recent=[{query:text,date:new Date().toISOString()},...history.filter(h=>h.query!==text)].slice(0,40);
   setHistory(recent);writePref('history',recent);
   try{
     const pool=filter==='Todos'?index:index.filter(x=>x.norm.type===filter);
     const verified=briefFor(text,pool);
     if(verified){setResponse(verified);return;}
     const refs=lookup(text,pool,{limit:8});
     const exact=/^(?:(?:art[íi]culo|art\.?)\s*)?\d{1,3}(?:\s*bis|\s*ter|\s*quater)?(?:\.\d+)?(?:\s+(?:reglamento|ley|rd).*)?$/i.test(text);
     if(!ai||!refs.length||exact){setResponse({refs:refs.slice(0,5),mode:exact?'Consulta por artículo':''});return;}
     try{
       const data=await api('/api/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:text,keys:refs.map(r=>r.item.key)})});
       if(session!==run.current)return;
       const verifiedAI=data.result?.refs?.map(r=>{
         const item=pool.find(x=>x.key===r.key&&x.version.date===r.date&&x.version.published===r.published);
         return item&&item.version.lines.join(' ').includes(r.quote)?{item,excerpts:[r.quote],part:r.quote.match(/^(\d+)\./)?.[1]}:null;
       });
       setResponse(data.found&&verifiedAI?.length&&verifiedAI.every(Boolean)?{answer:data.result.answer,example:data.result.example,refs:verifiedAI,mode:'Explicación generada con fuentes'}:{refs:refs.slice(0,4)});
     }catch(error){if(session===run.current)setResponse({refs:refs.slice(0,4),error:error.message});}
   }finally{if(session===run.current)setBusy(false);}
 }
 function searchNotes(value){
   const guide=briefFor(value,index);
   setLegalNotes({query:value,refs:guide?.refs??lookup(value,index,{limit:3})});
 }
 async function refresh(id){
   const ids=id?[id]:norms.map(x=>x.id);
   setRefreshing(true);
   try{
     const updates=[];
     const failed=[];
     const queue=[...ids];
     await Promise.all(Array.from({length:Math.min(3,ids.length)},async()=>{
       while(queue.length){
         const id=queue.shift();
         try{updates.push(await api('/api/norm?id='+encodeURIComponent(id)));}
         catch{failed.push(id);}
       }
     }));
     if(updates.length){
       const next=merged(norms,updates);
       setNorms(next);
       const persisted=await writeCache('norms',next).then(()=>true).catch(()=>false);
       toast(updates.length+' disposiciones consultadas en el BOE.'+(failed.length?' Se conserva la copia anterior de '+failed.length+' fuentes que no respondieron.':'')+(persisted?'':' La actualización se conservará durante esta sesión.'));
     }else toast(id?'No se pudo consultar '+id+' en el BOE. Comprueba el identificador de legislación consolidada.':'El BOE no respondió. Sigue disponible la copia indexada.');
   }finally{setRefreshing(false);}
 }
 async function upload(file){
   setUploading(true);
   try{
     const pages=await readDocument(file);
     const next=[{id:crypto.randomUUID(),name:file.name,pages},...docs];
     setDocs(next);
     await writeCache('docs',next).then(()=>toast('Documento preparado para buscar.')).catch(()=>toast('Documento disponible durante esta sesión.'));
   }catch(error){toast(error.message);}
   finally{setUploading(false);}
 }
 function remove(id){const next=docs.filter(x=>x.id!==id);setDocs(next);writeCache('docs',next).catch(()=>toast('No se pudo actualizar la copia guardada en el navegador.'));}
 const articleProps={onOpen:setArticle,onFavorite:toggleFavorite,favorites,onToast:toast};
 const activeResults=response??(!query?initial:null);
 const browse=useMemo(()=>{
   const filtered=index.filter(x=>!exploreNorm||x.norm.id===exploreNorm);
   return explore.trim()?lookup(explore,filtered,{limit:90,history:true}):filtered.filter(x=>exploreNorm||x.no&&isCurrent(x)).map(fromRecord);
 },[index,exploreNorm,explore]);
 const activeName=nav.find(x=>x[0]===tab)[2];
 return <div className="layout">
   {sidebar&&<button className="backdrop" onClick={()=>setSidebar(false)} aria-label="Cerrar navegación"/>}
   <aside className={'sidebar '+(sidebar?'open':'')}>
    <button className="brand" onClick={()=>navigate('search')}><span className="brand-sign"><Icon as={Signpost} size={25}/></span><span>NORMA VIAL <b>IA</b><small>NORMATIVA DE TRÁFICO</small></span></button>
    <div className="sidebar-scroll">
    <p className="nav-caption">ESPACIO DE CONSULTA</p>
    <nav aria-label="Navegación principal">{nav.map(([id,glyph,label])=><button key={id} className={'nav-link '+(tab===id?'active':'')} aria-current={tab===id?'page':undefined} onClick={()=>navigate(id)}><Icon as={glyph}/>{label}{tab===id&&<Icon as={ChevronRight} size={15}/>}</button>)}</nav>
    <div className="category-nav"><p className="nav-caption">TEMAS DE TRÁFICO</p>{categories.map(([label,q])=><button key={label} onClick={()=>search(q,'Todos')}><span></span>{label}</button>)}</div></div>
    <button className="sidebar-source" onClick={()=>navigate('sources')}><span className="source-shield"><Icon as={ShieldCheck} size={19}/></span><span><b>Fuentes oficiales</b><small>BOE · DGT · EUR-Lex</small></span><Icon as={ArrowUpRight} size={14}/></button>
   </aside>
   <div className="main">
    <header className="top"><div className="crumb"><button className="icon-btn menu" onClick={()=>setSidebar(true)} aria-label="Abrir navegación"><Icon as={Menu}/></button><span>Biblioteca vial</span><Icon as={ChevronRight} size={15}/><strong>{activeName}</strong></div><div className="top-tools"><button className="boe-chip" onClick={()=>navigate('sources')}><i/>Fuentes oficiales</button><button className="icon-btn theme" onClick={()=>setMode(mode==='light'?'dark':'light')} aria-label={mode==='light'?'Activar modo oscuro':'Activar modo claro'}><Icon as={mode==='light'?Moon:Sun} size={19}/></button></div></header>
    <main className="content">
     {loadingError&&<Empty>{loadingError}</Empty>}
     {tab==='search'&&<>
      <section className="hero"><div className="hero-copy"><span className="hero-tag"><Icon as={ShieldCheck} size={15}/> CONSULTA LEGAL DOCUMENTADA</span><h1>Normativa de tráfico,<br/><em>al alcance.</em></h1><p>Pregunta, encuentra y comprende la normativa.</p></div><span className="hero-note"><i/> Legislación española</span></section>
      <section className="search-panel">
       <form onSubmit={e=>{e.preventDefault();search(query);}}><label htmlFor="traffic-query">¿Qué quieres consultar sobre la normativa de tráfico?</label>
        <div className="input-row"><div className="search-field"><Icon as={Search} size={21}/><input id="traffic-query" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Ej. ¿Qué separación debo dejar al adelantar a un ciclista?" required maxLength={600}/></div><button className="primary" disabled={!index.length||busy} type="submit">Buscar<Icon as={ArrowRight} size={17}/></button></div>
       </form>
       <div className="examples-line"><div className="chips"><span>Prueba con</span>{questions.slice(0,moreExamples?questions.length:4).map(([label,q])=><button key={label} disabled={!index.length} onClick={()=>search(q,'Todos')}>{label}<Icon as={ArrowUpRight} size={13}/></button>)}<button className="more-examples" aria-expanded={moreExamples} onClick={()=>setMoreExamples(!moreExamples)}>{moreExamples?'Menos ejemplos':'Más ejemplos'}</button></div><label className="filter"><Icon as={SlidersHorizontal} size={15}/><select aria-label="Tipo de norma" value={type} onChange={e=>{setType(e.target.value);if(query.trim())search(query,e.target.value);}}>{['Todos','Ley','Reglamento','Modificación',...new Set(norms.map(x=>x.type).filter(x=>!['Ley','Reglamento','Modificación'].includes(x)))].map(x=><option key={x}>{x}</option>)}</select></label></div>
      </section>
      {!index.length&&!loadingError&&<Empty>Cargando el índice del BOE…</Empty>}{norms.some(n=>n.checked<today())&&<div className="stale-note">Algunas fuentes proceden de una consulta anterior al BOE. <button className="official-link" onClick={()=>navigate('sources')}>Revisar actualización</button></div>}
      <Results result={activeResults} query={applied} busy={busy} {...articleProps} onStudy={refs=>{setStudy(refs);navigate('study');}}/>
     </>}
     {tab==='explore'&&<><PanelTitle icon={BookOpen} title="Explorar artículos" description="Busca por número, por palabras clave o dentro de una disposición."/>
       <div className="explore-filters"><div className="search-field"><Icon as={Search}/><input aria-label="Número de artículo o palabra clave" placeholder="Ej. 35.4 o adelantamiento" value={explore} onChange={e=>{setExplore(e.target.value);setLimit(18);}}/></div><select aria-label="Filtrar por disposición" value={exploreNorm} onChange={e=>{setExploreNorm(e.target.value);setLimit(18);}}><option value="">Todas las disposiciones</option>{norms.map(n=><option value={n.id} key={n.id}>{n.label}</option>)}</select></div>
       <div className="compact-list">{browse.slice(0,limit).map(r=><div key={r.item.key}><span className="article-icon"><Icon as={FileText} size={17}/></span><button className="compact-title" onClick={()=>setArticle(r.item)}><strong>{r.item.title}</strong><small>{r.item.norm.label} · {r.item.norm.number}</small></button><span className="desktop-state">{dateLabel(r.item.version.date)}</span><button className="icon-btn" aria-label="Abrir artículo" onClick={()=>setArticle(r.item)}><Icon as={ChevronRight}/></button></div>)}</div>
       {!browse.length&&<Empty>{missing}</Empty>}{browse.length>limit&&<button className="ghost more" onClick={()=>setLimit(limit+18)}>Ver más artículos</button>}</>}
     {tab==='compare'&&(index.length?<Compare key={compareKey} index={index} presetKey={compareKey}/>:<Empty>Cargando el índice jurídico…</Empty>)}
     {tab==='notes'&&<Notes docs={docs} load={upload} remove={remove} uploading={uploading} runOfficial={searchNotes} official={legalNotes} onOpen={setArticle}/>}
     {tab==='study'&&<Quiz index={index} selection={study} onOpen={setArticle}/>}
     {tab==='sources'&&<Sources norms={norms} index={index} onRefresh={()=>refresh()} onAdd={refresh} loading={refreshing} onOpen={setArticle} onToast={toast}/>}
     {tab==='favorites'&&<><PanelTitle icon={Bookmark} title="Artículos favoritos" description="Tus referencias guardadas para consultarlas de nuevo."/>
       {favorites.length?favorites.map(key=>{const item=index.find(x=>x.key===key);return item&&<ArticleCard key={key} record={fromRecord(item)} {...articleProps}/>;}):<Empty>Todavía no has guardado artículos. Usa «Guardar» en un resultado.</Empty>}</>}
     {tab==='history'&&<><PanelTitle icon={Clock3} title="Historial de consultas" description="Recupera las búsquedas que has realizado en este navegador."/>
       {history.length?<><div className="compact-list">{history.map(h=><div key={h.query}><span className="article-icon"><Icon as={History} size={17}/></span><button className="compact-title" onClick={()=>search(h.query)}><strong>{h.query}</strong><small>{formatTime(h.date)}</small></button><Icon as={ChevronRight} size={17}/></div>)}</div><button className="ghost more" onClick={()=>{setHistory([]);writePref('history',[]);toast('Historial vaciado.');}}>Borrar historial</button></>:<Empty>Todavía no hay consultas en el historial.</Empty>}</>}
    <footer><span><Icon as={Signpost} size={16}/> NORMA VIAL IA</span><button onClick={()=>navigate('sources')}>{counts.docs} disposiciones · {counts.articles} artículos vigentes</button><span>Consulta {dateLabel(today())} · {ai?'Generación con fuentes':'Búsqueda documental'}</span></footer>
    </main>
   </div>
   <ArticleDialog item={article} onClose={()=>setArticle(null)} onCompare={item=>{setArticle(null);setCompareKey(item.key);navigate('compare');}}/>
   {notice&&<div className="toast" role="status"><Icon as={Check} size={17}/>{notice}<button className="icon-btn" aria-label="Cerrar aviso" onClick={()=>setNotice('')}><Icon as={X} size={16}/></button></div>}
 </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
