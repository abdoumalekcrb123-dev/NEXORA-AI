const H={'access-control-allow-origin':'*','access-control-allow-headers':'content-type,x-app-token,x-admin-token,x-device,x-code','access-control-allow-methods':'POST,OPTIONS'};
const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{...H,'content-type':'application/json'}});
const ADMIN=`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><body dir=rtl style="background:#000;color:#fff;font:16px sans-serif;padding:20px">
<h2>لوحة مالك NEXORA</h2><p>رمز المالك<br><input id=t type=password><p>مفتاح OpenAI الجديد<br><input id=k type=password>
<p>حد المستخدم يومياً<br><input id=u type=number value=30><p>الحد الإجمالي يومياً<br><input id=g type=number value=500><p>حد Premium يومياً<br><input id=pr type=number value=200><p><button onclick=save()>حفظ</button><hr><p>مدة الكود بالأيام<br><input id=d type=number value=30><p><button onclick=code()>إنشاء كود Premium</button><p id=m style=font-size:20px>
<script>async function save(){const r=await fetch('/admin',{method:'POST',headers:{'x-admin-token':t.value},body:JSON.stringify({key:k.value,user:+u.value,all:+g.value,prem:+pr.value})});m.textContent=r.ok?'تم الحفظ':'رمز خاطئ';k.value=''}
async function code(){const r=await fetch('/admin',{method:'POST',headers:{'x-admin-token':t.value},body:JSON.stringify({days:+d.value})});m.textContent=r.ok?(await r.json()).code:'رمز خاطئ'}</script>`;
export default{async fetch(req,env){
 const p=new URL(req.url).pathname;
 if(req.method==='OPTIONS')return new Response(null,{headers:H});
 if(req.method==='GET'&&p==='/admin')return new Response(ADMIN,{headers:{'content-type':'text/html;charset=utf-8'}});
 if(req.method!=='POST')return json({error:'not found'},404);
 try{
  if(p==='/admin'){
   if(!env.ADMIN_TOKEN||req.headers.get('x-admin-token')!==env.ADMIN_TOKEN)return json({error:'forbidden'},403);
   const b=await req.json();
   if(b.days){
    const code='NX-'+crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase();
    await env.KV.put('code:'+code,JSON.stringify({exp:Date.now()+b.days*864e5}));
    return json({code});
   }
   if(b.key)await env.KV.put('openai_key',b.key.trim());
   await env.KV.put('limits',JSON.stringify({user:b.user,all:b.all,prem:b.prem}));
   return json({ok:true});
  }
  if(!env.APP_TOKEN||req.headers.get('x-app-token')!==env.APP_TOKEN)return json({error:'forbidden'},403);
  if(!['/chat','/image','/stt','/redeem'].includes(p))return json({error:'not found'},404);
  if(+req.headers.get('content-length')>8e6)return json({error:'too large'},413);
  const lim=await env.KV.get('limits','json')||{user:30,all:500};
  const dev=req.headers.get('x-device')||'';
  const code=(req.headers.get('x-code')||'').trim().toUpperCase();
  const c=code?await env.KV.get('code:'+code,'json'):null;
  let premium=!!(c&&dev&&c.exp>Date.now()&&(!c.dev||c.dev===dev));
  if(p==='/redeem'){
   if(!premium)return json({error:'bad code'},400);
   if(!c.dev)await env.KV.put('code:'+code,JSON.stringify({...c,dev}));
   return json({until:c.exp});
  }
  premium=premium&&c.dev===dev;
  const day=new Date().toISOString().slice(0,10);
  const uk=`u:${day}:${req.headers.get('cf-connecting-ip')}`,ak=`a:${day}`;
  const u=+await env.KV.get(uk)||0,a=+await env.KV.get(ak)||0;
  const cost=p==='/image'?5:1;
  if(u+cost>(premium?lim.prem||200:lim.user)||a+cost>lim.all)return json({error:'limit'},429);
  const key=await env.KV.get('openai_key');
  if(!key)return json({error:'no key'},503);
  await env.KV.put(uk,String(u+cost),{expirationTtl:172800});
  await env.KV.put(ak,String(a+cost),{expirationTtl:172800});
  const call=(path,body,isJson=true)=>fetch('https://api.openai.com/v1/'+path,{method:'POST',headers:{authorization:'Bearer '+key,...(isJson&&{'content-type':'application/json'})},body:isJson?JSON.stringify(body):body});
  let r;
  if(p==='/chat'){
   const {messages}=await req.json();
   r=await call('responses',{model:env.CHAT_MODEL,instructions:'You are NEXORA AI, a helpful assistant and tutor. Reply in the user\'s language.',input:messages.slice(-12),max_output_tokens:2000,store:false});
  }else if(p==='/image'){
   const {prompt}=await req.json();
   r=await call('images/generations',{model:env.IMAGE_MODEL,prompt:String(prompt).slice(0,2000),size:'1024x1024'});
  }else{
   const f=await req.formData();f.set('model',env.STT_MODEL);
   r=await call('audio/transcriptions',f,false);
  }
  const d=await r.json();
  if(!r.ok)return json({error:'openai '+r.status},502);
  if(p==='/image')return json({image:d.data[0].b64_json});
  if(p==='/stt')return json({text:d.text});
  return json({text:d.output.flatMap(o=>o.content||[]).map(c=>c.text||'').join('')});
 }catch(e){return json({error:'server'},500)}
}};
