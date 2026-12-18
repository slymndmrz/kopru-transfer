const {spawn}=require('child_process');const fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto');
const D=fs.mkdtempSync(path.join(os.tmpdir(),'t'));
const sv=spawn('node',['server.js'],{cwd:require('path').join(__dirname,'..'),env:{...process.env,PORT:'4583',DATA_DIR:D,INVITE_ONLY:'0',VERIFY_REQUIRED:'0',SIGNUP_PER_DAY:'200',ADMIN_PASS:'adm1234567'}});
let ok=0,bad=0;const t=(c,m)=>{c?ok++:bad++;console.log((c?'ok ':'BAD ')+m)};
const B='http://localhost:4583';
setTimeout(async()=>{try{
 let r=await fetch(B+'/api/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'Trafik Test',phone:'05309990021',plaka:'34 T 4321',durak:'Etiler',pin:'Taksi.2026a',ack:true,terms:true,loc:true})});
 const ck=(r.headers.get('set-cookie')||'').split(';')[0];
 await fetch(B+'/api/room/genel/join',{method:'POST',headers:{cookie:ck}});
 await fetch(B+'/api/room/genel',{method:'POST',headers:{cookie:ck,'content-type':'application/json'},body:JSON.stringify({text:'GIZLI-ICERIK-123'})});
 await new Promise(r=>setTimeout(r,3500));
 const d=new Date().toISOString().slice(0,10);const f=path.join(D,'trafik',d+'.log');
 t(fs.existsSync(f),'daily log file exists');
 const L=fs.readFileSync(f,'utf8').trim().split('\n').map(JSON.parse);
 t(L.length>=3,'requests logged: '+L.length);
 const post=L.find(x=>x.p==='/api/room/genel'&&x.m==='POST');t(post&&post.ip&&post.u&&post.s===200&&post.t,'room post has ip,user,status,time');
 t(!fs.readFileSync(f,'utf8').includes('GIZLI-ICERIK'),'message content not logged');
 t(!fs.readFileSync(f,'utf8').includes('Taksi.2026a'),'password not logged');
 let prev='',chain=true;for(const x of L){const h=x.h;delete x.h;const e=crypto.createHash('sha256').update(prev+JSON.stringify(x)).digest('hex').slice(0,32);if(e!==h)chain=false;prev=h}
 t(chain,'hash chain valid');
 let a=await (await fetch(B+'/api/admin/trafik',{headers:{'x-admin':'adm1234567'}})).json();t(a.days&&a.days[0]===d,'admin lists days');
 let dl=await fetch(B+'/api/admin/trafik?d='+d,{headers:{'x-admin':'adm1234567'}});t(dl.status===200&&(await dl.text()).includes('/api/room/genel'),'admin downloads log');
 dl=await fetch(B+'/api/admin/trafik?d='+d);t(dl.status===401||dl.status===403,'non-admin blocked ('+dl.status+')');
 const k=await (await fetch(B+'/api/legal/kunye')).json();t(k.html&&k.html.includes('5651'),'künye page');
 const ku=await (await fetch(B+'/api/legal/kullanim')).json();t(ku.html.includes('Sürüş sırasında kullanmayın'),'driving rule in terms');
}catch(e){console.log(e);bad++}sv.kill();console.log('ok',ok,'bad',bad);process.exit(0)},900);
