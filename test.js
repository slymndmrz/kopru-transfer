const BASE='http://localhost:3111',AD={'x-admin':'test'};
const assert=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1)}else console.log('ok',m)};
function client(){const c={ck:'',ev:[]};
 c.api=async(m,p,b,raw)=>{const r=await fetch(BASE+'/api'+p,{method:m,headers:Object.assign({cookie:c.ck},raw?{'content-type':raw}:b?{'content-type':'application/json'}:{}),body:raw?b:b?JSON.stringify(b):undefined});const s=r.headers.get('set-cookie');if(s)c.ck=s.split(';')[0];return Object.assign(await r.json(),{_s:r.status})};
 c.sse=async()=>{const r=await fetch(BASE+'/api/events',{headers:{cookie:c.ck}});const rd=r.body.getReader(),dec=new TextDecoder();let buf='';(async()=>{for(;;){const{value,done}=await rd.read();if(done)break;buf+=dec.decode(value);let i;while((i=buf.indexOf('\n\n'))>-1){const blk=buf.slice(0,i);buf=buf.slice(i+2);const m=blk.match(/event: (\w+)\ndata: (.*)/);if(m)c.ev.push({e:m[1],d:JSON.parse(m[2])})}}})();};
 c.waitTr=async(st,ms=3000)=>{const t=Date.now();while(Date.now()-t<ms){const i=c.ev.findIndex(x=>x.e==='tr'&&x.d&&x.d.status===st);if(i>-1)return c.ev.splice(i,1)[0].d;await new Promise(r=>setTimeout(r,30))}return null};
 c.wait=async(e,ms=3000)=>{const t=Date.now();while(Date.now()-t<ms){const i=c.ev.findIndex(x=>x.e===e);if(i>-1)return c.ev.splice(i,1)[0].d;await new Promise(r=>setTimeout(r,30))}return null};
 return c}
const adm=async(m,p,b)=>(await fetch(BASE+'/api/admin/'+p,{method:m,headers:Object.assign({},AD,b?{'content-type':'application/json'}:{}),body:b?JSON.stringify(b):undefined})).json();
(async()=>{
 const A=client(),B=client(),C=client(),K=client();
 const reg=async(c,body)=>{let r=await c.api('POST','/register',body);if(!r.otp)return r;const ph=body.phone.replace(/\D/g,'').replace(/^0/,'');const lc=await (await fetch(BASE+'/api/admin/lastotp/'+ph,{headers:AD})).json();return c.api('POST','/otp',{phone:body.phone,code:lc.code})};
 const logn=async(c,phone)=>{let r=await c.api('POST','/login',{phone});if(!r.otp)return r;const ph=phone.replace(/\D/g,'').replace(/^0/,'');const lc=await (await fetch(BASE+'/api/admin/lastotp/'+ph,{headers:AD})).json();return c.api('POST','/otp',{phone,code:lc.code})};
 let r=await client().api('POST','/register',{name:'Ayşe Yılmaz',phone:'05320000000',plaka:'34 T 9999'});assert(r._s===400,'register needs ack');
 r=await reg(A,{name:'Ali Veli',phone:'0532 111 22 33',plaka:'34 t 1111',durak:'Etiler',ack:true,terms:true});assert(r.me&&r.me.status==='pending','register A');
 await reg(B,{name:'Mehmet Kaya',phone:'05322223344',plaka:'34 KDK 218',durak:'Kozyatağı',ack:true,terms:true});
 await reg(C,{name:'Can Demir',phone:'05323334455',plaka:'34 T 3333',ack:true,terms:true});
 r=await A.api('POST','/transfer',{semt:'Kadıköy',inf:true});assert(r._s===403,'pending cannot transfer');
 r=await A.api('POST','/lic',Buffer.from([0xff,0xd8,0xff,1,2,3]),'image/jpeg');assert(r.me.lic,'lic upload');r=await A.api('POST','/card',Buffer.from([0xff,0xd8,0xff,4,5,6]),'image/jpeg');assert(r.me.card&&r.me.lic,'card upload');
 r=await A.api('POST','/lic',Buffer.from('hello'),'image/jpeg');assert(r._s===400,'bad lic rejected');
 let st=await adm('GET','state');assert(st.users.length===3,'admin sees 3');
 for(const u of st.users)await adm('POST','status',{id:u.id,status:'approved'});
 const k=await adm('POST','katip',{name:'Katip Murat',phone:'05324445566',durak:'Zorlu AVM'});assert(k.code,'katip code '+k.code);
 r=await K.api('POST','/login',{phone:'05324445566',code:'xxx'});assert(r._s===401,'bad katip code');
 r=await K.api('POST','/login',{phone:'05324445566',code:k.code.toLowerCase()});assert(r.me&&r.me.role==='K','katip login');
 r=await K.api('POST','/loc',{lat:1,lng:1});assert(r._s===403&&r.needConsent,'katip blocked until consent');r=await K.api('POST','/consent',{ack:true});assert(r._s===400,'consent needs terms');r=await K.api('POST','/consent',{ack:true,terms:true,marketing:false});assert(r.me.needConsent===false,'katip consent ok');
 for(const c of[A,B,C,K])await c.sse();
 await A.api('POST','/loc',{lat:41.080,lng:29.030});await B.api('POST','/loc',{lat:41.085,lng:29.035});await C.api('POST','/loc',{lat:41.50,lng:29.5});await K.api('POST','/loc',{lat:41.082,lng:29.032});
 r=await A.api('POST','/transfer',{semt:'Kadıköy',dir:'an'});assert(r._s===400,'needs inf');
 r=await A.api('POST','/transfer',{semt:'Kadıköy',dir:'an',inf:true});assert(r.tr&&r.tr.status==='searching'&&r.tr.nCalls===1,'A search, 1 call (C too far)');
 const call=await B.wait('call');assert(call&&call.semt==='Kadıköy','B got call');assert(!(await C.wait('call',300)),'C no call');
 r=await B.api('POST','/transfer/'+call.id+'/accept',{});assert(r.tr&&r.tr.status==='matched'&&r.tr.role==='B','B accepted');
 const trA=await A.waitTr('matched');assert(trA&&trA.status==='matched'&&trA.other.plaka==='34 KDK 218'&&trA.other.phone==='5322223344','A sees B plate+phone');
 r=await C.api('POST','/transfer/'+call.id+'/accept',{});assert(r.error,'late accept refused');
 r=await A.api('POST','/transfer/'+call.id+'/handed',{});assert(r.tr.status==='pickup','handed');
 r=await B.api('POST','/transfer/'+call.id+'/begin',{adres:'x'});assert(r._s===400,'short addr refused');
 r=await B.api('POST','/transfer/'+call.id+'/begin',{adres:'Moda Cad. No 5, Kadıköy'});assert(r.tr.status==='ride'&&r.me.avail===false,'ride, B busy');
 r=await B.api('POST','/transfer/'+call.id+'/end',{km:12});assert(r.tr.status==='fare'&&r.tr.lo>0,'fare range '+r.tr.lo+'-'+r.tr.hi);
 r=await B.api('POST','/transfer/'+call.id+'/fare',{tutar:'340'});assert(r.warn,'warn on low (<90%)');
 r=await B.api('POST','/transfer/'+call.id+'/fare',{tutar:'340',confirm:true});assert(r.tr.status==='done'&&!r.tr.flag,'done');
 r=await A.api('POST','/transfer/'+call.id+'/rate',{n:5});assert(r.tr.rated,'A rates B');
 r=await B.api('POST','/transfer/'+call.id+'/rate',{n:4});assert(r.tr.rated,'B rates A');
 r=await B.api('POST','/transfer/'+call.id+'/close',{});assert(r.tr===null&&r.me.avail===true&&r.me.rating===5&&r.me.hist.length===1,'B closed, avail restored, rating 5');
 r=await A.api('POST','/transfer/'+call.id+'/close',{});assert(r.tr===null&&r.me.rating===4,'A closed');
 // nomatch + widen + giveup
 r=await A.api('POST','/transfer',{semt:'Üsküdar',dir:'an',inf:true});const c2=await B.wait('call');
 await B.api('POST','/transfer/'+c2.id+'/accept',{});r=await B.api('POST','/transfer/'+c2.id+'/giveup',{});assert(r.tr===null,'B giveup');
 r=await A.api('GET','/me');assert(r.tr.status==='nomatch','A nomatch after giveup (B excluded)');
 r=await A.api('POST','/transfer/'+c2.id+'/cancel',{});r=await A.api('POST','/transfer/'+c2.id+'/close',{});
 // katip
 r=await K.api('POST','/transfer',{semt:'Kadıköy',dir:'an'});assert(r.tr&&r.tr.katip&&r.tr.fee===100,'katip transfer fee 100');
 const c3=await B.wait('call');await B.api('POST','/transfer/'+c3.id+'/accept',{});r=await K.api('POST','/transfer/'+c3.id+'/handed',{});assert(r.tr.status==='pickup','katip handed');
 await B.api('POST','/transfer/'+c3.id+'/begin',{adres:'Bebek Mah. 1, Beşiktaş'});await B.api('POST','/transfer/'+c3.id+'/end',{km:8});r=await B.api('POST','/transfer/'+c3.id+'/fare',{tutar:'100'});assert(r.tr.flag,'flagged <70%');
 st=await adm('GET','state');assert(st.reports.some(x=>x.reason==='Tutar şüpheli'),'report created');
 r=await fetch(BASE+'/api/admin/state');assert(r.status===401,'admin needs key');
 r=await fetch(BASE+'/../etc/passwd');r=await fetch(BASE+'/%2e%2e/server.js');assert(r.status===404||(await r.text()).indexOf('createServer')<0,'no traversal');

 await B.api('POST','/transfer/'+c3.id+'/close',{});await K.api('POST','/transfer/'+c3.id+'/close',{});
 // sesli konuşma
 await A.api('POST','/loc',{lat:41.080,lng:29.030});
 r=await A.api('POST','/transfer',{semt:'Kadıköy',dir:'an',inf:true,lat:41.080,lng:29.030});const c4=await B.wait('call');await B.api('POST','/transfer/'+c4.id+'/accept',{});
 const vr=await fetch(BASE+'/api/transfer/'+c4.id+'/voice',{method:'POST',headers:{cookie:B.ck,'content-type':'audio/webm;codecs=opus'},body:Buffer.alloc(3000,7)});assert(vr.status===200,'voice upload ok');
 const vo=await A.wait('voice');assert(vo&&vo.mime==='audio/webm'&&Buffer.from(vo.b64,'base64').length===3000,'A received voice');
 const vr2=await fetch(BASE+'/api/transfer/'+c4.id+'/voice',{method:'POST',headers:{cookie:C.ck,'content-type':'audio/webm'},body:Buffer.alloc(3000,7)});assert(vr2.status===409,'outsider cannot send voice');
 await A.api('POST','/transfer/'+c4.id+'/handed',{});
 const vr3=await fetch(BASE+'/api/transfer/'+c4.id+'/voice',{method:'POST',headers:{cookie:B.ck,'content-type':'audio/webm'},body:Buffer.alloc(3000,7)});assert(vr3.status===409,'voice closed after pickup');
 // destek
 r=await C.api('POST','/support',{text:'PIN yok, giriş yapamıyorum'});assert(r.msgs.length===1,'support sent');
 st=await adm('GET','state');assert(st.threads.length===1&&st.threads[0].unread===1,'admin sees thread');
 await adm('POST','support',{id:st.users.find(u=>u.name==='Can Demir').id,text:'Hemen bakıyorum'});
 const se=await C.wait('support');assert(se&&se.t==='Hemen bakıyorum','C got admin reply live');
 r=await C.api('GET','/support');assert(r.msgs.length===2,'thread has 2');
 // yalnızca telefonla giriş, eski cihaz düşer
 const C2=client();r=await C2.api('POST','/login',{phone:'05323334455'});assert(r.otp&&!r.me,'login needs otp');r=await C2.api('POST','/otp',{phone:'05323334455',code:'000000'});assert(r._s===401&&!r.me,'wrong otp refused');r=await logn(C2,'05323334455');assert(r.me&&r.me.name==='Can Demir','otp login');
 r=await C.api('GET','/me');assert(r._s===401,'old device logged out');
 r=await C2.api('POST','/login',{phone:'05329999999'});assert(r._s===401,'unknown phone refused');
 r=await fetch(BASE+'/api/config');assert((await r.json()).wa!==undefined,'config');

 // yasal metinler
 r=await fetch(BASE+'/api/legal/aydinlatma');let lj=await r.json();assert(lj.html.includes('Veri sorumlusu')&&lj.v,'legal api');
 r=await fetch(BASE+'/gizlilik');assert(r.status===200&&(await r.text()).includes('Gizlilik Politikası'),'privacy page');
 r=await fetch(BASE+'/hesap-silme');assert(r.status===200,'deletion page');
 r=await C2.api('POST','/marketing',{on:true});assert(r._s===403||r.me,'marketing endpoint');
 // hesap silme
 r=await C2.api('POST','/account/delete',{});assert(r._s===400,'delete needs confirm');
 r=await C2.api('POST','/account/delete',{confirm:true});assert(r.ok,'account deleted');
 r=await C2.api('POST','/login',{phone:'05323334455'});assert(r._s===401,'deleted user cannot login');
 st=await adm('GET','state');assert(!st.users.some(u=>u.name==='Can Demir')&&!st.threads.length,'user and support removed');

 // tarife güncelleme ve acil durum
 r=await adm('POST','settings',{tAcilis:60,tKm:50,tDk:5,tGece:50,tTol:10});st=await adm('GET','state');assert(st.settings.tKm===50&&st.settings.tAcilis===60&&st.tlog.length===1&&st.settings.tTarih>0,'tariff saved and logged');
 r=await adm('POST','settings',{tKm:99999});st=await adm('GET','state');assert(st.settings.tKm===50,'tariff limit enforced');
 r=await A.api('POST','/sos',{lat:41.08,lng:29.03});assert(r.ok,'sos sent');
 st=await adm('GET','state');assert(st.sos.length===1&&st.sos[0].open&&st.sos[0].name==='Ali Veli'&&st.sos[0].lat===41.08,'sos in admin');
 r=await adm('POST','sos',{id:st.sos[0].id});st=await adm('GET','state');assert(!st.sos[0].open,'sos closed');

 r=await fetch(BASE+'/api/admin/export',{headers:AD});let ex=await r.json();assert(r.status===200&&ex.users&&!ex.sessions,'export');
 st=await adm('GET','state');let tu=st.users.find(x=>x.name==='Ali Veli');r=await adm('POST','phone',{id:tu.id,phone:'0532 999 88 77'});assert(r.error&&/Aktif/.test(r.error)||r.ok,'phone change guarded');
 let other=st.users.find(x=>x.role==='T'&&x.id!==tu.id);r=await adm('POST','phone',{id:other.id,phone:tu.phone});assert(r.error,'duplicate phone refused');
 console.log('ALL PASS');process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
