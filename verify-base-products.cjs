// Fixture-driven SHOP regression. Fixture data never reaches the public JSON.
// The curated catalog uses exact product identity, not feed order or remote HTML.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const origin = 'http://127.0.0.1:8765';
const shop = 'https://xen.official.ec/';
const expected = JSON.parse(fs.readFileSync('base-products.json','utf8'));
const pinnedIds = [163232279,162561554,160058456,159175661,157787639,157783299,156849283,156850693,156851036,156851056,167270162,167236524,167289456];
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
const feedIds = pinnedIds;
const localIds = [94767782,73386875,160077299,'lapis-lazuli-ring'];
const allIds = newest();
for (const id of [...feedIds,...localIds]) assert.ok(allIds.includes(String(id)), 'Retain product '+id);
// Fixed-list tests intentionally omit the optional full catalog. A refreshed
// checked-in catalog must not leak into synthetic fixtures for the old shape.
const {catalog:unusedCatalog,...fixedFeed} = expected;
const fixture = {
  ...fixedFeed, schema_version:1, source:'BASE API v2', selection:'fixed', shop_url:shop,
  updated_at:'2026-10-20T10:00:00Z', public_count:pinnedIds.length,
  items:pinnedIds.map((id,i)=>({
    ...expected.items.find(row=>row.id===id),
    id, name:i===5?'<img src=x onerror=alert(1)> XEN & テスト商品':`XEN テスト商品 ${i+1}`,
    price:i===4?null:8800+i*1000, url:shop+'items/'+id,
    image_url:i===3?null:'https://xen.official.ec/test-products/image.jpg',
    available:i!==5, sales_status:'item_now_on_sale'
  }))
};
// The complete feed includes the fixed selection plus the three sale products
// previously maintained locally and two independent, additional item IDs.
const complete = structuredClone(fixture);
complete.items=expected.items.map((item,i)=>({...item,price:16000+i*100}));
const addition = (id,price,available=true) => ({
  ...complete.items[0], id, name:'追加商品 '+id, price, url:shop+'items/'+id,
  available, sales_status:'item_now_on_sale'
});
complete.catalog=[
  addition(94767782,13100),addition(73386875,7200,false),addition(160077299,11300),
  ...complete.items,addition(72372613,5100),addition(72372641,6200)
].reverse();
complete.public_count=complete.catalog.length;
const priceText = item => item.price === null ? '価格はストアで確認' : '¥'+item.price.toLocaleString('ja-JP');
const card = (page,id) => page.locator(`#cards [id="base-product-${id}"]`);
const readCards = page => page.locator('#cards .card').evaluateAll(nodes=>nodes.map(n=>({
  id:n.querySelector('.select').dataset.open,
  name:n.querySelector('.name').textContent,
  price:n.querySelector('.price').textContent
})));
const expectIdentity = async page => assert.deepEqual((await readCards(page)).map(row=>row.id).sort(),[...allIds].sort());
const open = async (page,id) => {
  await card(page,id).locator('.select').click();
  await page.locator('#item[open]').waitFor();
};
const close = async page => {
  await page.locator('#item .quit').click();
  await page.locator('#item:not([open])').waitFor({state:'attached'});
};
const waitFeed = async (page,valid,expand=true) => {
  await page.waitForFunction(status=>document.body.dataset.feed===status,valid?'ready':'fallback');
  const updatedAt=await page.locator('body').getAttribute('data-feed-updated-at');
  if(valid)assert.equal(updatedAt,fixture.updated_at,'Use exact feed timestamp even without the update banner');
  else assert.ok(!updatedAt,'An unavailable feed has no update timestamp');
  assert.equal(await page.locator('#feed-notice:visible').count(),0,'Keep update metadata out of the product list');
  await page.locator('#cards .card').nth(firstPageSize-1).waitFor();
  if(expand){
    assert.deepEqual((await readCards(page)).map(row=>row.id), allIds.slice(0,firstPageSize));
    await page.locator('#load-more').click();
    await page.locator('#cards .card').nth(allIds.length-1).waitFor();
  }
};
(async()=>{
  fs.mkdirSync('base-products-qa',{recursive:true});
  const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});
  try{
    const results=[];
    for(const width of [375,390,768,1440]){
      const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
      const page=await context.newPage();
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await context.route('**/*',route=>{
        const url=route.request().url();
        if(!url.startsWith(origin))return route.abort();
        return route.continue();
      });
      await page.route('**/base-products.json',route=>route.fulfill({status:503,body:'unavailable'}));
      await page.goto(origin+'/apparel.html');
      await waitFeed(page,false);
      await expectIdentity(page);
      const fallback=await readCards(page);
      await open(page,163232279);
      assert.match(await page.locator('#buy').innerText(),/オンラインストアで確認/);
      await close(page);
      await page.unroute('**/base-products.json');
      await page.route('**/base-products.json',route=>route.fulfill({json:fixture}));
      await page.reload();
      await waitFeed(page,true);
      await expectIdentity(page);
      const curated=await readCards(page);
      assert.deepEqual(curated.map(r=>r.id),fallback.map(r=>r.id),'The approved card order never depends on feed order');
      assert.deepEqual(curated.map(r=>r.name),fallback.map(r=>r.name),'Curated titles never accept feed HTML or fixture names');
      assert.equal(await page.locator('#cards .name img').count(),0);
      assert.notEqual(await card(page,160058456).locator('.kind').textContent(),await card(page,160077299).locator('.kind').textContent(),'T-shirt and sweatshirt have separate identities');
      for(const id of feedIds){
        const item=fixture.items.find(row=>row.id===id);
        assert.equal(await card(page,id).locator('.price').textContent(),priceText(item),`Exact price mapping for ${id}`);
        await open(page,id);
        assert.ok((await page.locator('#cost').innerText()).includes(priceText(item)),`Detail price for ${id}`);
        assert.equal(await page.locator('#buy').evaluate(a=>a.href),item.url);
        assert.equal(await page.locator('#buy').getAttribute('target'),'_blank');
        assert.match(await page.locator('#buy').innerText(),item.available?/オンラインストアで購入/:/オンラインストアで確認/);
        if(!item.available)assert.match(await page.locator('#item').innerText(),/SOLD OUT/);
        await close(page);
      }
      for(const id of localIds){
        assert.equal(await card(page,id).locator('.price').textContent(),fallback.find(row=>row.id===String(id)).price,'Unmatched designs keep their own approved price');
        await open(page,id);
        if(id==='lapis-lazuli-ring'){
          assert.match(await page.locator('#cost').innerText(),/販売準備中/);
          assert.match(await page.locator('#buy').innerText(),/デザインを見る/);
          assert.equal(new URL(await page.locator('#buy').evaluate(a=>a.href)).hash,'#lapis-lazuli-ring');
          assert.match(new URL(await page.locator('#buy').evaluate(a=>a.href)).pathname,/\/design\.html$/);
        }else{
          assert.equal(await page.locator('#buy').evaluate(a=>a.href),shop+'items/'+id);
          assert.match(await page.locator('#buy').innerText(),/オンラインストアで確認/);
        }
        await close(page);
      }
      const designTargets={156850693:'k18-signet-ring',156851036:'product',156851056:'product',156849283:'kuro-usagi'};
      for(const [id,target] of Object.entries(designTargets)){
        await open(page,id);
        const link=page.locator('#more a').filter({hasText:'デザインを見る'});
        const url=new URL(await link.evaluate(a=>a.href));
        assert.match(url.pathname,/\/design\.html$/);
        assert.equal(url.hash,'#'+target);
        // Follow the link in a same-origin page, then verify the real DESIGN anchor.
        const destination=await page.context().newPage();
        await destination.goto(origin+'/design.html#'+target);
        assert.equal(await destination.locator('#'+target).isVisible(),true);
        await destination.close();
        await close(page);
      }
      const filmIds=['OvsxT_ngrWg','PQs_Ii2_hI8','yBNfm0PbP4Y'];
      const embeds=await page.locator('template[data-xen-youtube]').evaluateAll(nodes=>nodes.map(n=>new URL(n.content.querySelector('iframe').src).pathname.split('/').pop()));
      const external=await page.locator('#films a[href]').evaluateAll(links=>links.map(a=>{
        const url=new URL(a.href);return url.hostname==='youtu.be'?url.pathname.slice(1):url.hostname.endsWith('youtube.com')?url.searchParams.get('v'):null;
      }).filter(Boolean));
      assert.deepEqual([...new Set([...embeds,...external])].sort(),filmIds.sort(),'Retain the three original apparel videos');
      assert.equal(await page.locator('iframe[src*="youtube"]').count(),0,'YouTube loads only after a gesture');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      const columns=await page.locator('#cards').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
      assert.ok(columns>=2&&columns<=4,'Responsive catalog columns');
      await page.locator('#items').screenshot({path:`base-products-qa/catalog-${width}.png`});
      // A shuffled feed is safe after exact-ID association (not rank association).
      const reordered=structuredClone(fixture);
      reordered.items.reverse();
      await page.unroute('**/base-products.json');
      await page.route('**/base-products.json',route=>route.fulfill({json:reordered}));
      await page.reload();
      await waitFeed(page,true);
      assert.deepEqual(await readCards(page),curated,'Shuffled response cannot change approved products, names or prices');
      // Invalid product destinations reject the whole update atomically.
      const invalid=structuredClone(fixture);
      invalid.items[0].url='https://example.com/items/600';
      await page.unroute('**/base-products.json');
      await page.route('**/base-products.json',route=>route.fulfill({json:invalid}));
      await page.reload();
      await waitFeed(page,false);
      assert.deepEqual(await readCards(page),fallback,'Invalid feed must not partially update prices');
      await open(page,163232279);
      assert.equal(await page.locator('#buy').evaluate(a=>a.href),shop+'items/163232279');
      assert.match(await page.locator('#buy').innerText(),/オンラインストアで確認/);
      await close(page);
      assert.equal(await page.locator('.all-store a').evaluate(a=>a.href),shop);
      // Verify the full response independently from short-list behavior.
      await page.unroute('**/base-products.json');
      await page.route('**/base-products.json',route=>route.fulfill({json:complete}));
      await page.reload();
      await waitFeed(page,true,false);
      const before=await readCards(page);
      assert.deepEqual(before.map(r=>r.id),newest(complete.catalog).slice(0,firstPageSize),'Newest 18 products before expansion');
      await page.locator('#load-more').click();
      const union=[...new Set([...allIds,...complete.catalog.map(r=>String(r.id))])].sort();
      await page.locator('#cards .card').nth(union.length-1).waitFor();
      for(const id of localIds.filter(Number.isInteger)){
        const item=complete.catalog.find(r=>r.id===id);
        assert.equal(await card(page,id).locator('.price').textContent(),priceText(item),'Full catalog price for '+id);
        await open(page,id);
        assert.equal(await page.locator('#buy').evaluate(a=>a.href),item.url);
        assert.match(await page.locator('#buy').innerText(),item.available?/オンラインストアで購入/:/オンラインストアで確認/);
        if(!item.available)assert.match(await page.locator('#item').innerText(),/SOLD OUT/);
        await close(page);
      }
      const expanded=await readCards(page);
      assert.deepEqual(expanded.slice(0,before.length),before,'Expansion preserves the featured sequence and prices');
      assert.deepEqual(expanded.map(row=>row.id).sort(),union,'Catalog appends each new ID exactly once');
      for(const id of [160058456,72372613,72372641]){
        const item=complete.catalog.find(row=>row.id===id);
        assert.equal(await card(page,id).locator('.price').textContent(),priceText(item));
        await open(page,id);
        assert.equal(await page.locator('#buy').evaluate(a=>a.href),item.url,'Exact expanded purchase target for '+id);
        assert.ok((await page.locator('#cost').innerText()).includes(priceText(item)));
        await close(page);
      }
      assert.equal(await card(page,160077299).locator('.price').textContent(),priceText(complete.catalog.find(r=>r.id===160077299)));
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
      // Preserve the original DESIGN disclosure and its legacy SHOP deep link.
      await page.unroute('**/base-products.json');
      await page.route('**/base-products.json',route=>route.fulfill({json:fixture}));
      await page.goto(origin+'/design.html#kuro-usagi');
      const disclosure=page.locator('#kuro-usagi [data-design-apparel]');
      const toggle=disclosure.locator('summary');
      await toggle.scrollIntoViewIfNeeded();
      assert.equal(await toggle.getAttribute('aria-expanded'),'false');
      await toggle.press('Enter');
      assert.equal(await toggle.getAttribute('aria-expanded'),'true');
      const related=disclosure.locator('.base-product-link');
      await related.waitFor({state:'visible'});
      assert.equal(await related.getAttribute('href'),shop+'items/156849283');
      assert.equal(await disclosure.locator('.design-apparel-page-link').getAttribute('href'),'./apparel.html#base-product-156849283');
      await toggle.press('Enter');
      assert.equal(await toggle.getAttribute('aria-expanded'),'false');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      assert.deepEqual(errors,[]);
      results.push({width,cards:allIds.length,columns,exactIdMerge:true,reorderedFeed:true,invalidFeedRejected:true,storeFallback:true,expandedCatalog:expanded.length,designDisclosure:true,horizontalOverflow:false,pageErrors:errors});
      await context.close();
    }
    fs.writeFileSync('base-products-qa/results.json',JSON.stringify(results,null,2));
    console.log(JSON.stringify(results));
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
