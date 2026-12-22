// Capture a real browser session against an isolated tools/compose.yml demo, never a working database.
// CDP's screencast records changed frames. Retain compositor time and actual mouse input for the camera pass.
import puppeteer from 'puppeteer';
import {writeFile, mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {EXT, ODOO, login, rpc, settingsOf, openPanel, isPanel} from './odoo.mjs';

const out=process.argv[2];
const host=new URL(ODOO);
if(!out||!['localhost','127.0.0.1'].includes(host.hostname)||process.env.ODOO_DB!=='e2e'||!process.argv.includes('--demo'))
  throw Error('Pass a fresh take directory, --demo, ODOO_DB=e2e and ODOO_URL for a disposable local Odoo with demo data');
await mkdir(out,{recursive:true});
const width=1440,height=810,deviceScaleFactor=3;
const browser=await puppeteer.launch({enableExtensions:[EXT],pipe:true,
  defaultViewport:{width,height,deviceScaleFactor},args:['--disable-background-timer-throttling','--use-angle=metal',
    '--force-device-scale-factor='+deviceScaleFactor,'--window-size='+width+','+height]});
const page=await browser.newPage();
const dev=await page.createCDPSession();
const frames=[],mouse=[],marks={},writes=[];
let panel,recording=false,x=width*.41,y=height*.46;
const clock=()=>Date.now();
const mark=(name,box={})=>{
  if(marks[name])throw Error('Duplicate camera mark: '+name);
  marks[name]={time:clock(),...box};
  console.log(name,frames.length,Math.round(box.x??x),Math.round(box.y??y));
};
async function start(){
  await page.mouse.move(x,y);
  mouse.push([clock(),x,y]);
  dev.on('Page.screencastFrame',({data,metadata,sessionId})=>{
    void dev.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
    if(!recording)return;
    const n=frames.length;
    frames.push(Math.round(metadata.timestamp*1000));
    writes.push(writeFile(join(out,n+'.jpg'),Buffer.from(data,'base64')));
  });
  recording=true;
  await dev.send('Page.startScreencast',{format:'jpeg',quality:97,maxWidth:width*deviceScaleFactor,maxHeight:height*deviceScaleFactor,everyNthFrame:1});
  await wait(470);
  if(!frames.length||Math.abs(frames[0]-clock())>5000)throw Error('Missing screen stream or invalid compositor timestamps');
  mark('start');
}
async function move(X,Y,ms=550){
  const dx=X-x,dy=Y-y,ax=x,ay=y;
  const n=Math.max(6,Math.round(ms/17));
  for(let i=1;i<=n;i++){
    const t=i/n,k=t*t*t*(10-15*t+6*t*t),arc=.084*Math.sin(Math.PI*k);
    x=ax+dx*k-dy*arc;y=ay+dy*k+dx*arc;
    await page.mouse.move(x,y);
    mouse.push([clock(),x,y]);
    await wait(10);
  }
}
async function click(name,box,ms){
  await move(box.x,box.y,ms);
  await wait(90);
  mark(name,{...box,click:true});
  await page.mouse.down();await wait(55);await page.mouse.up();
  await wait(267);
}
// ElementHandle.click misplaces the extension iframe under the closed shadow root.
// Compute the viewport position in two steps, and use real mouse input (including hover).
async function locate(sel,pattern,frame=panel,scroll=true){
  const query={sel,pattern:pattern?.source};
  const handle=await frame.waitForFunction(({sel,pattern})=>[...document.querySelectorAll(sel)].find(el=>
    el.getClientRects().length&&(!pattern||new RegExp(pattern,'i').test(el.innerText.trim()))),{timeout:9300},query);
  const bounds=()=>handle.evaluate(el=>{
    const {x,y,width:w,height:h}=el.getBoundingClientRect();
    const main=el.closest('main')?.getBoundingClientRect();
    const top=main?.top??0,bottom=main?.bottom??innerHeight;
    return {x:x+w/2,y:y+h/2,w,h,off:y<top||y+h>bottom};
  });
  if(scroll&&(await bounds()).off){
    await handle.evaluate(el=>el.scrollIntoView({block:'center',behavior:'smooth'}));await wait(850);
  }
  const {x,y,w,h}=await bounds();
  const base=frame===page?{x:0,y:0}:await (await panel.frameElement()).boundingBox();
  await handle.dispose();
  return {x:base.x+x,y:base.y+y,w,h};
}
const hit=async(name,sel,pattern,duration)=>click(name,await locate(sel,pattern),duration);
const tab=async name=>{
  await hit(name,'#tab-'+name);
  await panel.waitForSelector('#'+name+'.active',{timeout:2800});
};
const focus=async(name,sel,pattern)=>mark(name,await locate(sel,pattern));
const input=async(str,delay=73)=>page.keyboard.type(str,{delay});
const viewField='#view details[data-key=field]';
const recordSection='#record details[data-key=fields]';
async function open(name,sel){
  await panel.waitForSelector(sel);
  if(!await panel.$eval(sel,e=>e.open))await hit(name,sel+' > summary');
}
const call=async(model,method,args)=>rpc(page,'/web/dataset/call_kw',{model,method,args,kwargs:{}});
try{
  const settings=await settingsOf(browser);
  await settings({lang:'en',theme:'light'});
  await login(page);
  const [,id]=await call('ir.model.data','check_object_reference',['sale','sale_order_7']);
  const [sale]=await call('sale.order','read',[[id],['name','amount_total','state']]);
  if(sale.name!=='S00007'||sale.state!=='sale'||sale.amount_total!==1706)throw Error('Expected the stock Sales demo order S00007');
  await page.goto(ODOO+'/odoo/action-sale.action_orders/'+id);
  await page.waitForSelector('.o_form_view .o_field_widget[name=partner_id]',{timeout:90000});
  await page.waitForSelector('odoo-debug-root');
  await page.evaluate(()=>document.fonts.ready);
  await wait(1050);
  // Start with the built-in Computed filter, not raw URL/token fields.
  panel=await openPanel(page);
  const prepClick=async sel=>{const p=await locate(sel);await page.mouse.click(p.x,p.y);await wait(440)};
  await prepClick(recordSection+' [data-filter=computed]');
  if(await panel.$('#record li[data-name=access_token]:not([hidden])'))throw Error('Filter not ready');
  await prepClick('#minimize');
  await start();
  const customer=await locate('.o_field_widget[name=partner_id]',null,page,false);
  customer.x-=customer.w/2-51;customer.y-=customer.h/2-11;
  await move(customer.x,customer.y,430);
  mark('question',customer);
  await wait(760);
  await click('launch',{x:width-36,y:height-28},1020);
  panel=await page.waitForFrame(isPanel,{timeout:15000});
  page.setDefaultTimeout(10000);
  await panel.waitForFunction(()=>document.querySelector('#status')?.textContent.includes('sale.order'));
  await wait(640);
  mark('opened',await locate('#status'));
  await tab('view');
  await open('inspect',viewField);
  await hit('picker',viewField+' button[data-icon=pick]');
  await click('customer',customer,940);
  await focus('readonly','#view .inspection .modifier',/readonly.*|read.only/);
  await wait(470);
  await move(marks.readonly.x+120,marks.readonly.y+63,570);
  await focus('chain','#view .inspection .story-view',/view_order_form/);
  await wait(820);
  await tab('security');
  await hit('people','#security .sec-ctx .ident');
  await panel.waitForSelector('#security .ctx-pop:popover-open input:focus');
  await input('marc',129);
  await hit('marc','#security .ctx-pop:popover-open .suggest li',/Marc Demo/);
  await focus('denied','#security .matrix tr',/Personal Orders/);
  console.log('rule:',await panel.$eval('#security .subview-body',e=>e.innerText.split('Personal Orders').pop().slice(0,235)));
  await wait(770);
  await hit('try','#security .matrix button',/^Try$/);
  await focus('simulated','#security .alert.info',/simulated/);
  await focus('rights','#security .matrix tr',/^Result/);
  await wait(900);
  await hit('discard','#security .alert.info button',/^Discard$/);
  await hit('reset','#security [aria-label="Back to my user"]');
  await tab('rpc');
  await hit('webread','#rpc .list > li',/web_read[^]*sale\.order|sale\.order[^]*web_read/);
  await focus('body','#rpc form.composer textarea');
  await hit('send','#rpc form.composer button[type=submit]');
  await focus('answer','#rpc .answer .ide-summary',/HTTP 200/);
  await wait(510);
  await hit('profile','#rpc form.composer [data-icon=timer]');
  await panel.waitForFunction(()=>document.querySelector('#perf .perf-diag')||[...document.querySelectorAll('#perf .chip')].some(c=>c.innerText.trim()==='5 minutes'),{timeout:15000});
  if(!await panel.$('#perf .perf-diag'))await hit('grant','#perf button.chip',/^5 minutes$/);
  await focus('diagnosis','#perf .perf-diag');
  const result=await panel.$eval('#perf .perf-diag',e=>e.innerText.slice(0,300));
  marks.diagnosis.repeats=Number(result.match(/runs (\d+)×/)?.[1]||0);
  console.log('profile:',result);
  await wait(810);
  if(await panel.$('#perf .perf-diag .perf-loc'))await focus('source','#perf .perf-diag .perf-loc');
  else mark('source',marks.diagnosis.w?await locate('#perf .perf-diag'):{});
  await wait(1100);
  await hit('repeat','#perf details.fold > summary',/Repeated queries/);
  await hit('sql','#perf details.fold[open] tr.opens[data-q] .mx-label');
  await focus('statement','#perf .perf-query .example pre');
  await wait(760);
  await tab('code');
  await hit('python','#code .ide-tabs button',/^console\.py/);
  await hit('editor','#code textarea.code');
  await input("record.order_line.write({'discount': 10})",29);
  await page.keyboard.press('Enter');
  await input("return record.read(['amount_total'])",31);
  mark('typed');
  if(!await panel.$eval('#code .run-split .btn.primary',el=>el.innerText.includes('Dry run')&&!el.classList.contains('danger')))
    throw Error('Not in Python dry run');
  await hit('run','#code .run-split .btn.primary');
  await focus('discount','#code .ide-panel table',/1,?535/);
  console.log('dry run:',await panel.$eval('#code .ide-panel table',el=>el.innerText));
  await wait(950);
  await tab('record');
  await open('fields',recordSection);
  await hit('filter',recordSection+' input[type=search]');
  await input('amount_total',96);
  await hit('total',recordSection+' li[data-name=amount_total]');
  await focus('details',recordSection+' li[data-name=amount_total].open .detail');
  await wait(770);
  await hit('modes','#win-mode');
  await hit('full','#win-menu [data-mode=full]');
  await wait(630);
  await focus('expanded',recordSection+' li[data-name=amount_total].open');
  console.log('persisted:',await panel.$eval('#record li[data-name=amount_total].open',e=>e.innerText.slice(0,240)));
  await wait(1350);
  mark('escape');
  await page.keyboard.press('Escape');
  await wait(520);
  await hit('minimize','#minimize');
  await wait(600);
  mark('end');
  const [check]=await call('sale.order','read',[[id],['amount_total']]);
  if(check.amount_total!==sale.amount_total)throw Error('Unexpected demo total after dry run');
  console.log('Confirmed original amount:',check.amount_total);
}catch(e){
  console.error(e.message);
  if(panel)console.log('Panel:',await panel.evaluate(()=>document.querySelector('.tab.active')?.innerText.replace(/access_token[^]*?access_url/,'').slice(0,660)).catch(()=>null));
  await page.screenshot({path:join(out,'check.png')}).catch(()=>{});
  process.exitCode=1;
}finally{
  if(recording)await dev.send('Page.stopScreencast');
  recording=false;
  await Promise.all(writes);
  await writeFile(join(out,'track.json'),JSON.stringify({width,height,frames,mouse,marks}));
  console.log(frames.length,'frames,',mouse.length,'mouse samples');
  await browser.close();
}
