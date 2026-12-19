// Compare the unchanged layout against the pre-change revision in isolated CI.
// External media is a deterministic fixture: these tests do not prove real playback.
const {chromium,webkit}=require('playwright');
const fs=require('node:fs');const path=require('node:path');const http=require('node:http');
const {execFileSync}=require('node:child_process');const assert=require('node:assert/strict');
// Compare with the actual PR base instead of a stale historical redesign.
let baseline=process.env.CINEMA_BASE_SHA;
if(!baseline){
  execFileSync('git',['fetch','--depth','1','origin',process.env.GITHUB_BASE_REF||'main']);
  baseline='FETCH_HEAD';
}
const latestVideos=JSON.parse(fs.readFileSync('youtube-latest.json','utf8'));
const pages={storybooks:3,animation:7,sound:7,cinematic:4,apparel:3,creator:latestVideos.items.length};
const newAnimations = [
  {id:'shirowashi-oyasumi-line', video:'yyv2a1BefM4', title:'「おやすみ」のあと、LINEが45通続いた【アニメコント】'},
  {id:'sora-ni-tokeru-mv', video:'MW9e26T_niw', title:'空に溶ける｜オリジナルMV'}
];
const old=new Map();
for(const file of [...Object.keys(pages).map(n=>n+'.html'),'xen-latest-videos.js','youtube-latest.json'])
  old.set(file,execFileSync('git',['show',baseline+':'+file]));
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  const parts=decodeURIComponent(url.pathname).split('/');const mode=parts[1];const file=parts.slice(2).join('/');
  const local=path.resolve(file);
  if(!local.startsWith(process.cwd()+path.sep)){res.writeHead(403).end();return;}
  try{const bytes=mode==='before'&&old.has(file)?old.get(file):fs.readFileSync(local);
    res.setHeader('Content-Type',types[path.extname(file).toLowerCase()]||'application/octet-stream');res.end(bytes);
  }catch{res.writeHead(404).end();}
});
// Footer dimensions are intentionally verified by verify-footer-symbol.cjs.
// Keep this comparison focused on unchanged header/main content and media.
const layout=()=>({width:document.documentElement.scrollWidth,
  nodes:[...document.querySelectorAll('header,main,main section,main .grid,main .work,main h1,main h2,main h3,main p,main .animation-subtitle,.video-container,.xen-latest-play,.xen-latest-title')].filter(e=>!e.closest('.animation-page .work[hidden], #latest-videos[hidden]')).map(e=>{
    const r=e.getBoundingClientRect(),viewportCoordinates=getComputedStyle(e).position==='fixed'||!e.getClientRects().length;
    // A navigation-only ID on the existing heading does not change its layout.
    const id=e.matches('h3#breathing-architecture')?'':e.id;
    return [e.matches('.animation-subtitle')?'subtitle':e.tagName,id,r.x+(viewportCoordinates?0:scrollX),r.y+(viewportCoordinates?0:scrollY),r.width,r.height].map(v=>typeof v==='number'?Math.round(v*100)/100:v);
  })});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  fs.mkdirSync('cinema-qa',{recursive:true});const results=[];
  for(const [engine,type] of Object.entries({chromium,webkit})){
    const browser=await type.launch({headless:true});
    try{for(const width of [390,430,1440])for(const [name,count] of Object.entries(pages)){
      const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
      await context.route('**/*',route=>{
        if(route.request().url().startsWith(origin))return route.continue();
        if(route.request().resourceType()==='image')return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#222"/></svg>'});
        if(route.request().resourceType()==='document')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Test media fixture</title>'});
        return route.abort();
      });
      const shots={};let target;
      // MUSIC intentionally changes player visibility and page height; check its current playback geometry below.
      for(const mode of (name==='sound'?['after']:['before','after'])){
        const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
        await page.goto(origin+'/'+mode+'/'+name+'.html',{waitUntil:'networkidle'});
        if(name==='creator')await page.locator('#latest-videos').waitFor();
        if(name==='apparel')await page.locator('.base-product').nth(5).waitFor();
        for(const img of await page.locator('main img').all()){
          if(await img.isVisible())await img.scrollIntoViewIfNeeded();
        }
        // The requested specialist-channel section adds height below LATEST VIDEOS.
        // The requested discovery entrance also adds height at the end of main.
        // These additions are covered by verify-creator-channels.cjs / verify-discovery.cjs.
        // Remove only that addition here to keep the original-page comparison strict.
        if(name==='creator')await page.locator('#youtube-channels, .xen-discovery-entry').evaluateAll(es=>es.forEach(e=>e.remove()));
        await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(150);
        // Compare the surrounding grid separately from the two additions and shortened MV.
        const changedWorks = page.locator('#shirowashi-sento, #shirowashi-oyasumi-line, #sora-ni-tokeru-mv, #tochu-no-mamade-mv');
        if(name==='animation'){
          await changedWorks.evaluateAll(works => {
            for (const work of works) { work.hidden = true; work.style.display = 'none'; }
          });
        }
        // Compare the surrounding layout independently of the changing latest-video selection.
        const latestSection=page.locator('#latest-videos');
        if(name==='creator')await latestSection.evaluate(el=>{el.hidden=true;});
        shots[mode]=await page.evaluate(layout);
        if(name==='creator')await latestSection.evaluate(el=>{el.hidden=false;});
        if(name==='animation'){
          await changedWorks.evaluateAll(works => {
            for (const work of works) { work.hidden = false; work.style.removeProperty('display'); }
          });
        }
        assert.equal(shots[mode].width<=width,true,name+' overflow');
        assert.deepEqual(errors,[],name+' script errors');
        if(mode==='after')target=page;else await page.close();
      }
      if(name!=='sound')assert.deepEqual(shots.after,shots.before,engine+' '+width+' '+name+' outside layout');
      const covers=target.locator(name==='creator'?'.xen-latest-play':'.xen-cinema-cover');
      assert.equal(await covers.count(),count);assert.equal(await target.locator('.xen-cinema-icon').count(),count);
      assert.equal(await target.locator('iframe[src*="youtube"]').count(),0);
      if(name==='sound'){
        assert.equal(await target.locator('button.xen-cinema-cover').count(),6);
        assert.equal(await target.locator('#sora-ni-tokeru a.xen-cinema-cover').getAttribute('href'),'https://www.youtube.com/watch?v=zjyORw8Bz4k');
        await target.locator('.music-player-drawer[data-service="youtube"] > summary').first().click();
        shots.after=await target.evaluate(layout);
      }
      if(name==='animation'){
        const works = target.locator('main .work');
        assert.equal(await works.count(),count);
        const ids = await works.evaluateAll(cards => cards.map(card => card.id));
        assert.deepEqual(ids.slice(0,3),['shirowashi-oyasumi-line','sora-ni-tokeru-mv','tochu-no-mamade-mv']);
        assert.equal((await target.locator('#tochu-no-mamade-mv h3').textContent()).trim(),'途中のままで｜オリジナルMV');
        for (const work of await works.all()) {
          const description = work.locator('p.animation-description');
          assert.equal(await description.count(),1);
          const length = Array.from((await description.textContent()).trim()).length;
          const minimum = (await work.getAttribute('id')) === 'shirowashi-oyasumi-line' ? 40 : 80;
          assert(length >= minimum && length <= 120, 'Unexpected description length: ' + length);
        }
        for (const {id,video,title} of newAnimations) {
          const work = target.locator('#' + id);
          assert.equal((await work.locator('h3').textContent()).trim(),title);
          assert.equal(await work.locator('a.video-source').getAttribute('href'),'https://youtu.be/' + video);
          assert((await work.locator('.xen-cinema-cover img').getAttribute('src')).includes('/vi/' + video + '/'));
        }
        shots.after=await target.evaluate(layout);
        assert(shots.after.width <= width, 'Animation cards overflow');
      }
      const playable=name==='creator'?target.locator('button.xen-latest-play'):target.locator('button.xen-cinema-cover');
      if(name==='creator'){
        const memberLinks=target.locator('a.xen-latest-play');
        const members=latestVideos.items.filter(v=>v.membersOnly===true);
        assert.deepEqual(await memberLinks.evaluateAll(links=>links.map(a=>a.href)),members.map(v=>v.url));
        for(const link of await memberLinks.all())assert.match(await link.getAttribute('aria-label'),/メンバー限定/);
      }
      const bounds=await playable.first().boundingBox();
      await playable.first().press('Enter');
      const frame=target.locator('iframe[src*="youtube"]');assert.equal(await frame.count(),1);
      const url=new URL(await frame.getAttribute('src'));
      assert.equal(url.searchParams.get('autoplay'),'1');assert.equal(url.searchParams.has('mute'),false);
      if(name!=='creator'){
        const r=await frame.boundingBox();assert.equal(r.width,bounds.width);assert.equal(r.height,bounds.height);
        if(name==='animation'){
          assert.equal(url.pathname,'/embed/' + newAnimations[0].video);
          const mv = target.locator('#sora-ni-tokeru-mv');
          await mv.locator('button.xen-cinema-cover').click();
          const mvURL = new URL(await mv.locator('.video-container iframe').getAttribute('src'));
          assert.equal(mvURL.pathname,'/embed/' + newAnimations[1].video);
          assert.equal(mvURL.searchParams.get('autoplay'),'1');
        }
        await target.evaluate(()=>scrollTo(0,0));
        assert.deepEqual(await target.evaluate(layout),shots.after,'playback preserves outside layout');
      }else{
        await target.getByRole('button',{name:'閉じる ×'}).click();await frame.waitFor({state:'detached'});
        await playable.last().press('Space');assert.equal(await frame.count(),1);
      }
      results.push({engine,width,page:name,videos:count,layoutIdentical:true,keyboardActivation:true,playback:'iframe request only; media mocked'});
      fs.writeFileSync('cinema-qa/results.json',JSON.stringify(results,null,2));
      console.log(engine,width,name,'layout identical');
      await context.close();
    }}finally{await browser.close();}
  }
  fs.writeFileSync('cinema-qa/results.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results));
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
