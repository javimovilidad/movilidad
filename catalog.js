export const missing='No he podido localizar una referencia oficial que confirme esta respuesta.';
export const boe=id=>'https://www.boe.es/buscar/act.php?id='+id;
export const officialId=/^BOE-A-\d{4}-\d{1,8}$/;
export const mainCatalog=[
 ['BOE-A-2015-11722','Ley de Tráfico','Ley'],
 ['BOE-A-2003-23514','Reglamento General de Circulación','Reglamento'],
 ['BOE-A-1999-1826','Reglamento General de Vehículos','Reglamento'],
 ['BOE-A-2009-9481','Reglamento General de Conductores','Reglamento'],
 ['BOE-A-1994-8985','Procedimiento Sancionador de Tráfico','Reglamento'],
 ['BOE-A-2025-24545','Ley de Movilidad Sostenible','Ley'],
 ['BOE-A-2021-21006','Ley 18/2021 · Reforma de tráfico','Modificación'],
 ['BOE-A-2026-2140','Real Decreto 52/2026 · Registro de vehículos personales ligeros','Modificación'],
 ['BOE-A-2026-13889','Real Decreto 518/2026 · Reforma de circulación','Modificación'],
];
export const sources=[
 {name:'Boletín Oficial del Estado',short:'BOE',url:'https://www.boe.es/biblioteca_juridica/codigos/codigo.php?id=020_Codigo_de_Trafico_y_Seguridad_Vial',usage:'Legislación española'},
 {name:'Dirección General de Tráfico',short:'DGT',url:'https://www.dgt.es/',usage:'Información y guías oficiales'},
 {name:'Derecho de la Unión Europea',short:'EUR-Lex',url:'https://eur-lex.europa.eu/homepage.html?locale=es',usage:'Legislación de la UE'},
];
export const questions=[
 ['Adelantar a un ciclista','¿Qué separación lateral debo dejar al adelantar a un ciclista?'],
 ['Velocidad en carretera','¿Cuál es la velocidad de un turismo en una carretera convencional?'],
 ['Prioridad en cruces','¿Quién tiene preferencia en una intersección sin señalizar?'],
 ['Alumbrado','¿Cuándo es obligatorio utilizar el alumbrado?'],
 ['Adelantar por la derecha','¿Cuándo puedo adelantar por la derecha?'],
 ['Documentación','¿Qué documentación debe llevar un conductor?'],
 ['Patinetes eléctricos','¿Qué normas regulan los vehículos de movilidad personal?'],
];
export const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Atlantic/Canary',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()).replaceAll('-','');
export const dateLabel=(date)=>/^\d{8}$/.test(date??'')?date.slice(6,8)+'/'+date.slice(4,6)+'/'+date.slice(0,4):'Sin fecha identificada';
export const validDate=(value)=>/^\d{8}$/.test(value??'')&&value!=='00000000'?value:'';
export const clean=s=>String(s??'').replace(/\s+/gu,' ').trim();
