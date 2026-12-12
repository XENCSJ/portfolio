/* MUSIC reader regression coverage; CI runs Chromium and WebKit against all eight releases. */
const {chromium, webkit}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const out='music-reader-qa';fs.mkdirSync(out,{recursive:true});
const profiles=[[1920,1080],[1440,900],[1280,800],[1024,768],[768,1024],[375,667],[390,844],[430,932],[375,568],[320,480],[844,390]];
const results=[],source=fs.readFileSync('sound.html','utf8');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'};
const server=http.createServer((req,res)=>{
 const file=path.join(process.cwd(),decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!file.startsWith(process.cwd()+path.sep)){res.writeHead(403).end();return;}
 fs.readFile(file,(e,data)=>{if(e){res.writeHead(404).end();return;}res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(data);});
});
async function squares(locator){
 const values=await locator.evaluateAll(els=>els.map(el=>{const s=getComputedStyle(el);return {width:parseFloat(s.width),height:parseFloat(s.height),fit:s.objectFit,position:s.objectPosition,src:el.getAttribute('src')};}));
 for(const v of values){assert(v.width>0&&Math.abs(v.width-v.height)<.6,JSON.stringify(v));if(v.src){assert.equal(v.fit,'cover');assert.equal(v.position,'50% 50%');}}
 return values;
}
async function shot(page,name){await page.screenshot({path:`${out}/${name}.jpg`,type:'jpeg',quality:88});}
// Regression contract: both languages and CLOSE remain stationary while only text moves.
async function fixedPanel(page, selector, wheelSupported=true) {
 const panel=page.locator(selector);
 const state=()=>page.locator('#music-reader').evaluate(d=>{
  const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};
  const p=d.querySelector('.music-reader-panel:not([hidden])');
  return {dialog:rect(d),labels:[...d.querySelectorAll('.music-reader-tabs,.music-reader-heading,.music-reader-close')].map(rect),
   background:rect(document.querySelector('main')),pageY:scrollY,body:getComputedStyle(document.body).position,
   overflow:getComputedStyle(p).overflowY,min:getComputedStyle(p).minHeight,
   panel:rect(p),end:p.scrollTop+p.clientHeight,total:p.scrollHeight,scroll:p.scrollTop,
   touch:getComputedStyle(p).touchAction,chain:getComputedStyle(p).overscrollBehaviorY,
   viewport:{width:innerWidth,height:innerHeight}};
 });
 const before=await state();
 assert.equal(before.body,'fixed');assert.equal(before.overflow,'auto');assert.equal(before.min,'0px');
 assert.equal(before.touch,'pan-y');assert.equal(before.chain,'contain');
 assert(before.dialog.y>=-1&&before.dialog.y+before.dialog.height<=before.viewport.height+1);
 assert(before.dialog.x>=-1&&before.dialog.x+before.dialog.width<=before.viewport.width+1);
 assert(before.panel.height>=100,'Reader must retain a usable text area');
 for(const box of before.labels)assert(box.y>=-1&&box.y+box.height<=before.viewport.height+1,'Fixed controls must fit in viewport');
 await panel.evaluate(e=>{e.scrollTop=e.scrollHeight;});
 const after=await state();
 assert.deepEqual(after.labels,before.labels,'Bilingual headings and close must not move');
 assert.deepEqual(after.dialog,before.dialog);assert.deepEqual(after.background,before.background);
 assert.equal(after.pageY,before.pageY);assert(after.end>=after.total-2,'Final line is reachable');
 if(after.total>before.panel.height+2)assert(after.scroll>0,'Long text must actually scroll');
 // Playwright mobile WebKit has no mouse-wheel API. DOM scrolling above still
 // checks the exact bottom/heading/background geometry; End exercises its focused panel.
 if(wheelSupported){const box=await panel.boundingBox();await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.wheel(0,700);}
 else await panel.press('End');
 await page.waitForTimeout(120);
 const chained=await state();assert.equal(chained.pageY,before.pageY);assert.deepEqual(chained.background,before.background);
 assert.deepEqual(chained.labels,before.labels,'Overscroll must not move the fixed controls');
 assert(await page.locator('.music-reader-close').isVisible());
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base=process.env.MUSIC_BASE_URL||`http://127.0.0.1:${server.address().port}`;
 if(process.env.MUSIC_WAIT_FOR_DEPLOY==='true'){
  const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
  let ready=false;
  for(let attempt=0;attempt<30;attempt++){
   try{for(const f of ['sound.html','xen-music-reader.css','xen-music-reader.js']){
    const r=await fetch(base+'/'+f+'?reader-qa='+Date.now(),{signal:AbortSignal.timeout(20000)});
    assert(r.ok);assert.equal(hash(Buffer.from(await r.arrayBuffer())),hash(fs.readFileSync(f)),f);
   }ready=true;break;}catch(e){console.log('Waiting for Pages:',e.message.split('\n')[0]);await new Promise(r=>setTimeout(r,10000));}
  }
  assert(ready,'Published MUSIC files do not match the tested commit');
  console.log('PUBLICATION VERIFIED: sound.html and both reader assets match this commit');
 }

 for(const [engineName,engine] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await engine.launch();
  for(const [width,height] of profiles){
   const context=await browser.newContext({viewport:{width,height},isMobile:width<701,hasTouch:width<701,deviceScaleFactor:1});
   context.setDefaultTimeout(15000);
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   // Avoid third-party playback/analytics during deterministic UI checks; URLs and nodes are checked separately.
   await page.route(/googletagmanager|google-analytics|open\.spotify\.com\/embed|youtube-nocookie|i\.ytimg\.com|youtube\.com\/(iframe_api|s\/player)/,r=>r.abort());
   const label=`${engineName}-${width}x${height}`;
   try{
    await page.goto(base+'/sound.html',{waitUntil:'domcontentloaded'});
    await page.locator('.music-reader-open').first().waitFor();
    const originals=await page.locator('.sound-release-card').evaluateAll(cards=>cards.map(c=>({id:c.id,title:c.querySelector('h3').textContent,about:c.querySelector('.song-description')?.innerHTML,lyrics:c.querySelector('.sound-song-lyrics')?.innerHTML,cover:c.querySelector('.sound-song-cover').getAttribute('src')})));
    assert.equal(originals.length,8);assert.equal(await page.locator('.sound-slide').count(),8);assert.equal(await page.locator('.sound-category-drawer').count(),3);
    const rows=await page.locator('.sound-release-card > .music-services').evaluateAll(rows=>rows.map(row=>[...row.children].map(li=>({key:li.firstElementChild.dataset.service,name:li.querySelector('.music-service-name').textContent,href:li.firstElementChild.getAttribute('href'),status:li.querySelector('.music-service-status').textContent}))));
    for(const [index,row] of rows.entries()){assert.deepEqual(row.map(x=>x.name),['Spotify','Apple Music','YouTube','LINE MUSIC','YouTube Music']);for(const x of row)assert.equal(x.status,x.href?'配信中 ↗':'準備中');}
    assert.deepEqual(rows.map(r=>r.filter(x=>x.href).length),[5,0,0,1,4,5,1,4]);
    await page.locator('.sound-song-cover,.sound-slide img,.sound-service-logo img').evaluateAll(imgs=>Promise.all(imgs.map(img=>{img.loading='eager';return Promise.race([img.decode(),new Promise((_,reject)=>setTimeout(()=>reject(new Error('Image decode timeout: '+img.src)),15000))]);})));
    await squares(page.locator('.sound-release-card .sound-cover-frame'));
    await squares(page.locator('.sound-release-card .sound-song-cover'));
    await squares(page.locator('.sound-slide,.sound-slide-art,.sound-slide img'));
    const brands=await page.locator('.sound-service-logo img').evaluateAll(imgs=>imgs.map(img=>({src:img.getAttribute('src'),filter:getComputedStyle(img).filter,fit:getComputedStyle(img).objectFit,loaded:img.complete&&img.naturalWidth>0,width:img.clientWidth,height:img.clientHeight,nw:img.naturalWidth,nh:img.naturalHeight})));
    assert.equal(brands.length, JSON.parse(fs.readFileSync('music-platforms-inventory.json','utf8')).filter(service => service.href).length);assert.equal(await page.locator('.sound-service-logo svg').count(),0);
    // Compare pixel dimensions: clientWidth/clientHeight and SVG natural sizes are integer-rounded, especially in WebKit.
    for(const brand of brands){assert(brand.loaded);assert.equal(brand.filter,'none');assert.equal(brand.fit,'contain');assert(brand.width>0&&brand.height>0&&Math.abs(brand.height-brand.width*brand.nh/brand.nw)<=1.1,JSON.stringify(brand));}
    assert.equal(await page.locator('.sound-release-card > .music-services .music-service-icon').count(),40);
    assert(await page.locator('.sound-release-card > .music-services .music-service-icon').evaluateAll(icons=>icons.every(i=>getComputedStyle(i).color==='rgb(255, 255, 255)')));
    assert(await page.locator('.sound-slide').evaluateAll(els=>els.every(el=>getComputedStyle(el).backgroundColor==='rgba(0, 0, 0, 0)')));
    if([1440,390].includes(width)){
     await page.locator('.sound-showcase').scrollIntoViewIfNeeded();await shot(page,label+'-carousel');
     for(const id of ['hikari-no-arika','sora-ni-tokeru']){await page.locator('#'+id).scrollIntoViewIfNeeded();await shot(page,label+'-'+id+'-card');}
     await page.locator('#listen-download').scrollIntoViewIfNeeded();await shot(page,label+'-streaming');
     await page.locator('.sound-platform-group').last().scrollIntoViewIfNeeded();await shot(page,label+'-download');
    }

    assert.equal(await page.locator('.sound-media-accordion').count(),0);assert.equal(await page.locator('.music-playback').count(),6);
    assert.equal(await page.locator('.music-playback iframe[data-music-src*="spotify"]').count(),4);
    assert.equal(await page.locator('.music-player-drawer').count(),11);
    assert.equal(await page.locator('.music-player-drawer[open]').count(),0);
    assert.equal(await page.locator('.music-playback .video-container').count(),7);
    const sora = page.locator('#sora-ni-tokeru');
    const soraMV = 'https://www.youtube.com/watch?v=MW9e26T_niw';
    assert.equal(await sora.locator('.music-services [data-service="youtube"]').getAttribute('href'), soraMV);
    const soraDrawers = sora.locator('.music-player-drawer');
    assert.deepEqual(await soraDrawers.evaluateAll(drawers => drawers.map(drawer => [
      drawer.dataset.service, drawer.querySelector('summary').id, drawer.querySelector('summary').textContent.trim()
    ])), [
      ['spotify','sora-ni-tokeru-spotify-toggle','Spotifyで聴く'],
      ['youtube','sora-ni-tokeru-youtube-toggle','YouTubeで視聴'],
      ['youtube','sora-ni-tokeru-members-toggle','YouTube(メンバー限定)で視聴']
    ]);
    const memberURL = 'https://www.youtube.com/watch?v=zjyORw8Bz4k';
    for (const drawer of await soraDrawers.all()) {
      const toggle = drawer.locator('summary');
      const panel = drawer.locator('.music-player-panel');
      assert.equal(await toggle.getAttribute('aria-controls'),await panel.getAttribute('id'));
      await toggle.click();
      await panel.waitFor({state:'visible'});
      assert.equal(await toggle.getAttribute('aria-expanded'),'true');
      assert.equal(await panel.locator('iframe').count(),0);
      if (await drawer.getAttribute('data-service') === 'spotify') {
        assert.match(await panel.innerText(),/準備中/);
        assert.equal(await panel.locator('a').count(),0);
      } else if (await toggle.getAttribute('id') === 'sora-ni-tokeru-youtube-toggle') {
        assert.equal(await panel.locator('a.video-source').getAttribute('href'),soraMV);
        await panel.locator('button.xen-cinema-cover').click();
        const src = new URL(await panel.locator('iframe').getAttribute('src'));
        assert.equal(src.pathname,'/embed/MW9e26T_niw');
        assert.equal(src.searchParams.get('autoplay'),'1');
      } else {
        for (const selector of ['a.xen-cinema-cover','a.video-source']) {
          const link = panel.locator(selector);
          assert.equal(await link.getAttribute('href'),memberURL);
          assert.equal(await link.getAttribute('target'),'_blank');
        }
      }
      await toggle.click();
      await panel.waitFor({state:'hidden'});
      assert.equal(await toggle.getAttribute('aria-expanded'),'false');
      assert.equal(await panel.locator('iframe').count(),0);
    }
    const mvCard = page.locator('#tochu-no-mamade');
    assert.equal(await mvCard.locator('.music-playback .video-source').getAttribute('href'), 'https://youtu.be/VkJ_Zfj7FVg');
    assert.equal(await mvCard.locator('a[href*="big-up.style"]').count(),0);
    assert.equal(await mvCard.getAttribute('data-release-source-url'),'https://big-up.style/kdZJlANk78');
    const tochuLinks={"spotify":"https://open.spotify.com/album/2alq6ooFW9pkIDJ47UkbCI","appleMusic":"https://music.apple.com/jp/album/%E9%80%94%E4%B8%AD%E3%81%AE%E3%81%BE%E3%81%BE%E3%81%A7-single/6839118082","youtube":"https://youtu.be/VkJ_Zfj7FVg","lineMusic":"https://music.line.me/webapp/album/mb000000000604c79b","youtubeMusic":"https://music.youtube.com/watch?v=1kSBUA2Ffjs"};
    for(const [service,url] of Object.entries(tochuLinks))assert.equal(await mvCard.locator('.music-services [data-service="'+service+'"]').getAttribute('href'),url);
    assert.equal(await mvCard.locator('.music-services [data-service="youtubeMusic"]').getAttribute('aria-disabled'),null);
    const tochuPlayer=mvCard.locator('.music-player-drawer[data-service="spotify"]');
    assert.equal(await tochuPlayer.count(),1);
    const tochuFrame=tochuPlayer.locator('iframe');
    assert.equal(await tochuFrame.getAttribute('data-music-src'),'https://open.spotify.com/embed/album/2alq6ooFW9pkIDJ47UkbCI?utm_source=generator&si=7e036550719344b4');
    await tochuPlayer.locator('summary').click();
    assert.equal(await tochuFrame.getAttribute('src'),await tochuFrame.getAttribute('data-music-src'));
    assert.equal(await tochuFrame.getAttribute('height'),'152');
    await tochuPlayer.locator('summary').click();
    assert.equal(await tochuFrame.getAttribute('src'),null);
    assert.equal(await mvCard.locator('.music-services [data-service="youtube"]').getAttribute('href'), await mvCard.locator('.music-playback .video-source').getAttribute('href'));
    assert.equal(await page.locator('.music-genre-videos .video-container').count(),0);
    assert.equal(await page.locator('#blue-sleep .video-container').count(),2);
    assert.equal(await page.locator('.music-reader-open').count(),4);
    await page.locator('.sound-release-card > .music-services img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));
    await page.locator('.music-playback,.music-genre-videos').evaluateAll(els=>{
     window.__musicPlaybackNodes=els.flatMap(el=>[el,...el.querySelectorAll('iframe,template,.video-container')]).map(node=>({node,parent:node.parentNode,source:node.getAttribute('src')}));
    });
    for(const original of originals){
     const card=page.locator('#'+original.id),open=card.locator('.music-reader-open');
     if(!original.about&&!original.lyrics){assert.equal(await open.count(),0);continue;}
     await open.scrollIntoViewIfNeeded();await page.waitForTimeout(350);const pageY=await page.evaluate(()=>scrollY);
     const originalBodyStyle=await page.locator('body').getAttribute('style');
     await open.click();const dialog=page.locator('#music-reader');await dialog.waitFor({state:'visible'});
     assert.equal(await page.locator('#music-reader-title').textContent(),original.title);
     await page.locator('.music-reader-cover').evaluate(img=>img.decode());
     assert.equal(await page.locator('.music-reader-cover').getAttribute('src'),original.cover);
     assert.equal(await page.locator('#music-about-panel .song-description').innerHTML(),original.about);
     assert.equal(await dialog.locator('iframe,template,details,.music-playback').count(),0);
     assert.equal(await dialog.getByText('楽曲解説は未掲載です。',{exact:true}).count(),0);
     assert(await page.evaluate(()=>window.__musicPlaybackNodes.every(({node,parent,source})=>node.isConnected&&node.parentNode===parent&&node.getAttribute('src')===source)),'reader must not relocate or replace any player');
     await fixedPanel(page,'#music-about-panel',engineName!=='webkit'||width>=701);
     await squares(page.locator('.music-reader-cover'));
     const before=await page.locator('.music-reader-cover').boundingBox();
     const geometry=await dialog.evaluate(d=>{const p=d.querySelector('#music-about-panel'),a=p.querySelector('.song-description');return {overflow:d.scrollWidth>d.clientWidth+1,pageOverflow:document.documentElement.scrollWidth>innerWidth+1,panel:p.clientHeight,bottom:p.getBoundingClientRect().bottom,end:d.getBoundingClientRect().bottom,font:getComputedStyle(a).fontSize,line:getComputedStyle(a).lineHeight};});
     assert(!geometry.overflow&&!geometry.pageOverflow,JSON.stringify(geometry));assert(geometry.panel>=100,`${label}: ${geometry.panel}px reading area`);assert(geometry.bottom<=geometry.end+1);assert.equal(geometry.font,'14px');assert(Math.abs(parseFloat(geometry.line)-28)<.01);
     await page.locator('#music-lyrics-tab').click();assert.equal(await page.locator('#music-lyrics-panel .sound-song-lyrics').innerHTML(),original.lyrics);
     assert(await page.locator('#music-lyrics-panel .sound-lyric-section p').evaluateAll(es=>es.every(e=>getComputedStyle(e).textAlign==='center')));
     if(width>=1280){const firstVerse=await page.locator('#music-lyrics-panel .sound-lyric-section p').first().evaluate(p=>({height:p.getBoundingClientRect().height,line:parseFloat(getComputedStyle(p).lineHeight),lines:p.querySelectorAll('br').length+1}));assert(Math.abs(firstVerse.height-firstVerse.line*firstVerse.lines)<2,'authored lyric breaks must render once');}
     if(original.id==='tochu-no-mamade') assert.match(await page.locator('#music-lyrics-panel').innerText(), /未来も何も知らなくて/);
     await fixedPanel(page,'#music-lyrics-panel',engineName!=='webkit'||width>=701);
     assert.deepEqual(await page.locator('.music-reader-cover').boundingBox(),before);
     const extent=await page.locator('#music-lyrics-panel').evaluate(el=>({end:el.scrollTop+el.clientHeight,total:el.scrollHeight,overflow:el.scrollWidth>el.clientWidth+1}));assert(!extent.overflow);assert(extent.end>=extent.total-2);
     await page.locator('#music-lyrics-tab').focus();await page.keyboard.press('ArrowLeft');assert.equal(await page.locator('#music-about-tab').getAttribute('aria-selected'),'true');
     await page.keyboard.press('End');assert.equal(await page.locator('#music-lyrics-tab').getAttribute('aria-selected'),'true');await page.keyboard.press('Home');
     if(['hikari-no-arika','sora-ni-tokeru'].includes(original.id)&&[1440,390,375].includes(width)){
      await shot(page,label+'-'+original.id+'-about');await page.locator('#music-lyrics-tab').click();await page.locator('#music-lyrics-panel').evaluate(el=>el.scrollTop=0);await shot(page,label+'-'+original.id+'-lyrics');
     }
     if(width===390&&original.id==='tochu-no-mamade'){
      await page.locator('#music-lyrics-tab').click();
      await page.setViewportSize({width:844,height:390});await fixedPanel(page,'#music-lyrics-panel',engineName!=='webkit'||width>=701);
      await page.setViewportSize({width,height});await fixedPanel(page,'#music-lyrics-panel',engineName!=='webkit'||width>=701);
     }
     if(original.id==='hikari-no-arika')await page.locator('.music-reader-close').click();
     else await page.keyboard.press('Escape');
     await dialog.waitFor({state:'hidden'});
     await page.waitForFunction(id=>document.querySelector('#'+id+' .music-reader-open').getAttribute('aria-expanded')==='false',original.id);
     assert(await open.evaluate(el=>document.activeElement===el));
     assert(Math.abs(await page.evaluate(()=>scrollY)-pageY)<=1,'Close must restore the original page position');
     assert.equal((await page.locator('body').getAttribute('style'))||'',originalBodyStyle||'');
     assert.equal(await card.locator('.song-description').innerHTML(),original.about);assert.equal(await card.locator('.sound-song-lyrics').innerHTML(),original.lyrics);
    }
    await page.locator('.sound-category-drawer').first().locator('summary').click();await page.locator('.sound-category-links a').first().click();await page.waitForFunction(()=>document.activeElement?.id==='tochu-no-mamade');assert(page.url().endsWith('#tochu-no-mamade'));assert.equal(await page.locator('#music-reader').isVisible(),false);assert(await page.locator('.sound-category-drawer').first().evaluate(el=>el.open));
    await page.locator('.sound-category-drawer').first().locator('summary').click();
    const stage=page.locator('.sound-showcase-stage');await stage.scrollIntoViewIfNeeded();const previous=await stage.getAttribute('data-active-release');await page.locator('.sound-slide[data-position="next"]').click();assert.notEqual(await stage.getAttribute('data-active-release'),previous);
    const afterTap=await stage.getAttribute('data-active-release');
    await stage.dispatchEvent('pointerdown',{pointerId:1,pointerType:'touch',isPrimary:true,button:0,clientX:260,clientY:150});
    await stage.dispatchEvent('pointerup',{pointerId:1,pointerType:'touch',isPrimary:true,button:0,clientX:100,clientY:152});
    assert.notEqual(await stage.getAttribute('data-active-release'),afterTap);
    if(width===1440){
     await page.locator('h1').click();await page.mouse.move(0,0);
     const beforeAuto=await stage.getAttribute('data-active-release');
     await page.waitForFunction(id=>document.querySelector('.sound-showcase-stage').dataset.activeRelease!==id,beforeAuto,{timeout:8000});
    }
    const ids=await page.locator('[id]').evaluateAll(els=>els.map(e=>e.id));assert.equal(new Set(ids).size,ids.length);
    assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1));
    if([1440,390].includes(width)){
     await page.locator('#nova-pulse').scrollIntoViewIfNeeded();await shot(page,label+'-playback');
    }
    // One-tap activation must mount the original video in its existing page section.
    await page.locator('#nova-pulse .music-player-drawer[data-service="youtube"] > summary').click();
    await page.locator('#nova-pulse .xen-cinema-cover').click();
    const frame=page.locator('#nova-pulse .video-container iframe');await frame.waitFor();assert((await frame.getAttribute('src')).includes('/TpUbm4xbmVc'));
    await page.locator('#nova-pulse .music-player-drawer[data-service="youtube"] > summary').click();
    await frame.waitFor({state:'detached'});
    assert.deepEqual(errors,[]);results.push({label,pass:true,releases:8});console.log('PASS',label);
   }catch(e){await shot(page,label+'-failure');results.push({label,pass:false,error:e.stack});console.error('FAIL',label,e);}
   await context.close();
  }
  // Edge cases for future releases: about-only, lyrics-only, whitespace and exact placeholders.
  for(const [name,about,lyrics,count] of [['about-only','<p>実際の楽曲解説。</p>','',1],['lyrics-only','', '<p>一行目<br>二行目</p>',1],['empty',' \n\t ','',0],['placeholder','<p>楽曲解説は未掲載です。</p>','<p>歌詞は未掲載です。</p>',0],['valid-word','<p>未掲載の手紙をテーマにした曲。</p>','',1]]){
   const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
   await page.route('**/sound.html',r=>r.fulfill({contentType:'text/html',body:source.replace(/(<article\b[^>]*id="tochu-no-mamade"[\s\S]*?<\/article>)/,card=>card.replace(/<div class="song-description">[\s\S]*?<\/div>/,`<div class="song-description">${about}</div>`).replace(/<div aria-label="途中のままで 歌詞全文" class="sound-song-lyrics">[\s\S]*?<\/div>/,`<div class="sound-song-lyrics">${lyrics}</div>`))}));
   const label=engineName+'-'+name;
   try{
    await page.goto(base+'/sound.html',{waitUntil:'domcontentloaded'});await page.locator('#tochu-no-mamade.music-reader-ready').waitFor();
    const button=page.locator('#tochu-no-mamade .music-reader-open');assert.equal(await button.count(),count);
    if(count){await button.click();assert.equal(await page.locator('#music-reader [role="tablist"]').count(),0);assert.equal(await page.locator('#music-reader .music-reader-panel').count(),1);assert.equal(await page.locator('#music-reader .music-reader-heading').count(),1);await fixedPanel(page,'#music-reader .music-reader-panel');await page.locator('.music-reader-close').click();}
    results.push({label,pass:true});console.log('PASS',label);
   }catch(e){results.push({label,pass:false,error:e.stack});console.error('FAIL',label,e);}await context.close();
  }
  await browser.close();
 }
 fs.writeFileSync(out+'/results.json',JSON.stringify(results,null,2));server.close();if(results.some(r=>!r.pass))process.exitCode=1;
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
