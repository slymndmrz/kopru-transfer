const {spawn}=require('child_process');const fs=require('fs'),os=require('os'),path=require('path');
const D=fs.mkdtempSync(path.join(os.tmpdir(),'sb'));
const sv=spawn('node',['server.js'],{cwd:require('path').join(__dirname,'..'),env:{...process.env,PORT:'4586',DATA_DIR:D,INVITE_ONLY:'0',SIGNUP_PER_DAY:'200',ADMIN_PASS:'adm1234567'}});
let ok=0,bad=0;const t=(c,m)=>{c?ok++:bad++;console.log((c?'ok ':'BAD ')+m)};const B='http://localhost:4586';
const req=(m,p,b,ck,h)=>fetch(B+p,{method:m,headers:{'content-type':'application/json',cookie:ck||'',...(h||{})},body:b?JSON.stringify(b):undefined}).then(async r=>({s:r.status,j:await r.json().catch(()=>({}))}));
const reg=async(n,ph,pl,du)=>{const r=await fetch(B+'/api/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:n,phone:ph,plaka:pl,durak:du||'Etiler',pin:'Taksi.2026a',ack:true,terms:true,loc:true})});return (r.headers.get('set-cookie')||'').split(';')[0];};
setTimeout(async()=>{try{
 const tk=await reg('Taksici Bir','05309990071','34 TB 101'),kt=await reg('Katip Bir','05309990072','','Sultanahmet');
 await req('POST','/api/avail',{avail:true},tk);await req('POST','/api/avail',{avail:true},kt);
 let r=await req('POST','/api/ilan',{yon:'an',semt:'Kadıköy',inf:true},tk);t(r.s===400&&/sebeb/.test(r.j.error),'taxi without reason refused: '+r.j.error);
 r=await req('POST','/api/ilan',{yon:'an',semt:'Kadıköy',inf:true,sebep:'uydurma'},tk);t(r.s===400,'invalid reason refused');
 r=await req('POST','/api/ilan',{yon:'an',semt:'Kadıköy',inf:true,sebep:'yorgun'},tk);t(r.s===200,'taxi with reason ok');
 t(r.j.mine&&r.j.mine.sebep==='yorgun','owner sees own reason');
 r=await req('POST','/api/ilan',{yon:'av',semt:'',inf:true},kt);t(r.s===200,'katip without reason ok');
 r=await req('GET','/api/ilan',null,kt);t(!JSON.stringify(r.j).includes('Yorgunluk'),'other users do not see reason');
 r=await req('GET','/api/admin/state',null,'',{'x-admin':'adm1234567'});const L=r.j.ilanSon||[];
 t(L.length===2&&L.find(x=>x.plaka==='34 TB 101').sebep==='Yorgunluk'&&L.find(x=>x.katip).sebep==='','admin sees reasons');
}catch(e){console.log(e);bad++}sv.kill();console.log('ok',ok,'bad',bad);process.exit(0)},900);
