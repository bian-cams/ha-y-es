"""Prueba el servidor local. Borrá .wrangler/state, corré "npm run dev", y después python3 test/servidor.py"""
import json, sys, urllib.request, urllib.error, uuid, os
B='http://localhost:8787'; O=urllib.request.build_opener(urllib.request.ProxyHandler({})); ok=mal=0
def ir(m,p,d=None,ip='1.1.1.1',ck='',ct='application/json',org=B):
    r=urllib.request.Request(B+p,method=m,data=d if isinstance(d,(bytes,type(None))) else json.dumps(d).encode()); r.add_header('CF-Connecting-IP',ip)
    if d is not None: r.add_header('content-type',ct)
    if org: r.add_header('origin',org)
    if ck: r.add_header('cookie',ck)
    try: x=O.open(r)
    except urllib.error.HTTPError as e: x=e
    b=x.read()
    try: j=json.loads(b)
    except Exception: j=b
    return x.status if hasattr(x,'status') else x.code,j,(x.headers.get('set-cookie') or '').split(';')[0],x.headers
def rep(d,fotos=(),**k):
    s=uuid.uuid4().hex; b=f'--{s}\r\ncontent-disposition: form-data; name="datos"\r\n\r\n{json.dumps(d)}\r\n'.encode()
    for f in fotos: b+=f'--{s}\r\ncontent-disposition: form-data; name="foto"; filename="x.jpg"\r\ncontent-type: image/jpeg\r\n\r\n'.encode()+f+b'\r\n'
    return ir('POST','/api/reportes',b+f'--{s}--\r\n'.encode(),ct='multipart/form-data; boundary='+s,**k)
def ve(n,c,x=''):
    global ok,mal
    if c: ok+=1
    else: mal+=1; print('FALLA',n,x)
F=open(os.path.join(os.path.dirname(__file__),'fotos/normal.jpg'),'rb').read(); P=dict(tipo='hay',lat=-25.1070,lon=-57.5278); n0=uuid.uuid4().int%200; I=lambda i:f'10.{n0}.{uuid.uuid4().int%250}.{i}'
est=lambda i,ck='':next((r for r in ir('GET','/api/estado?x='+uuid.uuid4().hex,ck=ck)[1]['reportes'] if r['id']==i),None)
# equipo
ve('clave mala',ir('POST','/api/equipo/entrar',{'clave':'x'},ip=I(1))[0]==401); s,_,E,h=ir('POST','/api/equipo/entrar',{'clave':'clave-de-prueba-local'},ip=I(2)); ve('entra',s==200 and E.startswith('equipo=')); ve('cookie segura','HttpOnly' in h['set-cookie'] and 'SameSite=Strict' in h['set-cookie'])
ve('cola cerrada',ir('GET','/api/equipo/cola')[0]==401); ve('cookie falsa',ir('GET','/api/equipo/cola',ck='equipo=9999999999.'+'0'*64)[0]==401)
ip=I(3); cs=[ir('POST','/api/equipo/entrar',{'clave':'y'},ip=ip)[0] for _ in range(8)]; ve('freno de intentos',cs[-1]==429,cs)
ve('otro origen',rep(P,org='https://malo.example')[0]==403); ve('sin origen',rep(P,org=None)[0]==403)
# confirmación
a=I(4); s,r1,ca,_=rep(P,ip=a); ve('primer reporte',s==201 and r1['estado']=='pendiente',(s,r1)); r2=rep(P,ip=a,ck=ca)[1]; ve('misma persona no confirma',r2['estado']=='pendiente',r2); r3=rep(P,ip=a)[1]; ve('misma conexión sin cookie no confirma',r3['estado']=='pendiente',r3)
r3b=rep(P,ip=I(5),ck=ca)[1]; ve('misma cookie en otra red no confirma',r3b['estado']=='pendiente',r3b)
r4=rep({**P,'lat':P['lat']+.0005},ip=I(6),fotos=[F+b'MZ-malo'])[1]; ve('dos personas confirman',r4.get('estado')=='confirmado',r4); ve('confirma los dos',est(r1['id'],E)['estado']=='confirmado'); ve('foto oculta',est(r4['id'],E)['fotos']==[])
Q={**P,'tipo':'bajo','lon':-57.535}; rep(Q,ip=I(7)); x=rep({**Q,'comentario':'<img src=x onerror=alert(1)>'},ip=I(8),fotos=[F])[1]; ve('seco pide al equipo',x['estado']=='pendiente'); ve('comentario oculto',est(x['id'],E)['comentario']=='')
L={**P,'lat':-25.0920,'lon':-57.5245}; rep(L,ip=I(30)); ve('lejos del agua conocida espera al equipo',rep(L,ip=I(31))[1]['estado']=='pendiente')
# revisión
c=ir('GET','/api/equipo/cola',ck=E)[1]; q=next(r for r in c['reportes'] if r['id']==x['id']); ve('parecidos',q['parecidos']==1,q); ve('sin datos de personas','persona' not in q and 'red' not in q); fo=q['fotos'][0]
ve('foto cerrada al público',ir('GET','/foto/'+fo)[0]==404); s,b,_,h=ir('GET','/foto/'+fo,ck=E); ve('equipo ve foto',s==200 and h['content-type']=='image/jpeg' and h['x-content-type-options']=='nosniff'); ve('foto limpia',b'Exif' not in b and b'script' not in b)
ve('decidir cerrado',ir('POST','/api/equipo/decidir',{'clase':'reporte','id':x['id'],'accion':'aprobar'})[0]==401)
ve('aprobar',ir('POST','/api/equipo/decidir',{'clase':'reporte','id':x['id'],'accion':'aprobar'},ck=E)[0]==200); z=est(x['id'],E); ve('publicada',z['estado']=='confirmado' and z['fotos']==[fo] and ir('GET','/foto/'+fo)[0]==200)
q=next(r for r in ir('GET','/api/equipo/cola',ck=E)[1]['reportes'] if r['id']==r4['id']); ir('POST','/api/equipo/decidir',{'clase':'reporte','id':r4['id'],'accion':'rechazar'},ck=E); ve('rechazada se borra',est(r4['id'],E) is None and ir('GET','/foto/'+q['fotos'][0],ck=E)[0]==404)
# basura
for n,d in dict(tipo={**P,'tipo':'constructor'},lejos={**P,'lat':-34.6},cm={**P,'cm':9e9},texto={**P,'comentario':'x'*500},lista=[1],nulo=None,latt={**P,'lat':"1' OR 1=1"},ruta={**P,'lat':-25.088057,'lon':-57.5303595}).items(): s=rep(d,ip=I(9))[0]; ve('rechaza '+n,s==400,s)
ve('no imagen',rep(P,ip=I(10),fotos=[b'<svg onload=alert(1)>'+b' '*500])[0]==400); ve('foto enorme',rep(P,ip=I(11),fotos=[F+b'0'*1600000])[0]==413); ve('cuerpo enorme',rep(P,ip=I(12),fotos=[b'0'*6000000])[0]==413); ve('cuatro fotos',rep(P,ip=I(13),fotos=[F[:3000]]*4)[0]==400); ve('id raro',ir('GET','/foto/../../x')[0]==404)
ip=I(14); ve('límite por conexión',[rep({**P,'lon':-57.6},ip=ip)[0] for _ in range(14)][-1]==429)
# avisos
A=dict(tipo='servicio',categoria='Transporte y fletes',titulo='Flete en camión',detalle='Mudanzas en Villa Hayes',zona='Centro',nombre='Prueba',telefono='0981 000 000')
ip=I(15); s,v,cv,_=ir('POST','/api/avisos',A,ip=ip); ve('aviso',s==201,(s,v)); av=lambda:[y['id'] for y in ir('GET','/api/estado?x='+uuid.uuid4().hex,ck=E)[1]['avisos']]; ve('espera revisión',v['id'] not in av()); D=lambda k:ir('POST','/api/equipo/decidir',{'clase':'aviso','id':v['id'],'accion':k},ck=E); D('aprobar'); ve('se publica',v['id'] in av())
for n,d in dict(enlace={**A,'detalle':'entrá a malo.com ya'},tel={**A,'telefono':'javascript:1'},plata={**A,'tipo':'lugar','categoria':'Albergue','detalle':'ayuda por giros tigo money'},cuenta={**A,'tipo':'lugar','categoria':'Albergue','detalle':'cuenta 1234567890'},tipo={**A,'tipo':'dono'},cat={**A,'tipo':'lugar'},fuera={**A,'tipo':'lugar','categoria':'Albergue','lat':-34.6,'lon':-58.4}).items(): ve('aviso '+n,ir('POST','/api/avisos',d,ip=I(16))[0]==400)
ve('borrar ajeno',ir('POST','/api/avisos/borrar',{'id':v['id']},ip=I(17))[0]==403); [ir('POST','/api/avisos/denunciar',{'id':v['id']},ip=I(20+i)) for i in range(3)]; ve('tres denuncias lo ocultan',v['id'] not in av()); D('aprobar'); ve('vuelve',v['id'] in av()); ve('borrar propio',ir('POST','/api/avisos/borrar',{'id':v['id']},ip=ip,ck=cv)[0]==200 and v['id'] not in av())
G=dict(tipo='lugar',categoria='Albergue',titulo='Escuela de prueba',detalle='Reciben agua y frazadas de 8 a 18',zona='Centro',nombre='Comisión',telefono='',lat=-25.09,lon=-57.53); s,l,_,_=ir('POST','/api/avisos',G,ip=I(40)); ve('lugar sin teléfono',s==201,(s,l)); ve('lugar espera',l['id'] not in av())
s,_,E2,_=ir('POST','/api/equipo/entrar',{'clave':'otra-clave-de-prueba'},ip=I(41)); ve('segunda clave',s==200); ir('POST','/api/equipo/decidir',{'clase':'aviso','id':l['id'],'accion':'aprobar'},ck=E2)
pu=ir('GET','/api/equipo/publicado',ck=E)[1]; y=next(z for z in pu['avisos'] if z['id']==l['id']); ve('queda quién aprobó',y['por']=='cristian',y); ve('publicado cerrado',ir('GET','/api/equipo/publicado')[0]==401); ve('nombre cambiado en la cookie',ir('GET','/api/equipo/cola',ck=E2.replace('cristian','bianca'))[0]==401)
e=ir('GET','/api/estado?x='+uuid.uuid4().hex,ck=E)[1]; ve('contador',e['equipo']['nombre']=='bianca'); ve('visitante sin datos del equipo','equipo' not in ir('GET','/api/estado?y='+uuid.uuid4().hex)[1]); ve('quitar',ir('POST','/api/equipo/decidir',{'clase':'aviso','id':l['id'],'accion':'rechazar'},ck=E)[0]==200 and l['id'] not in av())
C=dict(institucion='Municipalidad de Villa Hayes',titulo='Calle cortada',detalle='Usar otra calle por hoy',enlace='',hasta=__import__('datetime').datetime.now(__import__('datetime').timezone(__import__('datetime').timedelta(hours=-3))).strftime('%Y-%m-%d'))
ve('comunicado cerrado',ir('POST','/api/equipo/comunicado',C)[0]==401); s,k,_,_=ir('POST','/api/equipo/comunicado',C,ck=E); ve('comunicado',s==201 and k['id'] in av(),(s,k)); ve('comunicado sin js',ir('POST','/api/equipo/comunicado',{**C,'enlace':'javascript:alert(1)'},ck=E)[0]==400); ve('comunicado vencido',ir('POST','/api/equipo/comunicado',{**C,'hasta':'2026-01-01'},ck=E)[0]==400)
ve('comunicado no se denuncia',ir('POST','/api/avisos/denunciar',{'id':k['id']},ip=I(50))[0]==404); ve('público no crea comunicado',ir('POST','/api/avisos',{**A,'tipo':'comunicado'},ip=I(51))[0]==400); ir('POST','/api/equipo/decidir',{'clase':'aviso','id':k['id'],'accion':'rechazar'},ck=E); ve('comunicado quitado',k['id'] not in av())
ve('copias cerradas',ir('GET','/api/equipo/copias')[0]==401); ve('copias',len(ir('GET','/api/equipo/copias',ck=E)[1]['copias'])>=3)
ve('hora mala',ir('POST','/api/equipo/nivel',{'fecha':'2026-12-21','nivel':8.6,'hora':'25:00'},ck=E)[0]==400)
ve('tarde',ir('POST','/api/equipo/nivel',{'fecha':'2026-12-20','nivel':8.36,'hora':'16:00'},ck=E)[0]==200); ve('mañana después de la tarde',ir('POST','/api/equipo/nivel',{'fecha':'2026-12-20','nivel':8.26,'hora':'07:00'},ck=E)[0]==200)
_e=ir('GET','/api/estado?h=1',ck=E)[1]; ve('manda la última del día',_e['niveles']['2026-12-20']==8.36); ve('quedan las dos',len([l for l in _e['lecturas'] if l['fecha']=='2026-12-20'])==2)
ve('nivel malo',ir('POST','/api/equipo/nivel',{'fecha':'2026-12-22','nivel':86.8},ck=E)[0]==400); ve('nivel',ir('POST','/api/equipo/nivel',{'fecha':'2026-12-21','nivel':8.5},ck=E)[0]==200)
print(ok,'bien,',mal,'mal'); sys.exit(mal>0)
