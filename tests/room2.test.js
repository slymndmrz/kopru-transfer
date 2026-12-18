const {spawn}=require('child_process');const fs=require('fs'),os=require('os'),path=require('path');
const D=fs.mkdtempSync(path.join(os.tmpdir(),'r'));
// eski veritabanı: 'havalimani' sabit odası var
fs.writeFileSync(path.join(D,'db.json'),JSON.stringify({users:{},sessions:{},transfers:{},reports:[],support:{},sos:[],tlog:[],ilan:[],rooms:{},roomMem:{},roomrep:[],roomList:[{id:'genel',name:'Genel sohbet',by:null,ts:0,def:true},{id:'havalimani',name:'Havalimanı',by:null,ts:0,def:true}]}));
const ENV={...process.env,PORT:'4582',DATA_DIR:D,INVITE_ONLY:'0',VERIFY_REQUIRED:'0',SIGNUP_PER_DAY:'200',ADMIN_PASS:'adm1234567'};
const sv=spawn('node',['server.js'],{cwd:require('path').join(__dirname,'..'),env:ENV});
const B='http://localhost:4582';let ok=0,bad=0;const t=(c,m)=>{c?ok++:bad++;console.log((c?'ok ':'BAD ')+m)};
async function rq(m,p,b,ck,h){const r=await fetch(B+p,{method:m,headers:{'content-type':'application/json',cookie:ck||'',...(h||{})},body:(b===undefined||b===null)?undefined:(Buffer.isBuffer(b)?b:JSON.stringify(b))});const ct=r.headers.get('content-type')||'';const j=ct.includes('json')?await r.json():{bin:Buffer.from(await r.arrayBuffer()),ct};return{s:r.status,j,c:(r.headers.get('set-cookie')||'').split(';')[0]};}
const reg=async(n,ph,pl)=>(await rq('POST','/api/register',{name:n,phone:ph,plaka:pl,durak:'Etiler',pin:'Taksi.2026a',ack:true,terms:true,loc:true})).c;
const AH={'x-admin':'adm1234567'};
setTimeout(async()=>{try{
 const a=await reg('Ali Bir','05309990011','34 T 1111'),b=await reg('Veli Iki','05309990012','34 T 2222'),c=await reg('Can Uc','05309990013','34 T 3333');
 let x=await rq('GET','/api/rooms',null,a);const ids=x.j.rooms.map(r=>r.id);
 t(!ids.includes('havalimani')&&ids.includes('ist')&&ids.includes('saw'),'airport rooms migrated: '+x.j.rooms.map(r=>r.name).join(','));
 // sınırsız oda
 let made=0;for(let i=0;i<4;i++){x=await rq('POST','/api/rooms',{name:'Oda '+i+'x'},a);if(x.s===200)made++;}
 t(made===4,'one user creates 4 rooms');
 // ses odada
 await rq('POST','/api/room/genel/join',null,a);await rq('POST','/api/room/genel/join',null,b);
 const audio=Buffer.alloc(3000,7);
 x=await rq('POST','/api/room/genel/voice',audio,a,{'content-type':'audio/webm'});t(x.s===200,'room voice posted');
 x=await rq('GET','/api/room/genel',null,b);const vm=x.j.msgs.find(m=>m.voice);t(!!vm,'voice message in room history');
 x=await rq('GET',vm.voice,null,b);t(x.s===200&&x.j.bin.length===3000&&x.j.ct==='audio/webm','member can play voice');
 x=await rq('GET',vm.voice,null,c);t(x.s===404,'non-member cannot play voice');
 x=await rq('GET',vm.voice,null,'');t(x.s===401||x.s===403||x.s===404,'anon cannot play ('+x.s+')');
 t(fs.readdirSync(path.join(D,'voice')).length===1,'voice file on disk');
 // admin kalıcı oda
 x=await rq('POST','/api/admin/roomadd',{name:'Taksim Meydan'},'',AH);t(x.s===200,'admin adds permanent room');
 x=await rq('GET','/api/admin/state',null,'',AH);const RA=x.j.roomsAll||[];const tm=RA.find(r=>r.name==='Taksim Meydan'),o0=RA.find(r=>r.name==='Oda 0x');
 t(tm&&tm.def&&!tm.base,'admin room is permanent');
 x=await rq('POST','/api/admin/roomkeep',{id:o0.id,keep:true},'',AH);t(x.s===200,'admin makes user room permanent');
 x=await rq('POST','/api/admin/roomdel',{id:'genel'},'',AH);x=await rq('GET','/api/rooms',null,a);t(x.j.rooms.some(r=>r.id==='genel'),'base room cannot be deleted');
 // 25 saat sonra: geçici odalar gider, kalıcılar kalır
 await new Promise(r=>setTimeout(r,700));sv.kill();await new Promise(r=>setTimeout(r,400));
 const db=JSON.parse(fs.readFileSync(path.join(D,'db.json')));db.roomList.forEach(r=>{if(!r.base){r.ts=Date.now()-25*3600000;r.act=0}});
 for(const k in db.vm)db.vm[k].ts=Date.now()-49*3600000;fs.writeFileSync(path.join(D,'db.json'),JSON.stringify(db));
 const sv2=spawn('node',['server.js'],{cwd:require('path').join(__dirname,'..'),env:ENV});await new Promise(r=>setTimeout(r,900));
 x=await rq('GET','/api/rooms',null,a);const nm=x.j.rooms.map(r=>r.name);
 t(nm.includes('Taksim Meydan')&&nm.includes('Oda 0x')&&!nm.includes('Oda 1x'),'idle temp rooms gone, permanent kept: '+nm.join(','));
 sv2.kill();
}catch(e){console.log(e);bad++}console.log('ok',ok,'bad',bad);process.exit(0)},900);
