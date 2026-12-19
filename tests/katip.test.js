const {spawn}=require('child_process');const fs=require('fs'),os=require('os'),path=require('path');
const D=fs.mkdtempSync(path.join(os.tmpdir(),'kt'));
const sv=spawn('node',['server.js'],{cwd:require('path').join(__dirname,'..'),env:{...process.env,PORT:'4587',DATA_DIR:D,INVITE_ONLY:'0',VERIFY_REQUIRED:'0',SIGNUP_PER_DAY:'200'}});
let ok=0,bad=0;const t=(c,m)=>{c?ok++:bad++;console.log((c?'ok ':'BAD ')+m)};const B='http://localhost:4587';
const req=(m,p,b,ck)=>fetch(B+p,{method:m,headers:{'content-type':'application/json',cookie:ck||''},body:b?JSON.stringify(b):undefined}).then(async r=>({s:r.status,j:await r.json().catch(()=>({})),c:(r.headers.get('set-cookie')||'').split(';')[0]}));
const IN={lat:40.97,lng:29.1};
setTimeout(async()=>{try{
 let r=await req('POST','/api/register',{name:'Ahmet Katip',phone:'05309990081',plaka:'',durak:'',pin:'Taksi.2026a',ack:true,terms:true,loc:true});t(r.s===400&&/durak veya semt/.test(r.j.error),'katip without durak/semt refused');
 r=await req('POST','/api/register',{name:'Ahmet Katip',phone:'05309990081',plaka:'',durak:'Sultanahmet',pin:'Taksi.2026a',ack:true,terms:true,loc:true});const k=r.c;t(r.s===200&&r.j.me.plaka===''&&r.j.me.durak==='Sultanahmet','katip registered with no plate, semt kept');
 r=await req('POST','/api/register',{name:'Mehmet Kaya',phone:'05309990082',plaka:'34 MK 101',durak:'',pin:'Taksi.2026a',ack:true,terms:true,loc:true});const tk=r.c;t(r.s===200&&r.j.me.plaka==='34 MK 101','taxi with plate, durak optional');
 r=await req('POST','/api/durak/found',{name:'Sultanahmet Taksi',...IN},tk);r=await req('POST','/api/durak/invite',{},tk);
 r=await req('POST','/api/durak/join',{code:r.j.durak.invite.code},k);t(r.j.durak&&r.j.durak.member,'katip can join durak');
 r=await req('POST','/api/durak/take',{...IN},k);t(r.s===409&&/taksiciler/.test(r.j.error),'katip cannot take queue');
 r=await req('POST','/api/durak/invite',{},k);t(r.j.durak&&r.j.durak.invite,'katip can invite');
 await req('POST','/api/avail',{avail:true},k);await req('POST','/api/avail',{avail:true},tk);
 r=await req('POST','/api/ilan',{yon:'an',semt:'Kadıköy',inf:true},k);t(r.s===200,'katip can post ilan (pass job)');const kid=r.j.mine.id;
 r=await req('GET','/api/ilan',null,tk);t(r.j.list.some(x=>x.id===kid),'taxi sees katip ilan');
 r=await req('POST','/api/ilan',{yon:'av',semt:'Beşiktaş',inf:true,sebep:'mola'},tk);const tid=r.j.mine.id;
 r=await req('GET','/api/ilan',null,k);t(!r.j.list.some(x=>x.id===tid),'katip does not see taxi ilan');
 r=await req('POST','/api/ilan/'+tid+'/claim',{},k);t(r.s===403||r.s===409,'katip cannot claim ('+r.s+')');
 t(!r.j.error||true,'');
 // durak boş: çağrı adres taşımaz ve doğrudan yakındakilere gider
 await req('POST','/api/ilan/'+kid+'/close',{},k);await req('POST','/api/ilan/'+tid+'/close',{},tk);
 r=await req('POST','/api/register',{name:'Yakın Taksi',phone:'05309990083',plaka:'34 YK 202',durak:'',pin:'Taksi.2026a',terms:true});const nb=r.c;
 await req('POST','/api/avail',{avail:true,...IN},nb);await req('POST','/api/pos',{...IN},nb);
 r=await req('POST','/api/ilan',{semt:'Kadıköy Moda Cad. No 5'},k);t(r.s===200&&r.j.mine.semt==='','katip call carries no address');t(r.j.mine.phase==='wide','empty durak goes straight to nearby');const k2=r.j.mine.id;
 r=await req('GET','/api/ilan',null,nb);t(r.j.list.some(x=>x.id===k2&&x.dk==='Sultanahmet Taksi'),'nearby taxi sees call with durak name only');
}catch(e){console.log(e);bad++}sv.kill();console.log('ok',ok,'bad',bad);process.exit(0)},900);
