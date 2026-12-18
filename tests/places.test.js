// sahte Google: yerel sunucu, server.js fetch'ini ona yönlendirmek için global fetch'i ön yüklemeyle değiştiriyoruz
const {spawn}=require('child_process');const fs=require('fs'),os=require('os'),path=require('path'),http=require('http');
const D=fs.mkdtempSync(path.join(os.tmpdir(),'p'));
let calls=[];
const g=http.createServer((q,r)=>{let b='';q.on('data',d=>b+=d);q.on('end',()=>{calls.push({m:q.method,u:q.url,k:q.headers['x-goog-api-key'],f:q.headers['x-goog-fieldmask'],b});r.setHeader('content-type','application/json');
 if(q.url.startsWith('/v1/places:autocomplete'))r.end(JSON.stringify({suggestions:[{placePrediction:{placeId:'ChIJabcdefghij1',text:{text:'Acıbadem, Kadıköy/İstanbul'},structuredFormat:{mainText:{text:'Acıbadem'},secondaryText:{text:'Kadıköy/İstanbul, Türkiye'}}}}]}));
 else r.end(JSON.stringify({id:'ChIJabcdefghij1'}));});}).listen(4590);
fs.writeFileSync(require('path').join(require('os').tmpdir(),'gfetch.js'),"const of=global.fetch;global.fetch=(u,o)=>of(String(u).replace('https://places.googleapis.com','http://localhost:4590'),o);");
const sv=spawn('node',['-r',require('path').join(require('os').tmpdir(),'gfetch.js'),'server.js'],{cwd:require('path').join(__dirname,'..'),env:{...process.env,PORT:'4584',DATA_DIR:D,INVITE_ONLY:'0',VERIFY_REQUIRED:'0',SIGNUP_PER_DAY:'200',GOOGLE_MAPS_KEY:'TESTKEY123'}});
let ok=0,bad=0;const t=(c,m)=>{c?ok++:bad++;console.log((c?'ok ':'BAD ')+m)};const B='http://localhost:4584';
const post=(p,b,ck)=>fetch(B+p,{method:'POST',headers:{'content-type':'application/json',cookie:ck||''},body:JSON.stringify(b)}).then(async r=>({s:r.status,j:await r.json()}));
setTimeout(async()=>{try{
 const cfg=await (await fetch(B+'/api/config')).json();t(cfg.places===true,'config places on');
 let r=await fetch(B+'/api/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'Yer Test',phone:'05309990031',plaka:'34 T 5432',durak:'Etiler',pin:'Taksi.2026a',ack:true,terms:true,loc:true})});
 const ck=(r.headers.get('set-cookie')||'').split(';')[0];const tok='a1b2c3d4e5f6a7b8c9d0';
 let x=await post('/api/places/ac',{q:'Acıba',tok},'');t(x.s===401,'anon blocked');
 x=await post('/api/places/ac',{q:'Ac',tok},ck);t(x.j.list.length===0&&calls.length===0,'short query not sent to Google');
 x=await post('/api/places/ac',{q:'Acıba',tok},ck);t(x.j.list[0]&&x.j.list[0].main==='Acıbadem'&&x.j.list[0].sub.startsWith('Kadıköy'),'suggestion returned');
 const c0=calls[0],bd=JSON.parse(c0.b);t(c0.k==='TESTKEY123'&&bd.sessionToken===tok&&bd.languageCode==='tr'&&bd.locationRestriction,'google called with key, session, Istanbul box');
 t(!c0.b.includes('05309990031')&&!c0.b.includes('Yer Test'),'no personal data sent to Google');
 x=await post('/api/places/pick',{id:'ChIJabcdefghij1',tok},ck);t(x.j.ok&&calls[1].u.includes('sessionToken='+tok)&&calls[1].f==='id','pick closes session with id-only field');
 x=await post('/api/places/ac',{q:'Acıba',tok:'bad tok!'},ck);t(x.s===400,'bad token refused');
}catch(e){console.log(e);bad++}sv.kill();g.close();console.log('ok',ok,'bad',bad);process.exit(0)},900);
