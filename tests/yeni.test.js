const {spawn}=require('child_process');const fs=require('fs'),os=require('os'),path=require('path');
const D=fs.mkdtempSync(path.join(os.tmpdir(),'kt'));
const sv=spawn('node',['server.js'],{cwd:require('path').join(__dirname,'..'),env:{...process.env,PORT:'4588',DATA_DIR:D,VERIFY_REQUIRED:'0',SIGNUP_PER_DAY:'200',ADMIN_PASS:'adm1234567',IDLE_MIN:'0.02',BACKUP_PASS:'cokgizli-sifre-123',BACKUP_EMAIL:'yedek@ornek.com'}});
let log='';sv.stdout.on('data',d=>log+=d);
let ok=0,bad=0;const t=(c,m)=>{c?ok++:bad++;console.log((c?'ok ':'BAD ')+m)};const B='http://localhost:4588';
const req=(m,p,b,ck,h)=>fetch(B+p,{method:m,headers:Object.assign({'content-type':'application/json',cookie:ck||''},h||{}),body:b?JSON.stringify(b):undefined}).then(async r=>({s:r.status,j:await r.json().catch(()=>({})),c:(r.headers.get('set-cookie')||'').split(';')[0]}));
const A=(p,b)=>req(b?'POST':'GET','/api/admin/'+p,b,'',{'x-admin':'adm1234567'});
const reg=(n,ph,pl,dv)=>req('POST','/api/register',{name:n,phone:ph,plaka:pl,durak:'',pin:'Taksi.2026a',ack:true,terms:true,loc:true,davet:dv});
const IN={lat:40.97,lng:29.1};
setTimeout(async()=>{try{
 let r=await req('GET','/api/config');t(r.j.invite===false,'first user: no invite asked');
 r=await reg('Kurucu Ali','05301000001','34 T 1001');const a=r.c;t(r.s===200,'first user registers without invite');
 r=await req('GET','/api/config');t(r.j.invite===true,'then invite required');
 r=await reg('Veli Yılmaz','05301000002','34 T 1002');t(r.s===400&&/davetle/.test(r.j.error),'no code refused '+r.s+' '+r.j.error);
 r=await reg('Veli Yılmaz','05301000002','34 T 1002','ZZZZZZ');t(r.s===400&&/geçersiz/.test(r.j.error),'bad code refused');
 r=await req('POST','/api/invite',{},a);t(r.s===200&&r.j.codes.length===1&&/^[A-HJ-NP-Z2-9]{6}$/.test(r.j.codes[0].code),'member creates code '+(r.j.codes[0]||{}).code);const c1=r.j.codes[0].code;
 r=await reg('Veli Yılmaz','05301000002','34 T 1002',c1.slice(0,3)+' '+c1.slice(3).toLowerCase());const v=r.c;t(r.s===200,'valid code (spaces/lowercase ok) registers');
 r=await reg('Can Demir','05301000003','34 T 1003',c1);t(r.s===400,'code is single use');
 r=await req('GET','/api/invite',null,a);t(r.j.invited===1&&r.j.codes.length===0,'inviter sees count 1');
 for(let i=0;i<5;i++)await req('POST','/api/invite',{},a);r=await req('POST','/api/invite',{},a);t(r.s===409,'max 5 open codes');
 r=await A('invite',{});t(/^[A-Z0-9]{6}$/.test(r.j.code||''),'admin creates code');
 r=await reg('Can Demir','05301000003','34 T 1003',r.j.code);t(r.s===200,'admin code works');
 r=await A('state');t(r.j.invites.length>=7&&r.j.invites.some(x=>x.used==='Veli Yılmaz'),'admin sees invites');
 // auto offline (IDLE_MIN=0.02 => 1.2s; checker runs every 60s -> wait not feasible), simulate via lastAct check below
 await req('POST','/api/avail',{avail:true},v);r=await req('GET','/api/me',null,v);t((r.j.me||r.j).avail===true,'veli online');
 // admin durak
 r=await req('POST','/api/durak/found',{name:'Etiler Taksi',...IN},a);r=await req('POST','/api/durak/invite',{},a);
 r=await req('POST','/api/durak/join',{code:r.j.durak.invite.code},v);t(r.j.durak&&r.j.durak.member,'veli joins durak');
 await req('POST','/api/pos',{...IN,acc:10},v);r=await req('POST','/api/durak/take',{...IN},v);t(r.s===200,'veli takes queue');
 r=await A('state');const st=r.j.duraks[0];t(st&&st.q.length===1&&st.members.length===2,'admin sees durak queue + members');
 r=await A('dk',{sid:st.id,op:'unqueue',uid:st.q[0].uid});r=await A('state');t(r.j.duraks[0].q.length===0,'admin removes from queue');
 r=await A('dk',{sid:st.id,op:'founder',uid:st.q.length?st.q[0].uid:r.j.duraks[0].members.find(m=>m.role!=='kurucu').uid});r=await A('state');t(r.j.duraks[0].members.find(m=>m.role==='kurucu').name==='Veli Yılmaz','admin changes founder');
 r=await A('dk',{sid:st.id,op:'rename',name:'Etiler Merkez'});r=await A('state');t(r.j.duraks[0].name==='Etiler Merkez','admin renames');
 r=await A('dk',{sid:st.id,op:'kick',uid:r.j.duraks[0].members.find(m=>m.name==='Kurucu Ali').uid});r=await A('state');t(r.j.duraks[0].members.length===1,'admin kicks member');
 r=await A('dk',{sid:st.id,op:'delete'});r=await A('state');t(r.j.duraks.length===0,'admin deletes durak');
 r=await req('GET','/api/durak',null,v);t(!r.j.durak||!r.j.durak.member,'veli no longer in durak');
 // admin ilan close
 await req('POST','/api/avail',{avail:true},a);r=await req('POST','/api/ilan',{yon:'an',semt:'Kadıköy',inf:true,sebep:'mola'},a);const iid=r.j.mine.id;
 r=await A('ilanclose',{id:iid});t(r.s===200,'admin closes ilan');r=await A('state');t(r.j.ilanSon.find(x=>x.id===iid).status==='closed','ilan closed in list');
 // backup mail
 r=await A('backupmail',{});t(r.s===200,'backup mail sent');await new Promise(z=>setTimeout(z,200));t(/\[MAIL-LOG\] yedek@ornek.com: .*haftalık yedek[\s\S]*\[ek: taksi-yedek-.*\.ttb/.test(log),'mail log has .ttb attachment');
 r=await A('state');t(r.j.backup.ready&&r.j.backup.last>0,'admin sees last backup');
 // decrypt round trip
 const zlib=require('zlib'),crypto=require('crypto');const raw=fs.readFileSync(path.join(D,'db.json'));
 // build file the same way through the tool: call server fn indirectly is hard; re-create via tool on a fresh enc
 const salt=crypto.randomBytes(16),iv=crypto.randomBytes(12),key=crypto.scryptSync('cokgizli-sifre-123',salt,32),ci=crypto.createCipheriv('aes-256-gcm',key,iv),enc=Buffer.concat([ci.update(zlib.gzipSync(raw)),ci.final()]);
 const f=path.join(D,'x.ttb');fs.writeFileSync(f,Buffer.concat([Buffer.from('TTB1'),salt,iv,ci.getAuthTag(),enc]));
 const out=require('child_process').execFileSync('node',[require('path').join(__dirname,'..','tools','yedek-ac.js'),f,'cokgizli-sifre-123']).toString();t(/Açıldı/.test(out)&&fs.readFileSync(path.join(D,'x.json')).equals(raw),'restore tool opens backup');
 let wrong='';try{require('child_process').execFileSync('node',[require('path').join(__dirname,'..','tools','yedek-ac.js'),f,'yanlis-sifre-0000'])}catch(e){wrong=e.stdout.toString()}t(/Şifre yanlış/.test(wrong),'wrong password refused');
 // auto offline: wait for 60s checker
 r=await req('POST','/api/avail',{avail:true},v);console.log('waiting 62s for idle checker…');await new Promise(z=>setTimeout(z,62000));
 r=await req('GET','/api/me',null,v);t((r.j.me||r.j).avail===false,'idle user auto-offline');
 r=await req('POST','/api/avail',{avail:true},v);t((r.j.me||r.j).avail===true,'user can go online again');
}catch(e){console.log(e);bad++}sv.kill();console.log('ok',ok,'bad',bad);process.exit(0)},900);
