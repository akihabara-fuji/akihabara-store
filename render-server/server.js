// hey-render: render video Studio di server.
// Chromium headless menggambar tiap frame pakai render.js yang sama dengan preview,
// lalu ffmpeg menyusunnya jadi MP4. Satu job dalam satu waktu.
const express=require('express')
const puppeteer=require('puppeteer-core')
const {spawn}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')

const PORT=+process.env.PORT||3105
const OUT=process.env.OUT_DIR||'/var/www/heyaipeople/studio/out'
const PAGE=process.env.PAGE_URL||'https://heyaipeople.site/studio/'
const CHROME=process.env.CHROME_PATH||'/usr/bin/chromium'
const MAX_JOBS=200, KEEP_MS=6*60*60*1000   // bersihkan hasil setelah 6 jam
const LIMITS={sec:20,photos:8,texts:8}
const PRESETS={
 // 1080p 30fps: resolusi naik (itu yang kelihatan), beban tetap wajar.
 hd:{w:1080,h:1920,fps:30,crf:18,preset:'veryfast',q:0.92},
 sd:{w:720,h:1280,fps:30,crf:20,preset:'veryfast',q:0.9}
}

fs.mkdirSync(OUT,{recursive:true})
const app=express()
app.use(express.json({limit:'24mb'}))

const jobs=new Map()
let running=false, queue=[]

const bad=(res,m)=>res.status(400).json({error:m})
function clean(){
 const now=Date.now()
 for(const [id,j] of jobs) if(now-j.at>KEEP_MS){
   try{fs.unlinkSync(path.join(OUT,id+'.mp4'))}catch{}
   jobs.delete(id)
 }
 if(jobs.size>MAX_JOBS)for(const id of [...jobs.keys()].slice(0,jobs.size-MAX_JOBS))jobs.delete(id)
}
setInterval(clean,15*60*1000).unref()

function validate(b){
 if(!b||typeof b!=='object')return 'body kosong'
 if(typeof b.slug!=='string'||!/^[a-z0-9-]{1,40}$/.test(b.slug))return 'slug tidak sah'
 if(!Array.isArray(b.texts)||b.texts.length>LIMITS.texts)return 'texts tidak sah'
 if(b.texts.some(t=>typeof t!=='string'||t.length>40))return 'teks terlalu panjang'
 if(!Number.isInteger(b.pal)||b.pal<0||b.pal>9)return 'palette tidak sah'
 if(b.crops&&(!Array.isArray(b.crops)||b.crops.length>LIMITS.photos))return 'crops tidak sah'
 if(b.quality&&!PRESETS[b.quality])return 'quality tidak sah'
 if(b.photos){
  if(!Array.isArray(b.photos)||b.photos.length>LIMITS.photos)return 'photos tidak sah'
  for(const p of b.photos){
   if(p===null)continue
   if(typeof p!=='string'||!/^data:image\/(png|jpeg|webp);base64,/.test(p))return 'format foto tidak sah'
   if(p.length>4_500_000)return 'foto terlalu besar'
  }
 }
 const sec=+b.sec||12
 if(sec<1||sec>LIMITS.sec)return 'durasi di luar batas'
 return null
}

async function run(id,body){
 const job=jobs.get(id)
 job.state='running'
 const P=PRESETS[body.quality]||PRESETS.hd
 const sec=+body.sec||12, fps=P.fps, total=Math.round(sec*fps)
 const file=path.join(OUT,id+'.mp4')
 let browser,ff
 try{
  browser=await puppeteer.launch({executablePath:CHROME,headless:'new',
   args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--force-device-scale-factor=1']})
  const page=await browser.newPage()
  await page.setViewport({width:360,height:640})
  await page.goto(PAGE,{waitUntil:'networkidle2',timeout:45000})
  await page.evaluate(async (b,P)=>{
   const cv=document.createElement('canvas');cv.width=P.w;cv.height=P.h
   cv.style.display='none';document.body.appendChild(cv)
   const ctx=cv.getContext('2d',{alpha:false})
   window.__imgs=[]
   if(b.photos)for(let i=0;i<b.photos.length;i++){
    if(!b.photos[i]){window.__imgs[i]=null;continue}
    window.__imgs[i]=await new Promise(r=>{const im=new Image();im.onload=()=>r(im);im.onerror=()=>r(null);im.src=b.photos[i]})
   }
   const k=P.w/720   // render.js memakai koordinat 720x1280
   window.__frame=(t,q)=>{
    ctx.setTransform(k,0,0,k,0,0)
    drawFrame(b.slug,ctx,t,b.texts,PALETTES[b.pal]||PALETTES[0],window.__imgs,b.crops||[])
    ctx.setTransform(1,0,0,1,0,0)
    return cv.toDataURL('image/jpeg',q)
   }
  },body,P)
  ff=spawn('ffmpeg',['-y','-f','image2pipe','-framerate',String(fps),'-i','-',
   '-c:v','libx264','-pix_fmt','yuv420p','-preset',P.preset,'-crf',String(P.crf),
   '-profile:v','high','-level','4.2','-movflags','+faststart','-r',String(fps),file],
   {stdio:['pipe','ignore','pipe']})
  let fferr='';ff.stderr.on('data',d=>{fferr=(fferr+d).slice(-2000)})
  const closed=new Promise((res,rej)=>{ff.on('close',c=>c===0?res():rej(new Error('ffmpeg keluar '+c+': '+fferr)))})
  for(let i=0;i<total;i++){
   const url=await page.evaluate((t,q)=>window.__frame(t,q), i/fps, P.q)
   const buf=Buffer.from(url.slice(url.indexOf(',')+1),'base64')
   if(!ff.stdin.write(buf))await new Promise(r=>ff.stdin.once('drain',r))
   job.progress=Math.round((i+1)/total*100)
  }
  ff.stdin.end()
  await closed
  job.state='done';job.url='/studio/out/'+id+'.mp4';job.bytes=fs.statSync(file).size
  job.frames=total;job.w=P.w;job.h=P.h;job.fps=fps
 }catch(e){
  job.state='error';job.error=String(e.message||e).slice(0,300)
  try{ff&&ff.kill('SIGKILL')}catch{}
  try{fs.unlinkSync(file)}catch{}
 }finally{
  try{browser&&await browser.close()}catch{}
  running=false;next()
 }
}
function next(){
 if(running)return
 const n=queue.shift();if(!n)return
 running=true;run(n.id,n.body)
}

app.post('/render',(req,res)=>{
 const err=validate(req.body);if(err)return bad(res,err)
 if(queue.length>5)return res.status(429).json({error:'antrean penuh, coba lagi sebentar'})
 const id=crypto.randomUUID()
 jobs.set(id,{state:'queued',at:Date.now(),progress:0})
 queue.push({id,body:req.body});next()
 res.status(202).json({id})
})
app.get('/job/:id',(req,res)=>{
 const j=jobs.get(req.params.id)
 if(!j)return res.status(404).json({error:'job tidak ditemukan'})
 res.json({state:j.state,progress:j.progress,url:j.url,bytes:j.bytes,frames:j.frames,w:j.w,h:j.h,fps:j.fps,error:j.error})
})
app.get('/health',(req,res)=>res.json({ok:true,queue:queue.length,running,jobs:jobs.size}))
app.listen(PORT,'127.0.0.1',()=>console.log('hey-render di 127.0.0.1:'+PORT))
