// npm run intro: deterministic 60fps master, lighter web cut and poster. Only local, demo-data captures.
// --stills 2,6.5,20  •  --width 1280 --preview  •  --out /path (work files and previews).
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdir, writeFile, readFile, appendFile, copyFile } from 'node:fs/promises';
import puppeteer from 'puppeteer';
import { soundtrack } from './intro-sound.mjs';

const root=fileURLToPath(new URL('..',import.meta.url));
const arg=k=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:null;
const out=arg('--out')||join(tmpdir(),'odoo-debug-intro');
const take=process.argv.includes('--storyboard')?null:arg('--take')||join(root,'store','intro-take');
const track=take?JSON.parse(await readFile(join(take,'track.json'),'utf8')):null;
if(track&&!track.marks.end)throw Error('Incomplete browser take: record through the final return to the order.');
const rushes=process.argv.includes('--uncut');
if(rushes&&!track)throw Error('--uncut requires a browser recording');
const preview=rushes||process.argv.includes('--preview'),stills=arg('--stills');
const fps=preview?30:60;
const width=+(arg('--width')||(rushes?1920:preview?1280:2560));
const h264=join(out,'reveal.h264'),audio=join(out,'reveal.wav');
await mkdir(out,{recursive:true});
if(!stills)await writeFile(h264,'');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'};
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  try{
    if(track&&path==='/track.json')return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(track));
    const match=path.match(/^\/live\/(\d+)\.jpg$/);
    if(track&&match&&Number(match[1])<track.frames.length){
      const frame=await readFile(join(take,match[1]+'.jpg'));
      return res.writeHead(200,{'Content-Type':'image/jpeg','Cache-Control':'no-store'}).end(frame);
    }
    if(path==='/stream'&&req.method==='POST'&&!stills&&req.headers.origin===origin){
      const chunks=[];for await(const chunk of req)chunks.push(chunk);
      await appendFile(h264,Buffer.concat(chunks));res.end();return;
    }
    if(!/^\/(tools\/(intro\.html|film\/(record\.png|[\w-]+\.js))|website\/screenshots\/[\w-]+\.png|src\/ui\/panel\.css)$/.test(path))return res.writeHead(404).end();
    const data=await readFile(join(root,path));
    res.writeHead(200,{'Content-Type':types[extname(path)]}).end(data);
  }catch(e){console.error(e);res.writeHead(500).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let browser,film;
try{
  browser=await puppeteer.launch({pipe:true,protocolTimeout:900000,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling']});
  const page=await browser.newPage();
  let error;
  page.on('pageerror',e=>{error=e;console.error(e.stack)});
  page.on('console',m=>{if(m.type()==='log')console.log(m.text())});
  await page.goto(origin+'/tools/intro.html?w='+width+(track?'&live':'')+(rushes?'&uncut':''));
  if(error)throw error;
  await page.waitForFunction(()=>window.ready,{timeout:15000});
  film=await page.evaluate(()=>({duration:window.DURATION,poster:window.POSTER_AT,events:window.clicks}));
  for(const t of stills?stills.split(',').map(Number):[film.poster]){
    const data=await page.evaluate(async t=>{await window.renderAt(t);return document.querySelector('canvas').toDataURL('image/png').split(',')[1]},t);
    await writeFile(join(out,'still-'+t+'.png'),Buffer.from(data,'base64'));
    console.log('Still at '+t+'s in '+out);
  }
  if(!stills){
    if(!rushes){
      const wav=soundtrack(film.events);
      const seconds=wav.readUInt32LE(40)/wav.readUInt32LE(28);
      if(Math.abs(seconds-film.duration)>1/fps)throw Error('Audio and film duration differ: '+seconds+' vs '+film.duration);
      await writeFile(audio,wav);
    }
    await page.evaluate(async fps=>{
      const canvas=document.querySelector('canvas');
      const config={codec:'avc1.640034',width:canvas.width,height:canvas.height,framerate:fps,bitrate:canvas.width>=1920?66000000:12000000,latencyMode:'realtime',avc:{format:'annexb'}};
      if(!(await VideoEncoder.isConfigSupported(config)).supported)throw Error('This Chrome build needs H.264 WebCodecs');
      let buffers=[],count=0,failure;
      const encoder=new VideoEncoder({output:c=>{const b=new Uint8Array(c.byteLength);c.copyTo(b);buffers.push(b);count++},error:e=>{failure=e}});
      encoder.configure(config);
      const n=Math.round(window.DURATION*fps),start=performance.now();
      for(let i=0;i<n;i++){
        if(failure)throw failure;
        await window.renderAt(i/fps);
        const frame=new VideoFrame(canvas,{timestamp:Math.round(1e6*i/fps),duration:Math.round(1e6/fps)});
        encoder.encode(frame,{keyFrame:i%(fps*2)===0});frame.close();
        if(encoder.encodeQueueSize>3)await new Promise(r=>encoder.addEventListener('dequeue',r,{once:true}));
        if((i+1)%fps===0||i===n-1){
          await encoder.flush();
          const result=await fetch('/stream',{method:'POST',body:new Blob(buffers)});
          if(!result.ok)throw Error('Writing video stream failed');
          buffers=[];
          console.log((i+1)+' / '+n+' frames · '+((performance.now()-start)/1000).toFixed(1)+'s');
        }
      }
      encoder.close();
      if(count!==n)throw Error('Encoder dropped frames: '+count+'/'+n);
    },fps);
  }
}finally{if(browser)await browser.close();server.close()}
if(!stills){
  const ff=(...args)=>execFileSync('ffmpeg',['-v','error','-y',...args],{stdio:'inherit'});
  if(rushes){
    const plain=join(out,'odoo-screen-recording.mp4');
    ff('-r',String(fps),'-i',h264,'-an','-pix_fmt','yuv420p','-c:v','libx264','-preset','fast','-crf','17','-movflags','+faststart',plain);
    console.log(plain);
    process.exit(0);
  }
  const master=join(out,preview?'preview.mp4':'master.mp4');
  ff('-r',String(fps),'-i',h264,'-i',audio,'-map','0:v','-map','1:a','-c:v','copy',
    '-af','volume=-2.7dB','-ar','48000','-c:a','aac','-b:a','256k',
    '-metadata','title=Odoo Debug — '+(track?'On the order':'Beyond the toggle'),'-movflags','+faststart',master);
  if(!preview){
    const web=join(out,'intro.mp4'),poster=join(out,'intro-poster.jpg');
    console.log('Encoding 1080p website copy…');
    ff('-i',master,'-vf','scale=1920:1080:flags=lanczos','-pix_fmt','yuv420p','-c:v','libx264','-preset','slow','-crf','23','-c:a','copy','-movflags','+faststart',web);
    ff('-i',join(out,'still-'+film.poster+'.png'),'-vf','scale=1920:1080:flags=lanczos','-frames:v','1','-q:v','2',poster);
    await mkdir(join(root,'store'),{recursive:true});
    await copyFile(master,join(root,'store','odoo-debug-intro.mp4'));
    for(const f of ['intro.mp4','intro-poster.jpg'])await copyFile(join(out,f),join(root,'website','public',f));
  }
  console.log(master);
}
