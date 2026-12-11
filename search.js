import {boe,clean,today} from './catalog.js';
const ley='BOE-A-2015-11722', circulacion='BOE-A-2003-23514', vehiculos='BOE-A-1999-1826', conductores='BOE-A-2009-9481';
export const keyFor=(id,anchor)=>id+':'+anchor;
export const simpler=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/gu,'');
const aliases=Object.fromEntries(Object.entries({
 bicicleta:'ciclo',bicicletas:'ciclo',bici:'ciclo',bicis:'ciclo',ciclista:'ciclo',ciclistas:'ciclo',ciclos:'ciclo',ciclomotor:'ciclomotor',
 coche:'turismo',coches:'turismo',turismos:'turismo',auto:'turismo',moto:'motocicleta',motos:'motocicleta',camioneta:'furgoneta',
 prioridad:'preferencia',cruce:'interseccion',cruces:'interseccion',intersecciones:'interseccion',rotonda:'glorieta',rotondas:'glorieta',
 luces:'alumbrado',luz:'alumbrado',faros:'alumbrado',azotea:'techo',patinete:'vmp',patinetes:'vmp',monopatin:'vmp',monopatines:'vmp',
 rebasar:'adelantar',adelanto:'adelantar',adelantamientos:'adelantar',adelantamiento:'adelantar',adelantando:'adelantar',
 multas:'sancion',multa:'sancion',sanciones:'sancion',papeles:'documentacion',documentos:'documentacion',carnet:'permiso',carne:'permiso',
 infantil:'infantil',sillita:'infantil',sillitas:'infantil',nino:'menor',ninos:'menor',itv:'inspeccion',separacion:'distancia',
}));
const stop=new Set('que quien como cuando donde cual cuales cuanto cuanta unos unas estoy esta estan estas esos este los las del para con sin por mas puedo puede pueden debo debe deben tengo tiene llevar hacer permite articulo segun dice norma normativa trafico circulacion vehiculo vehiculos conductor conductores'.split(' '));
const words=s=>simpler(s).replace(/vehiculos? de movilidad personal/g,'vmp').match(/[a-z0-9]{2,}/g)?.filter(x=>!stop.has(x)).map(x=>aliases[x]??x)??[];

export function status(norm,block,version,day=today()){
 if(!version?.date)return 'Fecha por verificar';
 if(version.date>day)return 'Pendiente de entrada en vigor';
 if(norm.annulment==='S'&&(!norm.annulled||norm.annulled<=day))return 'Anulada según el BOE';
 if(norm.repeal==='S'&&(!norm.repealed||norm.repealed<=day))return 'Derogada según el BOE';
 if(norm.expired==='S')return 'Vigencia agotada según el BOE';
 if(block.until&&block.until<=day)return 'Retirada del consolidado';
 if(block.versions.some(v=>v!==version&&v.date&&v.date<=day&&(v.date>version.date||(v.date===version.date&&v.published>version.published))))return 'Redacción anterior';
 if(norm.original)return 'Texto original · vigencia no consolidada';
 if(norm.repeal!=='N'||norm.annulment!=='N')return 'Vigencia por verificar';
 if(version.lines.slice(0,3).some(line=>/^\s*[(\[]?\s*(?:Derogad[oa]|Suprimid[oa]|Anulad[oa]|Sin contenido)\s*[.)\]]*\s*$/i.test(line)))return 'Suprimida o derogada en el consolidado';
 return version.modifier&&version.modifier!==norm.id?'Vigente · modificada':'Vigente según el consolidado';
}
export const current=(block,day=today())=>block.versions.filter(v=>v.date&&v.date<=day&&(!v.published||v.published<=day)).at(-1)??block.versions[0];
export const versionLink=(norm,block,version)=>norm.original?'https://www.boe.es/buscar/doc.php?id='+norm.id:boe(norm.id)+(version?.published?'&p='+version.published:'')+'#'+block.anchor;
export const articleNo=(heading)=>(heading.match(/^Art[ií]culo\s+(\d+\s*(?:bis|ter|quater)?)/i)?.[1]??'').trim();
export const isCurrent=(item)=>item.state.startsWith('Vigente');
export function makeIndex(norms,day=today()){
 return norms.flatMap(norm=>norm.blocks.map(block=>{
   const version=current(block,day);
   const title=version.lines[0]??block.heading;
   return {norm,block,version,title,no:articleNo(title)||articleNo(block.heading),key:keyFor(norm.id,block.anchor),state:status(norm,block,version,day)};
 }));
}
const briefs=[
 {test:q=>/adelant|rebas|sobrepas|pas(?:ar|o|as) (?:a|por al lado de)/.test(q)&&/bici|ciclista|ciclo/.test(q)&&!/continua|prohib|arcen|velocidad|grupo|senal|tunel/.test(q), answer:'Deja al menos 1,5 m al adelantar a un ciclo o ciclomotor. Si hay más de un carril por sentido, cambia por completo de carril. No pongas en peligro a ciclistas que circulen en sentido contrario.',example:'Si alcanzas a un ciclista y tienes dos carriles en tu sentido, pasa íntegramente al carril contiguo cuando puedas hacerlo con seguridad.',refs:[[ley,'a35','20220321','4.',/^4\./]]},
 {test:q=>/adelant|rebas/.test(q)&&/derecha/.test(q)&&!/atasco|retencion|carril de aceleracion|glorieta/.test(q),answer:'Por regla general se adelanta por la izquierda. Se puede adelantar por la derecha en los supuestos indicados, como cuando el vehículo anuncia que va a girar o parar a la izquierda, o en poblado con dos carriles señalizados en el mismo sentido si se puede hacer sin peligro.',example:'En una avenida con dos carriles marcados en el mismo sentido, comprueba que la maniobra por el carril derecho puede hacerse sin peligro.',refs:[[circulacion,'a82','20040123','2 y 3',/^[23]\./],[ley,'a33','20160131','1 a 3',/^[123]\./]]},
 {test:q=>/carretera.*convencional|convencional/.test(q)&&/veloc|limite|km|correr/.test(q)&&!/remolque|furgoneta|camion|autobus|novel|obras|bicicleta|ciclista|lluvia/.test(q),answer:'Para un turismo, el límite genérico en carretera convencional es 90 km/h. Con separación física de los sentidos, el titular de la vía puede fijar hasta 100 km/h para determinadas clases de vehículos. Atiende a la señalización aplicable.',example:'Si conduces un turismo por una carretera convencional sin límite específico señalizado, toma 90 km/h como límite genérico, siempre adaptando la velocidad a las condiciones.',refs:[[circulacion,'a48','20261001','1.a)',/Turismos, motocicletas|^Convencional \||^1\.º En carreteras convencionales/],[circulacion,'a47','',null,/^Los titulares|^En defecto|^Los límites/]]},
 {test:q=>/interseccion|cruce/.test(q)&&/preferencia|prioridad|ceder|pasa/.test(q)&&/sin senal|no hay senal|no esta senal|sin indicar/.test(q),answer:'En una intersección sin señalización de prioridad, cede a quien viene por tu derecha. Hay excepciones para vías pavimentadas frente a las no pavimentadas, vehículos sobre raíles y vehículos que ya circulan por una glorieta, autopista o autovía.',example:'En un cruce sin señales entre dos calles pavimentadas, deja pasar al coche que se aproxima por la derecha.',refs:[[circulacion,'a57','20040123','1, letras a) a d)',/^1\.|^[abcd]\)/]]},
 {test:q=>/alumbrado|luces|faros/.test(q)&&/oblig|cuando|encend|usar/.test(q)&&!/antiniebla|largas|cortas|moto|bicicleta|posicion|vmp|patinete|movilidad personal/.test(q),answer:'Usa el alumbrado correspondiente entre el anochecer y el amanecer, y a cualquier hora al circular por túneles y demás tramos señalizados. También hay supuestos de uso diurno y de visibilidad reducida.',example:'Si entras en un túnel a mediodía, utiliza el alumbrado que corresponda aunque el tramo exterior esté iluminado.',refs:[[circulacion,'a98','20261001','1',/^1\./],[ley,'a43','20160131','1 y 2',/^[12]\.|^[ab]\)/],[circulacion,'a106','',null,/^1\./]]},
 {test:q=>/document|papeles|carnet/.test(q)&&/llevar|conductor|coche|vehiculo/.test(q)&&!/extranj|alquiler|remolque|seguro|multa/.test(q),answer:'En un turismo, lleva el permiso de conducir, el permiso de circulación y la tarjeta de inspección técnica. La Ley de Tráfico prevé acreditar las autorizaciones en formato físico o digital.',example:'Antes de salir con un coche prestado, comprueba que dispones de tu permiso de conducir y de la documentación del vehículo.',refs:[[conductores,'a3','20091208','2',/^2\./],[vehiculos,'a26','19990726','1.a) y 1.b)',/^1\.|^[ab]\)/],[ley,'a59','20220321','1',/^La tenencia/]]},
 {test:q=>/patinete|\bvmp\b|movilidad personal/.test(q)&&/alumbrado|luces|luz/.test(q)&&/dia|diurn/.test(q)&&!/t[úu]nel|noche|destello/.test(q),answer:'El Reglamento establece el alumbrado para los VMP. El uso diurno se exige un año después de la entrada en vigor del Real Decreto 518/2026, es decir, desde el 1 de octubre de 2027.',example:'Para un trayecto diurno normal, comprueba la fecha del viaje. El régimen del alumbrado nocturno sigue siendo distinto.',refs:[[circulacion,'a1-8','20261001','5',/^5\./],['BOE-A-2026-13889','original-5','20261001',null,/^La utilización durante/],['BOE-A-2026-13889','original-8','20261001',null,/^El presente real decreto|^Este real decreto/]]},
 {test:q=>/vehiculos? de movilidad personal|\bvmp\b|patinete/.test(q)&&/norma|regula|requisito general/.test(q),answer:'El Reglamento General de Circulación regula el uso de los VMP, junto con las ordenanzas municipales. El Reglamento General de Vehículos regula su certificado, inscripción e identificación. Algunos VMP no certificados se acogen a un régimen transitorio.',example:'Para un patinete concreto, consulta primero sus requisitos de identificación y después las reglas de circulación aplicables a tu vía.',refs:[[circulacion,'a1-8','20261001',null,/^1\.|movilidad personal/i],[vehiculos,'a2-2','20260130','2',/^2\.|^[abc]\)/],['BOE-A-2026-2140','original-3','20260130',null,/^Los vehículos de movilidad/],['BOE-A-2026-13889','original-5','20261001',null,/^La utilización durante/]]},
 {test:q=>/veloc|^limite/.test(q)&&/ciudad|urbana|poblado/.test(q)&&!/fuera|travesia|autovia|autopista|mercancias|senal|calle residencial/.test(q),answer:'El límite genérico en vías urbanas es 20 km/h en plataforma única, 30 km/h en vías de un carril por sentido y 50 km/h en vías de dos o más carriles por sentido. Comprueba los límites específicos señalizados.',example:'En una calle con acera diferenciada y un solo carril por sentido, el límite genérico es 30 km/h.',refs:[[circulacion,'a50','20210511','1 a 3',/^1\.|^[abc]\)|^A estos efectos|^[23]\./]]},
 {test:q=>/orden|jerarqui|prioridad|preferencia/.test(q)&&/senal|semaforo/.test(q)&&!/interseccion|cruce/.test(q),answer:'El orden es agentes, señalización y balizamiento circunstancial, semáforos, señales verticales y marcas viales. Entre señales del mismo tipo que se contradicen, prevalece la más restrictiva.',example:'Si un agente te ordena detenerte aunque el semáforo esté en verde, sigue la orden del agente.',refs:[[circulacion,'a133','20250701','1 y 2',/^[12]\.|^[abcde]\)/]]},
 {test:q=>/alcohol|alcoholemia/.test(q)&&/limite|tasa|cuanto|permit|alcoholemia/.test(q)&&!/delito|penal|multa|positivo|puntos/.test(q),answer:'La tasa general máxima es 0,5 g/l en sangre o 0,25 mg/l en aire espirado. Hay límites inferiores para determinados transportes y para conductores durante los dos primeros años. Los conductores menores de edad tienen tasa cero.',example:'Para distinguir los supuestos, comprueba la edad, la antigüedad del permiso y el tipo de vehículo o transporte antes de aplicar una tasa.',refs:[[circulacion,'a20','20040123',null,/^No podrán|^Cuando se trate|^Los conductores de cualquier/],[ley,'a14','20220321','1',/^1\./]]},
 {test:q=>/sillita|retencion infantil|silla.*nino|cinturon.*nino/.test(q)&&!/taxi|bus|autocar|transporte escolar|delante|airbag|excepcion/.test(q),answer:'En un turismo, los menores de hasta 135 cm deben usar un sistema de retención infantil homologado y adaptado a su talla y peso. Como regla general deben ir en los asientos traseros.',example:'Si llevas a un menor de 125 cm en un turismo, instala detrás un sistema homologado adecuado a su talla y peso.',refs:[[circulacion,'a117','20151001','1 y 3',/^En todo caso|^3\.|^Dichos ocupantes|^[123]\.º/]]},
 {test:q=>/acera/.test(q)&&/vmp|patinete|movilidad personal/.test(q)&&!/movilidad reducida|silla|ordenanza concreta/.test(q),answer:'Como regla general, los VMP no pueden circular por las aceras. Consulta la ordenanza municipal para saber por qué vías está autorizada su circulación.',example:'Para ir por una calle con acera y calzada, comprueba si el municipio autoriza los VMP en la calzada o en un itinerario habilitado.',refs:[[ley,'a25','20220321','5',/^5\./],[circulacion,'a1-8','20261001','1 y 6',/^[16]\./]]},
 {test:q=>/casco/.test(q)&&/bicicleta|ciclista|bici/.test(q)&&!/competicion|profesional|exencion|medica/.test(q),answer:'En bicicleta es obligatorio llevar casco homologado o certificado y abrochado en vías interurbanas. También es obligatorio en cualquier vía para los menores de 16 años, y para quienes circulan profesionalmente en vías urbanas y travesías.',example:'Una persona de 15 años que circula en bicicleta por una calle urbana debe llevar casco correctamente abrochado.',refs:[[circulacion,'a118','20261001','2',/^2\.|^Los conductores que desarrollen/]]},
 {test:q=>/multa|sancion/.test(q)&&/plazo|pronto pago|descuento|cuanto tiempo|dias/.test(q)&&!/prescrip|recurso|judicial|parquimetro|ora\b/.test(q),answer:'Como regla general, puedes pagar con reducción del 50 % dentro de los 20 días naturales desde el día siguiente a la notificación. Comprueba si la infracción está excluida. El pago voluntario abreviado supone renunciar a formular alegaciones.',example:'Si recibes una notificación, toma el día siguiente como el primero del plazo y comprueba la infracción indicada antes de elegir entre pagar o alegar.',refs:[[ley,'a93','20220321','1 y 2',/^[12]\./],[ley,'a94','20160131',null,/^Una vez|^[ab]\)/]]},
];
export function briefFor(query,index){
 const b=briefs.find(x=>x.test(simpler(query)));
 if(!b)return null;
 const matches=b.refs.map(([id,anchor,date,part,pattern])=>{
   const item=index.find(x=>x.key===keyFor(id,anchor)&&(isCurrent(x)||x.norm.original&&x.state.startsWith('Texto original'))&&(!date||date===x.version.date));
   const excerpts=item?.version.lines.slice(1).filter(line=>pattern.test(line)).slice(0,8);
   return item&&excerpts?.length?{item,excerpts,part}:null;
 });
 if(matches.some(x=>!x))return null;
 return {answer:b.answer,example:b.example,refs:matches,mode:'Guía documentada'};
}

function termScore(term,set){
 if(set.has(term))return 1;
 return term.length>=5&&[...set].some(x=>x.length>=5&&x.startsWith(term.slice(0,-2))) ? 0.3 : 0;
}
export function lookup(query,items,{limit=10,history=false}={}){
 const q=simpler(query).trim();
 const exact=q.match(/^(?:(?:articulo|art\.?|articulos)\s*)?(\d{1,3}(?:\s*bis|\s*ter|\s*quater)?)(?:\.(\d{1,2})(?:\.[a-z])?)?(?:\s+(.*))?$/);
 if(exact){
   const [,number,part,qualifier]=exact;
   const qualifierWords=words(qualifier??'');
   return items.filter(x=>simpler(x.no).replaceAll(' ','')===number.replaceAll(' ','')&&qualifierWords.every(w=>words(x.norm.label+' '+x.norm.title).includes(w))).slice(0,20).map(item=>({item,part,excerpts:(part?item.version.lines.filter(l=>l.startsWith(part+'.')):item.version.lines.slice(1,4)).slice(0,4)}));
 }
 const queryWords=[...new Set(words(query))].slice(0,18);
 if(!queryWords.length)return [];
 const scored=(history?items:items.filter(isCurrent)).map(item=>{
   const heading=new Set(words(item.title));
   const scope=new Set(words(item.block.context));
   const lines=item.version.lines.slice(1).slice(0,650);
   const hits=lines.map((line,i)=>{
     const body=new Set(words(line));
     const count=queryWords.reduce((sum,w)=>sum+termScore(w,body),0);
     return {line,i,count};
   }).sort((a,b)=>b.count-a.count);
   const titleScore=queryWords.reduce((sum,w)=>sum+2*termScore(w,heading)+.2*termScore(w,scope),0);
   const best=hits[0]?.count??0;
   const score=best*1.6+titleScore+(hits[1]?.count??0)*.15;
   const matched=new Set(queryWords.filter(w=>termScore(w,heading)||hits.slice(0,2).some(h=>termScore(w,new Set(words(h.line)))))).size;
   return {item,score,matched,excerpts:hits.filter(h=>h.count>0).slice(0,2).sort((a,b)=>a.i-b.i).map(h=>h.line)};
 });
 const min=queryWords.length===1?1:Math.min(3,Math.max(2,Math.floor(queryWords.length*.44)));
 return scored.filter(x=>x.matched>=min&&x.score>=2&&x.excerpts.length).sort((a,b)=>b.score-a.score).slice(0,limit);
}
export function extractReference(record){
 const {item,excerpts,part}=record;
 return [item.title+(part?' · Apartado '+part:''),item.norm.title,versionLink(item.norm,item.block,item.version)].join('\n');
}
export function documentMatches(query,docs){
 const terms=[...new Set(words(query))];
 if(!terms.length)return [];
 return docs.flatMap(doc=>doc.pages.flatMap(({page,text})=>{
   const chunks=text.match(/.{1,850}(?:\s|$)/gu)??[text];
   const ranked=chunks.map(chunk=>({chunk:clean(chunk),score:terms.filter(t=>termScore(t,new Set(words(chunk)))).length})).sort((a,b)=>b.score-a.score);
   const best=ranked[0];
   return best?.score>=Math.min(2,terms.length)?[{name:doc.name,page,text:best.chunk,score:best.score}]:[];
 })).sort((a,b)=>b.score-a.score).slice(0,10);
}
