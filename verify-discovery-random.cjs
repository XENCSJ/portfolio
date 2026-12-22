/* DISCOVER grid, reduced-motion and visible rotation regression. Run node verify-discovery-random.cjs from the repository. */
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const base=process.env.DISCOVERY_BASE_URL||'http://127.0.0.1:8765/';
const source=fs.readFileSync('what-is-xen.html','utf8');
const catalog=JSON.parse(fs.readFileSync('xen-discovery-gallery.json','utf8'));
const workById=new Map(catalog.works.map(w=>[w.id,w]));
// The gallery also merges newly published public videos between catalog updates.
const latest=JSON.parse(fs.readFileSync('youtube-latest.json','utf8'));
const knownVideos=new Set(catalog.works.map(work=>work.videoId));
for(const video of latest.items){
 if(video.membersOnly || knownVideos.has(video.id))continue;
 assert.match(video.id,/^[-_a-zA-Z0-9]{11}$/);
 assert(video.url && video.thumbnail && video.title);
 workById.set('video-'+video.id,{genre:'YOUTUBE',image:video.thumbnail,membersOnly:false});
}
const genres=[...new Set(catalog.genres)].sort();
const genreOf=id=>workById.get(id)?.genre;
function checkOpening(values){
 assert.equal(values.length,21);assert.equal(new Set(values).size,21);
 assert.deepEqual(values.slice(0,genres.length).map(genreOf).sort(),genres);
 const counts=genres.map(g=>values.filter(id=>genreOf(id)===g).length);
 assert(counts.every(n=>n>=2&&n<=3),'each of the nine genres is represented 2–3 times');
 assert(values.every(id=>workById.has(id)&&!workById.get(id).membersOnly));
 const photos=values.map(id=>workById.get(id).tileImage||workById.get(id).image);
 assert.equal(new Set(photos).size,21);
 for(const [a,b] of [['shop-156850693','design-2c840022b1da'],['shop-156851036','design-c18d9ecd3029']]){
  assert(!(values.includes(a)&&values.includes(b)),'same photo must not appear twice under different filenames');
 }
}
const ids=[...source.matchAll(/class="xd-tile[^"]*"[^>]*data-work="([^"]+)"/g)].map(m=>m[1]);
assert.equal(ids.length,21);assert.equal(new Set(ids).size,21);
assert(!source.includes('DISCOVERY GALLERY'));assert(!source.includes('気になる作品をタップ'));
assert(!source.includes('直感で触れる、動きで知る。'));
assert(ids.every(id=>catalog.works.some(w=>w.id===id)));
async function waitDeploy(){
 if(!process.env.DISCOVERY_WAIT_FOR_DEPLOY)return;
 for(let i=0;i<24;i++){
  try{
   const version=source.match(/xen-discovery-gallery\.js\?v=[^"]+/)?.[0];
   if(version&&(await(await fetch(base+'what-is-xen.html?qa='+Date.now())).text()).includes(version))return;
  }catch{}
  await new Promise(r=>setTimeout(r,15000));
 }
 throw new Error('Updated DISCOVER page has not been deployed.');
}
async function verifyMotion(browser,width,engine){
 const page=await browser.newPage({viewport:{width,height:844},reducedMotion:'no-preference'});
 // Observe commits at the gallery regardless of whether the CustomEvent bubbles.
 await page.addInitScript(()=>{
  window.__galleryCommits=[];
  document.addEventListener('xen:gallery-change',event=>{
   const gallery=document.querySelector('.xd-gallery');
   window.__galleryCommits.push({at:performance.now(),count:Number(gallery.dataset.changeCount),detail:event.detail});
  },true);
 });
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto(base+'what-is-xen.html',{waitUntil:'domcontentloaded'});
 await page.waitForSelector('[data-gallery-ready="true"]');
 const gallery=page.locator('.xd-gallery'),tiles=gallery.locator('.xd-mosaic > a');
 const toggle=page.locator('.xd-motion-toggle');
 const read=()=>tiles.evaluateAll(es=>es.map(e=>e.dataset.work));
 const count=async()=>Number(await gallery.getAttribute('data-change-count'));
 const settle=()=>page.waitForFunction(()=>document.querySelector('.xd-gallery').dataset.transitioning==='0',null,{timeout:8000});
 const assertUnique=async(expected)=>{
  const values=await read();assert.equal(values.length,expected);
  assert.deepEqual(values.slice(0,genres.length).map(genreOf).sort(),genres);
  assert.equal(new Set(values).size,expected);
  return values;
 };
 const visible=()=>tiles.evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return r.top<innerHeight&&r.bottom>0&&r.left<innerWidth&&r.right>0;}));
 const waitOne=async(prior)=>{
  await page.waitForFunction(n=>{const g=document.querySelector('.xd-gallery');return Number(g.dataset.changeCount)>n&&g.dataset.transitioning==='0'},prior,{timeout:10000});
  assert.equal(await count(),prior+1,'one settled rotation at a time');
 };
 const before=await assertUnique(21),beforeVisible=await visible(),startCount=await count();
 checkOpening(before);
 assert.equal(startCount,0);assert.equal(await toggle.count(),0);
 await page.waitForFunction(()=>document.querySelector('.xd-gallery').dataset.transitioning==='1',null,{timeout:10000});
 await waitOne(startCount);
 const first=await assertUnique(21);
 const changes=first.map((id,i)=>id!==before[i]?i:-1).filter(i=>i!==-1);
 assert.equal(changes.length,1,'one tile changes per transition');
 assert(beforeVisible[changes[0]],'rotation changes one visible tile');
 assert(!before.includes(first[changes[0]]),'incoming item was not in initial grid');
 assert.equal(await page.evaluate(()=>window.__galleryCommits.length),1,'one gallery commit event');
 await page.screenshot({path:'discovery-random-evidence/'+engine+'-'+width+'-rotation.png'});
 // Pointer down suspends rotation throughout the hold. Release off-tile to avoid opening it.
 const box=await tiles.nth(changes[0]).boundingBox();
 const y=Math.min(810,Math.max(70,box.y+box.height/2));
 await page.mouse.move(box.x+box.width/2,y);await page.mouse.down();
 await settle();
 const held=await assertUnique(21),heldCount=await count();
 await page.waitForTimeout(2600);assert.deepEqual(await read(),held);assert.equal(await count(),heldCount);
 await page.mouse.move(1,1);await page.mouse.up();
 // A detail overlay suspends changes even while a work is being examined.
 await tiles.first().click();await page.locator('.xd-work-dialog').waitFor({state:'visible'});
 await settle();const modal=await assertUnique(21),modalCount=await count();
 await page.waitForTimeout(2600);assert.deepEqual(await read(),modal);assert.equal(await count(),modalCount);
 await page.keyboard.press('Escape');await page.locator('.xd-work-dialog').waitFor({state:'hidden'});
 // The system's motion setting takes effect immediately and survives expansion.
 await page.emulateMedia({reducedMotion:'reduce'});await settle();
 const paused=await assertUnique(21),pausedCount=await count();
 await page.waitForTimeout(2600);assert.deepEqual(await read(),paused);assert.equal(await count(),pausedCount);
 await gallery.locator('.xd-view-more').click();const expanded=await assertUnique(42);
 assert.deepEqual(expanded.slice(0,21),paused);
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await page.mouse.move(1,1);
 const resumedCount=await count(),resumedVisible=await visible();
 await waitOne(resumedCount);
 const resumed=await assertUnique(42);
 const resumedChanges=resumed.map((id,i)=>id!==expanded[i]?i:-1).filter(i=>i!==-1);
 assert.equal(resumedChanges.length,1);
 assert(resumedVisible[resumedChanges[0]],'resumed rotation affects a visible tile');
 assert(!expanded.includes(resumed[resumedChanges[0]]),'incoming tile does not duplicate paginated works');
 assert.equal(await page.evaluate(()=>window.__galleryCommits.length),await count(),'commit events and settled counts correspond');
 assert.deepEqual(errors,[]);await page.close();
}
async function test(){
 if(process.env.DISCOVERY_BROWSER_CHECK!=='1')return;
 await waitDeploy();fs.mkdirSync('discovery-random-evidence',{recursive:true});
 for(const engine of (process.env.DISCOVERY_CHROMIUM_EXECUTABLE?[chromium]:[chromium,webkit])){
  const browser=await engine.launch(process.env.DISCOVERY_CHROMIUM_EXECUTABLE?{executablePath:process.env.DISCOVERY_CHROMIUM_EXECUTABLE,args:["--no-sandbox","--disable-dev-shm-usage"]}:{});
  for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.goto(base+'what-is-xen.html',{waitUntil:'domcontentloaded'});
   await page.waitForSelector('[data-gallery-ready="true"]');
   const tiles=page.locator('.xd-gallery .xd-tile');
   const read=()=>tiles.evaluateAll(es=>es.map(e=>e.dataset.work));
   const first=await read();
   checkOpening(first);
   const geometry=await tiles.evaluateAll(es=>es.map(e=>{
    const r=e.getBoundingClientRect(),s=getComputedStyle(e);
    return{left:r.left,top:r.top,width:r.width,height:r.height,outline:s.outlineWidth};
   }));
   assert(geometry.every((r,i)=>Math.abs(r.width-r.height)<1&&r.outline==='1px'&&Math.abs(r.left-geometry[i%3].left)<1&&Math.abs(r.top-geometry[i-i%3].top)<1));
   assert.equal(await page.locator('.xd-gallery .xd-mosaic').evaluate(e=>getComputedStyle(e).gap),'1px');
   await page.waitForTimeout(2800);assert.deepEqual(await read(),first);
   assert.equal(await page.locator('.xd-gallery').getAttribute('data-change-count'),'0');
   await page.screenshot({path:'discovery-random-evidence/'+engine.name()+'-'+width+'.png'});
   await tiles.first().click();assert((await page.url()).endsWith('#work/'+first[0]));
   const related=page.locator('.xd-work-related .xd-tile');
   assert.equal(await related.count(),6);assert(!(await related.evaluateAll(es=>es.map(e=>e.dataset.work))).includes(first[0]));
   await related.first().click();assert.notEqual(await page.locator('.xd-work-dialog').getAttribute('data-work'),first[0]);
   await page.keyboard.press('Escape');assert.equal(await page.locator('.xd-work-dialog[open]').count(),0);
   await page.locator('.xd-view-more').click();const expanded=await read();assert.equal(expanded.length,42);assert.equal(new Set(expanded).size,42);
   assert.deepEqual(expanded.slice(0,21),first);
   await page.reload();await page.waitForSelector('[data-gallery-ready="true"]');
   const next=await read();checkOpening(next);
   assert.notDeepEqual(next.slice(0,4),first.slice(0,4),'no pinned video block');
   assert(next.filter(id=>!first.includes(id)).length>=9,'at least nine new works after reload');
   await page.goto(base+'what-is-xen.html#work/'+first[0]);await page.waitForSelector('.xd-work-dialog[open]');assert.equal(await page.locator('.xd-work-dialog').getAttribute('data-work'),first[0]);
   await page.keyboard.press('Escape');
   await page.locator('[data-theme="past"]').click();assert.equal(await page.locator('.xd-theme-dialog[open]').count(),1);
   await page.keyboard.press('Escape');await page.locator('.xd-theme-dialog').waitFor({state:'hidden'});
   assert.deepEqual(errors,[]);await page.close();
   await verifyMotion(browser,width,engine.name());
  }
  const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:844}});
  const plain=await context.newPage();await plain.goto(base+'what-is-xen.html');assert.equal(await plain.locator('.xd-gallery .xd-tile:visible').count(),21);
  assert.equal(await plain.locator('.xd-view-more:visible').count(),0);
  assert.equal(await plain.locator('.xd-motion-toggle:visible').count(),0);
  await context.close();await browser.close();
 }
}
test().then(()=>console.log('PASS 21-tile DISCOVER, reduced motion and visible rotation')).catch(error=>{console.error(error);process.exit(1)});
