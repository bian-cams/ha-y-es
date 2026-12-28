/* Una sola interfaz para dos lugares: el sitio público (servidor propio) y la vista previa dentro de Claude. */
const API=(()=>{
const fallo=async r=>{let m='';try{m=(await r.json()).error}catch{}throw new Error(m||'No se pudo completar. Probá de nuevo en un minuto.')};
const pedir=async(u,o)=>{let r;try{r=await fetch(u,{credentials:'same-origin',...o})}catch{throw new Error('Sin conexión. Lo que escribiste sigue acá.')}if(!r.ok)await fallo(r);return r.json()};
const js=(u,d,m='POST')=>pedir(u,{method:m,headers:{'content-type':'application/json'},body:JSON.stringify(d)});
const publico={previa:false,
 estado:()=>pedir('/api/estado',{cache:'no-store'}),escuchar:null,foto:id=>'/foto/'+encodeURIComponent(id),
 reportar:(d,fotos)=>{const f=new FormData();f.append('datos',JSON.stringify(d));fotos.forEach((b,i)=>f.append('foto',b,i+'.jpg'));return pedir('/api/reportes',{method:'POST',body:f})},
 mios:()=>pedir('/api/mios',{cache:'no-store'}),avisar:d=>js('/api/avisos',d),denunciar:id=>js('/api/avisos/denunciar',{id}),borrar:id=>js('/api/avisos/borrar',{id}),
 entrar:clave=>js('/api/equipo/entrar',{clave}),cola:()=>pedir('/api/equipo/cola'),publicado:()=>pedir('/api/equipo/publicado'),salir:()=>js('/api/equipo/salir',{}),decidir:d=>js('/api/equipo/decidir',d),nivel:d=>js('/api/equipo/nivel',d),copias:()=>pedir('/api/equipo/copias'),estadisticas:()=>pedir('/api/equipo/estadisticas'),visita:()=>js('/api/visita',{}),comunicado:d=>js('/api/equipo/comunicado',d)};
if(!window.claude?.use)return Promise.resolve(publico);
/* vista previa: solo la dueña puede guardar */
return(async()=>{const T=n=>Promise.race([window.claude.use(n).catch(()=>null),new Promise(r=>setTimeout(()=>r(null),12000))]);
const[db,us,as]=await Promise.all([T('db'),T('user'),T('assets')]);const own=us?(await us.isOwner?.())===true:false;
const D={points:[],levels:[],avisos:[],config:{}},cb=[];const avisa=()=>cb.forEach(f=>f());
if(db){for(const c of['points','levels','avisos'])db.collection(c).onSnapshot(s=>{D[c]=s.docs.map(d=>({...d.data(),id:d.id}));avisa()},()=>{});for(const c of['modelo'])db.doc('config/'+c).onSnapshot(s=>{D.config[c]=s.exists?s.data():null;avisa()},()=>{})}
const no=()=>{if(!db||!own)throw new Error('Esta es la vista previa: los reportes de vecinos se van a guardar cuando el sitio esté publicado.')};
const nuevo=p=>p+Date.now().toString(36);
return{previa:true,own,visita:async()=>({}),estadisticas:async()=>{throw new Error('Las estadísticas se ven en el sitio publicado.')},escuchar:f=>cb.push(f),foto:id=>'/_blob/'+encodeURIComponent(id),
 estado:async()=>({niveles:Object.fromEntries(D.levels.map(l=>[l.id,l.level])),modelo:D.config.modelo,reportes:D.points.filter(p=>p.estado!=='rechazado').map(p=>({...p,estado:p.estado||'confirmado',comentario:p.nota||'',fotos:p.estado==='pendiente'?[]:p.fotos||[]})),avisos:D.avisos.filter(a=>a.estado==='aprobado'),equipo:own?{nombre:'',pendientes:D.points.filter(p=>p.estado==='pendiente').length+D.avisos.filter(a=>a.estado==='pendiente').length}:undefined}),
 reportar:async(d,fotos)=>{no();const ids=[];for(const b of fotos){if(!as)throw new Error('Acá no se pueden subir fotos. Envialo sin ellas.');ids.push((await as.upload(b)).id)}await db.doc('points/'+nuevo('p')).set({tipo:d.tipo,cm:d.cm??null,lat:d.lat,lon:d.lon,fecha:d.fecha,nota:d.comentario||'',fotos:ids,estado:'pendiente',creado:new Date().toISOString()});return{estado:'pendiente'}},
 avisar:async d=>{no();await db.doc('avisos/'+nuevo('a')).set({...d,estado:'pendiente',creado:new Date().toISOString()});return{}},
 mios:async()=>({reportes:[]}),denunciar:async()=>({}),borrar:async id=>{no();await db.doc('avisos/'+id).delete();return{}},
 entrar:async()=>{no();return{}},cola:async()=>{no();return{reportes:D.points.filter(p=>p.estado==='pendiente').map(p=>({...p,comentario:p.nota})),avisos:D.avisos.filter(a=>a.estado==='pendiente')}},
 publicado:async()=>{no();return{reportes:D.points.filter(p=>p.estado!=='pendiente'&&p.estado!=='rechazado').map(p=>({...p,comentario:p.nota,nfotos:p.fotos?.length||0})).sort((a,b)=>String(b.creado).localeCompare(a.creado)),avisos:D.avisos.filter(a=>a.estado==='aprobado')}},
 decidir:async d=>{no();const c=d.clase==='reporte'?'points':'avisos';await db.doc(c+'/'+d.id).update({estado:d.accion==='aprobar'?(c==='points'?'confirmado':'aprobado'):'rechazado'});return{}},
 comunicado:async d=>{no();await db.doc('avisos/'+nuevo('c')).set({tipo:'comunicado',categoria:d.institucion,titulo:d.titulo,detalle:d.detalle,zona:d.enlace||'',nombre:'',telefono:'',estado:'aprobado',vence:new Date(Date.parse(d.hasta+'T00:00:00-03:00')+864e5).toISOString(),creado:new Date().toISOString()});return{}},
 nivel:async d=>{no();await db.doc('levels/'+d.fecha).set({level:d.nivel});return{}}}})()})();
