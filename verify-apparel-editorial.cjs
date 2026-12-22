// SHOP responsive and editorial evidence. No BASE API credentials or catalog writes.
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const assert=require('node:assert/strict');
const out=process.env.APPAREL_QA_DIR||'apparel-editorial-qa';
const expected=JSON.parse(fs.readFileSync('base-products.json','utf8'));
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.jpeg':'image/jpeg','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1);
  const file=path.resolve(name);
  if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type',mime[path.extname(name).toLowerCase()]||'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
// Independently derive the expected first 18 rows and the complete product set.
const localData=fs.readFileSync('xen-shop-v2-data.js','utf8');
const localProducts=JSON.parse(localData.slice(localData.indexOf('['),localData.indexOf('];')+1));
function newest(catalog=[]){
  const dates=new Map(localProducts.map(row=>[String(row.id),Date.parse(row.created_at)||0]));
  for(const row of catalog){
    const id=String(row.id);
    dates.set(id,Date.parse(row.created_at)||dates.get(id)||0);
  }
  return [...dates.keys()].sort((a,b)=>dates.get(b)-dates.get(a));
}
const firstPageSize=18;
const legacyProducts={'graphic-kyakka-shoko':'159175661','graphic-nichinichi-kore-kojitsu':'160077299','graphic-zenin-zenka':'162561554','graphic-state-of-mind':'163232279'};
const originalOrder=['159175661','167270162','156850693','94767782','157783299','156851036','160077299','157787639','73386875','167236524','156851056','163232279','156849283','162561554','167289456','lapis-lazuli-ring'];
const initialIds=newest(expected.catalog).slice(0,firstPageSize);
assert.deepEqual(localProducts.slice(0,originalOrder.length).map(p=>p.id),originalOrder);
const archivedImages={f475cac02654:'brand',bff9d975c1af:'logo-t'};
const discoveryAnchors=['466b57eb2367','f475cac02654','e5442beef419','bff9d975c1af','4eea912c464d','9d58b61e88de','fb2ecf6501cf','4ffdb61b71d6','e383897c2978'];
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  await new Promise(resolve=>server.listen(8766,'127.0.0.1',resolve));
  const base=process.env.APPAREL_PUBLIC_URL||'http://127.0.0.1:8766/';
  const browser=await chromium.launch({...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});
  const results=[];
  try{
    for(const width of [375,390,430,768,1440]){
      const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',hasTouch:width<650,isMobile:width<650});
      await context.route(/googletagmanager|google-analytics/,r=>r.abort());
      if(process.env.SHOP_IMAGE_CACHE)for(const item of expected.items)if(fs.existsSync(path.join(process.env.SHOP_IMAGE_CACHE,`${item.id}.jpg`)))await context.route(url=>url.href===item.image_url,r=>r.fulfill({path:path.join(process.env.SHOP_IMAGE_CACHE,`${item.id}.jpg`),contentType:'image/jpeg'}));
      const page=await context.newPage();
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.goto(base+'apparel.html',{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>document.body.dataset.feed==='ready');
      assert.equal(await page.locator('body').getAttribute('data-feed-updated-at'),expected.updated_at,'Use the exact published BASE timestamp');
      assert.equal(await page.locator('#feed-notice:visible').count(),0,'No BASE update banner in the storefront');
      const cards=page.locator('#cards .card');
      await cards.nth(firstPageSize-1).waitFor();
      assert.equal(await cards.count(),firstPageSize);
      assert.deepEqual(await cards.locator('.select').evaluateAll(nodes=>nodes.map(n=>n.dataset.open)),initialIds,'Show the newest 18 products');
      assert.equal(await page.locator('.statement:visible').count(),0,'No separate brand section between catalog and films');
      assert.equal(await page.locator('#cards img[src*="-look-back."],#cards img[src*="-look-front."]').count(),0,'Remove the eight outdoor shots from covers and hover previews');
      const first=await cards.first().locator('.select').getAttribute('data-open');
      const compactCols=await page.locator('#cards').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
      const layout=await page.evaluate(()=>{
        const hero=document.querySelector('#items').getBoundingClientRect();
        const films=document.querySelector('#films').getBoundingClientRect();
        const media=document.querySelector('#media').getBoundingClientRect();
        const foot=document.querySelector('footer').getBoundingClientRect();
        return {overflow:document.documentElement.scrollWidth>innerWidth+1,sequence:hero.bottom<=films.top&&films.bottom<=media.top&&media.bottom<=foot.top};
      });
      assert.ok(!layout.overflow&&layout.sequence);
      assert.equal(compactCols,3);
      const counts=[];
      for(const category of ['graphic','character','jewelry','logo','all']){
        const filter=page.locator(`[data-category="${category}"]`);
        await filter.click();
        assert.equal(await filter.getAttribute('aria-pressed'),'true');
        const shown=await cards.locator('.select').evaluateAll(nodes=>nodes.map(n=>n.dataset.open));
        counts.push(shown.length);
        if(category==='all')assert.deepEqual(shown,initialIds);
        else for(const item of localProducts.filter(row=>row.category===category))assert.ok(shown.includes(item.id),category+' '+item.id);
        if(category!=='all')assert.ok(await cards.evaluateAll((nodes,value)=>nodes.every(node=>node.classList.contains(value)),category));
      }
      await page.locator('[data-view="normal"]').click();
      const normalCols=await page.locator('#cards').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
      assert.equal(normalCols,2);
      await page.locator('[data-view="compact"]').click();
      assert.equal(await page.locator('#cards').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),compactCols);
      for(const value of ['low','high']){
        await page.locator('#order').selectOption(value);
        const prices=(await cards.locator('.price').allTextContents()).map(value=>value.startsWith('¥')?Number(value.replace(/[^0-9]/g,'')):null);
        const numeric=prices.filter(Number.isFinite);
        assert.deepEqual(numeric,[...numeric].sort((a,b)=>value==='low'?a-b:b-a));
        assert.deepEqual(prices,[...numeric,...prices.filter(value=>value===null)],'Unknown prices sort after numeric prices');
      }
      await page.locator('#order').selectOption('pick');
      assert.deepEqual((await cards.locator('.select').evaluateAll(els=>els.map(el=>el.dataset.open))).slice(0,originalOrder.length),originalOrder);
      await page.locator('#order').selectOption('new');
      assert.equal(await cards.first().locator('.select').getAttribute('data-open'),first);
      const saved=page.locator('#saved');
      const heart=cards.first().locator('.favorite');
      await heart.click();
      assert.equal(await heart.getAttribute('aria-pressed'),'true');
      await saved.click();
      assert.equal(await cards.count(),1);
      assert.equal(await cards.first().locator('.select').getAttribute('data-open'),first);
      await saved.click();
      assert.equal(await cards.count(),firstPageSize);
      await page.reload({waitUntil:'domcontentloaded'});
      await cards.nth(firstPageSize-1).waitFor();
      assert.equal(await cards.first().locator('.favorite').getAttribute('aria-pressed'),'true','Favorites survive reload');
      await cards.first().locator('.favorite').click();
      await saved.click();
      assert.equal(await page.locator('#empty').isVisible(),true);
      await page.locator('#empty button').click();
      assert.equal(await cards.count(),firstPageSize);
      for(const image of await cards.locator('img.first').all()){
        await image.scrollIntoViewIfNeeded();
        await image.evaluate(img=>img.decode());
      }
      const geometry=await cards.evaluateAll(nodes=>nodes.map(card=>{
        const visual=card.querySelector('.frame').getBoundingClientRect();
        const name=card.querySelector('.name').getBoundingClientRect();
        const control=card.querySelector('.select').getBoundingClientRect();
        return {square:Math.abs(visual.width-visual.height)<2,belowImage:name.top>=visual.bottom-1,clickable:control.width>=44&&control.height>=44,overflow:card.scrollWidth>card.clientWidth+1};
      }));
      assert.ok(geometry.every(value=>value.square&&value.belowImage&&value.clickable&&!value.overflow));
      const openCard=page.locator('#base-product-159175661 .select');
      await openCard.click();
      await page.locator('#item[open]').waitFor();
      const gallery=page.locator('#slides .slide');
      assert.ok(await gallery.count()>1,'The detail view preserves product gallery imagery');
      await page.locator('#forward').click();
      assert.match(await page.locator('#fraction').innerText(),/^02\s*\//);
      await page.locator('#prev').click();
      assert.match(await page.locator('#fraction').innerText(),/^01\s*\//);
      await page.screenshot({path:`${out}/detail-${width}.jpg`,type:'jpeg',quality:92});
      await page.keyboard.press('Escape');
      await page.locator('#item:not([open])').waitFor({state:'attached'});
      const mediaAliases={'e5442beef419':'94767782','4eea912c464d':'94767782','9d58b61e88de':'73386875'};
      for(const anchor of discoveryAnchors.filter(id=>!mediaAliases[id]&&!archivedImages[id]))assert.equal(await page.locator('#discovery-work-'+anchor).count(),1,'Preserve Discover SHOP media anchor '+anchor);
      const ids=['OvsxT_ngrWg','PQs_Ii2_hI8','yBNfm0PbP4Y'];
      const embeds=await page.locator('template[data-xen-youtube]').evaluateAll(nodes=>nodes.map(n=>new URL(n.content.querySelector('iframe').src).pathname.split('/').pop()));
      const external=await page.locator('#films a[href]').evaluateAll(links=>links.map(a=>{
        const url=new URL(a.href);return url.hostname==='youtu.be'?url.pathname.slice(1):url.hostname.endsWith('youtube.com')?url.searchParams.get('v'):null;
      }).filter(Boolean));
      assert.deepEqual([...new Set([...external,...embeds])].sort(),ids.sort());
      assert.equal(await page.locator('iframe[src*="youtube"]').count(),0);
      assert.equal(await page.locator('#media img').count(),2);
      for(const img of await page.locator('#films img,#media img').all()){
        await img.scrollIntoViewIfNeeded();
        await img.evaluate(i=>i.decode());
      }
      // Load third-party media only after a gesture, with the iframe removed on close.
      await context.route('https://www.youtube-nocookie.com/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Media fixture</title>'}));
      assert.equal(await page.locator('[data-film]').count(),3);
      for(const id of ids){
        await page.locator('[data-film="'+id+'"]').click();
        const player=page.locator('#film-player[open]');
        await player.waitFor();
        const frame=player.locator('iframe');
        assert.equal(await frame.count(),1);
        const url=new URL(await frame.getAttribute('src'));
        assert.equal(url.hostname,'www.youtube-nocookie.com');
        assert.equal(url.pathname,'/embed/'+id);
        assert.equal(url.searchParams.get('autoplay'),'1');
        await player.locator('.quit').click();
        await page.waitForFunction(()=>!document.querySelector('#film-player iframe'));
      }
      await page.locator('#hamburger').click();
      await page.locator('#xen-drawer[open]').waitFor({state:'visible'});
      assert.equal(await page.locator('#xen-menu a[aria-current="page"]').getAttribute('href'),'./apparel.html');
      await page.keyboard.press('Escape');
      await page.locator('#xen-drawer[open]').waitFor({state:'hidden'});
      await page.evaluate(()=>scrollTo(0,0));
      await page.screenshot({path:`${out}/top-${width}.jpg`,type:'jpeg',quality:92});
      await page.locator('#items').screenshot({path:`${out}/catalog-${width}.jpg`,type:'jpeg',quality:92});
      await page.screenshot({path:`${out}/after-${width}-full.jpg`,fullPage:true,type:'jpeg',quality:85});
      if(Array.isArray(expected.catalog)){
        const union=newest(expected.catalog);
        if(union.length>originalOrder.length){
          await page.locator('#load-more').click();
          await cards.nth(union.length-1).waitFor();
          const idsAfter=await cards.locator('[data-open]').evaluateAll(nodes=>nodes.map(n=>n.dataset.open));
          assert.deepEqual(idsAfter.slice(0,initialIds.length),initialIds,'Featured order after expansion');
          assert.deepEqual([...idsAfter].sort(),union.sort(),'All distinct product IDs appear after loading more');
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
          await page.reload({waitUntil:'domcontentloaded'});
          await page.waitForFunction(()=>document.body.dataset.feed==='ready');
        }
      }
      if(width===390){
        // Old DISCOVER links should still open their own photograph directly.
        for(const [hash,key] of Object.entries(archivedImages)){
          await page.goto(base+'apparel.html#discovery-work-'+hash,{waitUntil:'domcontentloaded'});
          const photo=page.locator('#lightbox[open] img');
          await photo.waitFor();
          await photo.evaluate(img=>img.decode());
          assert.equal(await photo.evaluate(img=>new URL(img.src).pathname.split('/').pop()),'xen-shop26-'+key+'.webp');
          await page.locator('#lightbox .quit').click();
        }
        for(const [hash,id] of Object.entries(mediaAliases)){
          await page.goto(base+'apparel.html#discovery-work-'+hash,{waitUntil:'domcontentloaded'});
          await page.locator('#item[open]').waitFor();
          assert.equal(await page.locator('#buy').evaluate(a=>a.href),'https://xen.official.ec/items/'+id);
          await page.locator('#item .quit').click();
        }
        for(const [hash,id] of Object.entries(legacyProducts)){
          await page.goto(base+'apparel.html#'+hash,{waitUntil:'domcontentloaded'});
          await page.locator('#item[open]').waitFor();
          assert.equal(await page.locator('#buy').evaluate(a=>a.href),'https://xen.official.ec/items/'+id);
          const prefix='xen-shop26-'+hash.slice('graphic-'.length)+'-';
          const paths=await page.locator('#slides img').evaluateAll(images=>images.map(img=>new URL(img.src).pathname.split('/').pop()));
          const retained=['back','front','motif',...(id==='159175661'?['detail','look-detail']:[])];
          assert.deepEqual(paths,retained.map(part=>prefix+part+'.webp'),'Keep original product views and detail images only for '+hash);
          assert.equal(await page.locator('#thumbs .thumb').count(),paths.length,'Thumbnail count follows the filtered gallery');
          await page.locator('#item .quit').click();
        }
        for(const id of ['156849283','157787639','157783299','167270162','167236524','167289456','160077299']){
          await page.goto(base+'apparel.html#base-product-'+id,{waitUntil:'domcontentloaded'});
          await page.locator('#base-product-'+id).waitFor();
          if(await page.locator('#item[open]').count()){
            assert.equal(await page.locator('#buy').evaluate(a=>a.href),'https://xen.official.ec/items/'+id);
            await page.locator('#item .quit').click();
          }
        }
      }
      assert.deepEqual(errors,[]);
      results.push({width,normalColumns:normalCols,compactColumns:compactCols,filters:counts,favorites:true,sort:true,details:true,legacyDiscoveryAnchors:true,videoDestinations:true,menu:true,...layout,catalog:firstPageSize});
      await context.close();
    }
    fs.writeFileSync(`${out}/results.json`,JSON.stringify({base,results},null,2));
    console.log(JSON.stringify(results));
  }finally{await browser.close();server.close()}
})().catch(error=>{console.error(error);server.close();process.exitCode=1});
