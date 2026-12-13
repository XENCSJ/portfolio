'use strict';
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.PUBLISHED==='true'?'https://xencsj.github.io/portfolio/':'http://127.0.0.1:8765/';
const root='http://127.0.0.1:8765/';
const evidence='index-sitemap-evidence';fs.mkdirSync(evidence,{recursive:true});
const widths=[375,390,430,768,1024,1280,1440,1920];
const names=['INDEX','NEWS','DISCOVER XEN','STUDIO','CREATOR','DESIGN','ART GALLERY','ANIMATION','MUSIC','STORYBOOKS','ARCHITECTURE','SPACE','PHOTOGRAPHY','CINEMATIC','SHOP','SNS MANAGEMENT','PRICING','CONTACT'];
const hrefs=['','news.html','what-is-xen.html','studio.html','creator.html','design.html','artworks.html','animation.html','sound.html','storybooks.html','architecture.html','space.html','snap.html','cinematic.html','apparel.html','sns-management.html','price-list.html','studio.html#contact'];
const results=[];
const works=hrefs.slice(names.indexOf('DESIGN'),names.indexOf('PRICING')).map(h=>'./'+h);
const titles=require('./category-titles.json');
const menuPages=fs.readdirSync('.').filter(f=>!f.startsWith('__') && f.endsWith('.html') && fs.readFileSync(f,'utf8').includes('id="xen-menu"'));

async function checkWorks(page,selector,prefix,file) {
 const links=page.locator(selector);
 const rows=await links.evaluateAll((anchors,prefix)=>anchors.map(a=>{
  const r=a.getBoundingClientRect();
  return {href:a.getAttribute('href'),en:a.querySelector('.'+prefix+'-en').textContent.trim(),
   ja:a.querySelector('.'+prefix+'-ja').textContent.trim(),icons:a.querySelectorAll('svg').length,
   current:a.getAttribute('aria-current'),top:r.top,bottom:r.bottom,
   fits:r.left>=-1&&r.right<=innerWidth+1&&a.scrollWidth<=a.clientWidth+1};
 }),prefix);
 assert.deepEqual(rows.map(r=>r.href),works,file+' '+prefix+' WORKS order');
 for(const [i,row] of rows.entries()){
  const t=titles[row.href.slice(2,-5)];
  assert.deepEqual([row.en,row.ja,row.icons],[t.en,t.navigationJa||t.ja,1],file+' '+row.href);
  assert.equal(row.current,row.href==='./'+file?'page':null);
  assert(row.fits && row.bottom>row.top && (!i || row.top>=rows[i-1].bottom-.1),file+' bounds '+row.en);
 }
 if(file==='index.html'){
  await links.first().focus();
  for(const href of works){
   assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('href')),href,prefix+' Tab order');
   await page.keyboard.press('Tab');
  }
 }
}

async function checkMenus(context,label){
 const p=await context.newPage();
 // Leave layout, CSS and scripts intact without downloading third-party embeds or galleries.
 await p.route('**/*',r=>r.request().url().startsWith(base) && !['image','media'].includes(r.request().resourceType())?r.continue():r.abort());
 for(const file of menuPages){
  const response=await p.goto(base+file,{waitUntil:'domcontentloaded'});
  assert.equal(response.status(),200,file);
  if(file==='index.html')await checkWorks(p,'#index-works-heading + ul a','index',file);
  const toggle=p.locator('.xen-header-toggle');
  await toggle.click();
  await p.locator('#xen-drawer[open]').waitFor();
  await checkWorks(p,'#xen-menu .xen-menu-items:has(a[href="./design.html"]) a','xen-menu',file);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),file+' horizontal overflow');
  await p.keyboard.press('Escape');
  await p.locator('#xen-drawer[open]').waitFor({state:'detached'});
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
 }
 console.log('PASS WORKS',label,menuPages.length,'menus, INDEX, order, links, icons, focus, bounds and current page');
 await p.close();
}
async function measure(p){return p.evaluate(()=>{
 const q=s=>document.querySelector(s),rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,b:r.bottom}};
 const props=e=>{const s=getComputedStyle(e);return {font:s.fontSize,family:s.fontFamily,line:s.lineHeight,gap:s.gap,weight:s.fontWeight,color:s.color,width:s.width,height:s.height,stroke:s.strokeWidth}};
 return {width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,hero:rect(q('.hero')),logo:rect(q('.center-logo')),news:rect(q('#xen-news')),entry:rect(q('.xen-index-discovery')),orbit:[...document.querySelectorAll('.orbit>a')].map(e=>[e.getAttribute('href'),e.textContent]),header:q('header').outerHTML,newsHTML:q('#xen-news').outerHTML,footer:q('.xen-footer').outerHTML,rows:[...document.querySelectorAll('.index-directory a')].map(e=>{const en=e.querySelector('.index-en'),ja=e.querySelector('.index-ja'),svg=e.querySelector('svg');return {name:en.textContent.trim(),href:e.getAttribute('href'),rect:rect(e),en:rect(en),ja:rect(ja),svg:rect(svg),type:props(en),jtype:props(ja),itype:props(svg),padding:getComputedStyle(e).paddingTop,jaPadding:getComputedStyle(ja).paddingLeft,overflow:en.scrollWidth>en.clientWidth+1,current:e.getAttribute('aria-current')};}),groupGaps:[...document.querySelectorAll('.index-directory .index-category')].map(e=>getComputedStyle(e).marginTop),headings:[...document.querySelectorAll('.index-category>.index-heading')].filter(e=>!e.querySelector('a')).map(e=>({text:e.textContent,href:e.getAttribute('href'),interactive:!!e.closest('a,button,[role="button"],[role="link"]'),type:props(e.querySelector('.index-en')),rect:rect(e.querySelector('.index-en')),svg:rect(e.querySelector('svg'))}))};
});}
(async()=>{
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch();
  try {
   for(const width of [390,1440]){
    const context=await browser.newContext({viewport:{width,height:width===390?844:1100},isMobile:width===390,hasTouch:width===390,reducedMotion:'reduce'});
    await checkMenus(context,engine.name()+' '+width);
    await context.close();
   }
  } finally {await browser.close();}
 }
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch();
  for(const width of widths){
   const context=await browser.newContext({viewport:{width,height:width<768?844:1100},isMobile:width<768,hasTouch:width<768,deviceScaleFactor:1,reducedMotion:'reduce'});
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await context.route('https://www.googletagmanager.com/**',r=>r.abort());
   // For Pages verification, compare the deployed layout to this checkout, including the new menu order.
   const reference=process.env.PUBLISHED==='true'?'index.html':'__baseline-index.html';
   await page.goto(root+reference,{waitUntil:'load'});const before=await measure(page);
   await page.goto(base+'index.html',{waitUntil:'load'});const after=await measure(page);
   assert.deepEqual(after.rows.map(r=>r.name),names);assert.deepEqual(after.rows.map(r=>r.href),hrefs.map(h=>'./'+h));
   assert.equal(after.overflow,false);assert.equal(after.headings.length,2);
   for(const h of after.headings){assert(!h.interactive&&!h.href);assert.equal(h.type.weight,'700');assert.equal(h.type.color,'rgb(201, 170, 120)');}
   assert.equal(await page.locator('#index-about-heading + ul a').count(),3);assert.equal(await page.locator('#index-works-heading + ul a').count(),11);
   for(const [i,row] of after.rows.entries()){
    assert(row.rect.h>=44,`${row.name} target height ${row.rect.h}`);assert(!row.overflow,row.name+' wraps');
    assert(row.ja.y>=row.en.b-1,row.name+' Japanese below English');
    const old=before.rows.find(b=>b.name===row.name);if(old){
     for(const key of ['font','family','line','gap'])assert.equal(row.type[key],old.type[key],row.name+' English '+key);
     for(const key of ['font','family','line'])assert.equal(row.jtype[key],old.jtype[key],row.name+' Japanese '+key);
     for(const key of ['width','height','stroke'])assert.equal(row.itype[key],old.itype[key],row.name+' icon '+key);
     assert.equal(row.type.color,old.type.color,row.name+' color');
     assert.equal(row.padding,old.padding,row.name+' confirmed vertical space');
     // Current NEWS content can change the height above the directory.
     const yShift=after.rows[0].rect.y-before.rows[0].rect.y;
     for(const key of ['rect','svg']){
       for(const prop of ['x','w','h'])assert.equal(row[key][prop],old[key][prop],row.name+' '+key+' '+prop);
       assert(Math.abs(row[key].y-old[key].y-yShift)<1,row.name+' relative vertical position');
     }
    }
    if(i>0)assert(row.rect.y>=after.rows[i-1].rect.b-.1,'no overlapping tap targets');
   }
   assert.equal(after.rows[0].current,'page');assert.equal(after.rows[0].type.color,'rgb(201, 170, 120)');
   for(const key of ['hero','logo','entry','orbit','header','footer'])assert.deepEqual(after[key],before[key],'unchanged '+key);
   assert.equal(await page.locator('#xen-news-list li').count(),5);
   assert.equal(await page.locator('#xen-news-list li').last().getAttribute('data-news-id'),'website-renewal-20261020');
   // Group headings do not navigate or gain link feedback.
   const url=page.url();await page.locator('#index-about-heading').click();assert.equal(page.url(),url);await page.locator('#index-works-heading').click();assert.equal(page.url(),url);
   const headingColor=await page.locator('#index-works-heading .index-en').evaluate(e=>getComputedStyle(e).color);assert.equal(headingColor,'rgb(201, 170, 120)');
   const menu=page.locator('.xen-header-toggle');await menu.click();assert.equal(await menu.getAttribute('aria-expanded'),'true');await page.keyboard.press('Escape');assert.equal(await menu.getAttribute('aria-expanded'),'false');
   if([390,1440].includes(width)){
    await page.mouse.move(0,0);await page.locator('#creative-index').screenshot({path:`${evidence}/${engine.name()}-${width}-sitemap.png`});
    await page.screenshot({path:`${evidence}/${engine.name()}-${width}-page.png`,fullPage:true});
    // Exercise every sitemap link, with image/media downloads omitted on destination pages only.
    const destination=await context.newPage();await destination.route('**/*',r=>r.request().url().startsWith(base)&&!['image','media','font'].includes(r.request().resourceType())?r.continue():r.abort());
    for(const [i,href] of hrefs.entries()){
     await destination.goto(base+'index.html',{waitUntil:'domcontentloaded'});
     const nav=destination.waitForNavigation({waitUntil:'domcontentloaded'});
     await destination.locator('.index-directory a').nth(i).click();const response=await nav;
     assert(response?.ok(),href+' response');const expected=new URL(href,base);
     assert.equal(new URL(destination.url()).pathname,expected.pathname);assert.equal(new URL(destination.url()).hash,expected.hash);
     if(expected.hash)assert.equal(await destination.locator(expected.hash).count(),1);
     assert(!/404|page not found/i.test(await destination.title()),href+' exists');
    }
    await destination.close();
    await page.locator('.index-directory a').first().focus();assert.notEqual(await page.locator('.index-directory a').first().evaluate(e=>getComputedStyle(e).outlineStyle),'none');
   }
   assert.deepEqual(errors,[]);results.push({engine:engine.name(),width,status:'PASS',before:before.rows.map(r=>({name:r.name,height:r.rect.h,padding:r.padding})),after:after.rows.map(r=>({name:r.name,height:r.rect.h,padding:r.padding})),groupGaps:after.groupGaps});console.log('PASS layout and hierarchy',engine.name(),width);await context.close();
  }
  const motion=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'no-preference'});await motion.route('https://www.googletagmanager.com/**',r=>r.abort());
  await motion.goto(base+'index.html');await motion.waitForTimeout(4500);
  assert.equal(await motion.locator('.center-logo').evaluate(e=>getComputedStyle(e).opacity),'1');assert.equal(await motion.locator('.orbit').evaluate(e=>getComputedStyle(e).animationName),'spin');assert.equal(await motion.locator('.orbit>a').count(),15);
  await motion.locator('.orbit>a[href="./sound.html"]').focus();await motion.keyboard.press('Enter');await motion.waitForURL('**/sound.html');await motion.close();
  const nojs=await browser.newPage({viewport:{width:390,height:844},javaScriptEnabled:false});await nojs.goto(base+'index.html');assert.equal(await nojs.locator('.index-directory a').count(),hrefs.length);assert(await nojs.locator('.index-directory a').last().isVisible());await nojs.close();
  await browser.close();
 }
 fs.writeFileSync(`${evidence}/results.json`,JSON.stringify({base,results,linkNavigationCases:4*hrefs.length,engines:2},null,2));
 console.log('PASS: 16 responsive layouts, '+(4*hrefs.length)+' actual link navigations, unchanged INDEX hero/news/header/footer, icon/type preservation, confirmed current spacing, keyboard/menu/orbit/no-JS checks. Physical iPhone Safari is not tested.');
})().catch(e=>{console.error(e);process.exit(1)});
