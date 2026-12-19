/* Animated 21-tile DISCOVER gallery; real destination links remain usable without JS. */
(() => {
 'use strict';
 const gallery=document.querySelector('.xd-gallery'),grid=gallery?.querySelector('.xd-mosaic');
 const dialog=document.querySelector('.xd-work-dialog');
 if(!grid||!dialog||typeof dialog.showModal!=='function')return;
 const status=gallery.querySelector('.xd-gallery-status'),more=gallery.querySelector('.xd-view-more');
 const PAGE_SIZE=21;
 const media=dialog.querySelector('.xd-work-media'),player=dialog.querySelector('.xd-video-player');
 const play=dialog.querySelector('.xd-play-video'),related=dialog.querySelector('.xd-work-related');
 const relatedGrid=dialog.querySelector('.xd-related-grid'),close=dialog.querySelector('.xd-work-close');
 const detailScroll=dialog.querySelector('.xd-work-scroll');
 const image=dialog.querySelector('.xd-work-image'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let works=[],shown=PAGE_SIZE,current=null,opener=null,pageY=0,returnHash='';
 const excludedCategories=new Set(['cinematic','snsmanagement','snap']);
 // Red-X references IMG_9947 through IMG_9954: 17 whole images, not their separate works.
 // Stable work IDs plus original/preview paths keep ordering and URL aliases irrelevant.
 // SPACE (1).jpg is the pink shopping-arcade proposal; the different SPACE (1).png stays eligible.
 const excludedAssets=[
  ["space-ee2b661d3cb7", "SPACE (1).jpg", "xen-preview-e68077eee5863d4c.webp"],
  ["space-3cdf06737385", "IMG_8369.PNG", "xen-preview-67719606a928b04a.webp"], // ARCHITECTURE 作品 18: interior perspectives, plans and planting
  ['apparel-ccc341888110','APPAREL (1).png','xen-preview-6e9cfc944d27281a.webp'], // existing Miss Target exclusion
  ["design-e7a94102467b", "DESIGN (1).png", "xen-preview-a72f67e01dba78a8.webp"],
  ["design-88900d525066", "DESIGN (4).jpg", "xen-preview-6f26cf8bfee67f8d.webp"],
  ["architecture-2424aea1ca35", "ARCHITECTURE (3).PNG", "xen-preview-2e434359d95c5f34.webp"],
  ["architecture-b3a885b4a868", "ARCHITECTURE (7).PNG", "xen-preview-037ce0d518f1845a.webp"],
  ["architecture-cd8cdcdb14d0", "ARCHITECTURE (8).PNG", "xen-preview-af910ba9d31b9b0e.webp"],
  ["architecture-ebc64cb39540", "ARCHITECTURE (6).PNG", "xen-preview-672e0557b511f605.webp"],
  ["architecture-1e49dea01c50", "ARCHITECTURE (5).PNG", "xen-preview-f77333dc61ed2f87.webp"],
  ["architecture-b2dbd0707f0f", "ARCHITECTURE (10).PNG", "xen-preview-4575b1287cca4e7e.webp"],
  ["architecture-fb17daedd9df", "ARCHITECTURE (11).PNG", "xen-preview-13caa425cdd86b2b.webp"],
  ["architecture-1d5d294c4bd0", "ARCHITECTURE (4).jpg", "xen-preview-47fd91971437be69.webp"],
  ["architecture-f18cf5c8997b", "ARCHITECTURE (5).jpg", "xen-preview-92008f2425eaed58.webp"],
  ["architecture-0a6065abe276", "ARCHITECTURE (1).jpg", "xen-preview-5245c11466c25fd4.webp"],
  ["architecture-590ec40e476e", "ARCHITECTURE (3).jpg", "xen-preview-317f870787c07f32.webp"],
  ["architecture-8b0fe09e46a9", "ARCHITECTURE (6).jpg", "xen-preview-450130aa0b1ba695.webp"],
  ["architecture-9d4659851c16", "ARCHITECTURE-S (1).jpg", "xen-preview-99b2ffd5fd9341f5.webp"],
  ["architecture-639e72800da4", "ARCHITECTURE-S (3).jpg", "xen-preview-7b9c541511702cf2.webp"],
  ["architecture-70b86bed2ebf", "ARCHITECTURE-S (2).jpg", "xen-preview-8d235bd5c952128a.webp"],
 ];
 const excludedWorkIds=new Set(excludedAssets.map(([id])=>id));
 const excludedImages=new Set(excludedAssets.flatMap(([, ...paths])=>paths.map(path=>path.normalize('NFKC').toLowerCase())));
 const categoryKey=value=>String(value||'').normalize('NFKC').toLowerCase().replace(/[\s_\-–—/]+/g,'');
 function imageName(value){
  try{return decodeURIComponent(new URL(value,document.baseURI).pathname).split('/').pop().normalize('NFKC').toLowerCase();}catch{return '';}
 }
 function excludedWork(work){
  if(!work)return true;
  if([work.genre,work.category].some(value=>excludedCategories.has(categoryKey(value))))return true;
  if(excludedWorkIds.has(String(work.id).toLowerCase()))return true;
  if([work.image,work.originalImage].some(value=>value&&excludedImages.has(imageName(value))))return true;
  // Catch catalog aliases using their source page or original category ID.
  return /^(?:cinematic|sns[-_ ]?management|snap)(?:[-_]|$)/i.test(work.id||'')||
   [work.source,work.href].some(value=>/^(?:cinematic|sns[-_ ]?management|snap)\.html$/i.test(imageName(value)));
 }
 const eligibleWork=work=>Boolean(work&&work.id&&work.title&&work.image&&work.href&&!excludedWork(work));

 const isEligible=w=>eligibleWork(w)&&!w.membersOnly&&/^[-a-zA-Z0-9_]+$/.test(w.id);
 function ordered(list){
  const ids=new Set(),images=new Set(),destinations=new Set();
  return list.filter(w=>{
   if(!isEligible(w)||ids.has(w.id)||images.has(w.image))return false;
   const destination=w.videoId||w.href;
   if(destinations.has(destination))return false;
   ids.add(w.id);images.add(w.image);destinations.add(destination);
   return true;
  }).sort((a,b)=>(a.pin??99)-(b.pin??99)||String(b.date||'').localeCompare(String(a.date||'')));
 }
 // Keep the catalog immutable for related links. Rotation changes the presentation order
 // only, by swapping a displayed item with one in the unrendered part of the list.
 const control=document.querySelector('.xd-motion-toggle');
 if(!control)return;
 const slots=[],inView=new Map(),seen=new Set(),failed=new Set(),holds=new Set();
 let paused=reduced.matches||Boolean(navigator.connection?.saveData);
 let rotationTimer=0,scrollTimer=0,active=null,prepared=null,lastIndex=-1,lastGenre='',serial=0;
 let scrolling=false,restoring=false;
 const canAnimate=typeof grid.animate==='function';
 const easing='cubic-bezier(.22,.72,.16,1)';
 function fillsFrame(w){
  return Boolean(w.videoId)||['ARCHITECTURE','SPACE','STORYBOOKS','DESIGN'].includes(w.genre);
 }
 function setIdentity(node,w){
  node.classList.toggle('xd-video-tile',Boolean(w.videoId));
  node.classList.toggle('xd-cover-tile',fillsFrame(w));
  node.href=w.href;node.dataset.work=w.id;node.dataset.workId=w.id;
  node.setAttribute('aria-label',w.title+' — '+w.genre+'の詳細を表示');
  node.setAttribute('aria-haspopup','dialog');
 }
 function makeImage(w){
  const img=new Image();
  img.width=640;img.height=640;img.alt=w.title;img.decoding='async';
  img.style.objectPosition=w.position||'50% 50%';
  return img;
 }
 function initialTile(w,i,isRelated=false){
  const node=document.createElement('a');
  node.className='xd-tile gallery-item';setIdentity(node,w);
  node.dataset.xenEvent=isRelated?'xen_related_click':'xen_discover_click';
  node.dataset.placement=isRelated?'discover_related':'discover_gallery';
  const img=makeImage(w);
  img.loading=!isRelated&&i<3?'eager':'lazy';img.src=w.tileImage||w.image;
  node.append(img);return node;
 }
 function reveal(node,i){
  if(paused||!canAnimate||reduced.matches)return;
  const col=i%3,row=Math.floor(i/3);
  const delay=Math.min(row,6)*68+col*46;
  const options={duration:690,delay,easing,fill:'backwards'};
  node.animate([{clipPath:'inset(0 0 98% 0)',opacity:.12},{clipPath:'inset(0 0 0% 0)',opacity:1}],options);
  node.firstElementChild.animate([{transform:'translateY(-4%) scale(1.12)'},{transform:'none'}],{...options,duration:890});
 }
 function render(append=false){
  const end=Math.min(shown,slots.length),start=append?grid.children.length:0;
  for(let i=start;i<end;i++){
   const w=slots[i];
   let node=grid.children[i];
   if(!node||node.dataset.work!==w.id){
    const tile=initialTile(w,i);
    if(node)node.replaceWith(tile);else grid.append(tile);
    node=tile;
   }else setIdentity(node,w);
   seen.add(w.id);node.dataset.slot=i;if(append)reveal(node,i-start);
   if(observation)observation.observe(node);
  }
  while(grid.children.length>end)grid.lastElementChild.remove();
  more.hidden=end>=slots.length;
  status.textContent=end+'作品を表示しています。';
  updateControl();
 }
 function updateControl(){
  const label=paused?'作品の自動切り替えを再生':'作品の自動切り替えを一時停止';
  control.setAttribute('aria-pressed',String(paused));control.title=label;
  control.setAttribute('aria-label',label);
  control.hidden=!canAnimate||!slots.length||more.hidden||!slots.slice(grid.childElementCount).some(smallEnough);
 }
 function smallEnough(w){
  // Large source files are only requested by deliberate navigation or VIEW MORE.
  return !failed.has(w.id)&&!w.pin&&w.motionThumbnail===true;
 }
 function chooseWork(){
  const pool=slots.slice(grid.childElementCount).filter(smallEnough);
  if(!pool.length)return null;
  let fresh=pool.filter(w=>!seen.has(w.id));
  if(!fresh.length){seen.clear();slots.slice(0,grid.childElementCount).forEach(w=>seen.add(w.id));fresh=pool;}
  const pick=list=>list[Math.floor(Math.random()*list.length)];
  const genres=[...new Set(fresh.map(w=>w.genre))];
  const genre=pick(genres.length>1?genres.filter(g=>g!==lastGenre):genres);
  return pick(fresh.filter(w=>w.genre===genre).slice(0,6));
 }
 function chooseSlot(){
  const choices=[];
  for(const [node,ratio] of inView){
   const i=Number(node.dataset.slot);
   if(ratio<.15||i<4||slots[i]?.pin||node===document.activeElement||
      node.matches(':hover')||!node.isConnected)continue;
   choices.push({i,ratio});
  }
  const full=choices.filter(c=>c.ratio>=.62);
  const candidates=full.length?full:choices;
  if(!candidates.length)return -1;
  const away=candidates.filter(c=>c.i!==lastIndex);
  const group=away.length?away:candidates;
  return group[Math.floor(Math.random()*group.length)].i;
 }
 function state(){
  if(!canAnimate||!slots.length||more.hidden||control.hidden)return 'static';
  if(paused)return reduced.matches?'reduced':'paused';
  if(document.hidden||restoring)return 'hidden';
  if(document.querySelector('dialog[open]'))return 'details';
  if(holds.size||scrolling)return 'interacting';
  return inView.size?'running':'out-of-view';
 }
 function schedule(delay=930+Math.random()*260){
  gallery.dataset.galleryState=state();
  if(gallery.dataset.galleryState!=='running'||rotationTimer||active)return;
  rotationTimer=setTimeout(()=>{rotationTimer=0;next();},delay);
 }
 function prepare(){
  const w=chooseWork();if(!w){updateControl();return;}
  const incoming=makeImage(w);
  incoming.fetchPriority='low';
  const item=prepared={w,incoming,ready:false};
  const finish=ok=>{
   if(prepared!==item)return;
   clearTimeout(item.timeout);
   if(ok&&incoming.naturalWidth>1){
    item.ready=true;
    if(!rotationTimer&&!active)next();
   }else{
    failed.add(w.id);prepared=null;updateControl();schedule(400);
   }
  };
  item.timeout=setTimeout(()=>finish(false),8000);
  if(!incoming.decode){incoming.onload=()=>finish(true);incoming.onerror=()=>finish(false);}
  incoming.src=w.tileImage||w.image;
  if(incoming.decode)incoming.decode().then(()=>finish(true),()=>finish(incoming.complete));
 }
 // Three different reveals share the same easing and are clipped inside the cell.
 // The previous picture stays opaque until the new one is decoded and in place.
 function animateSwap(i,item){
  const node=grid.children[i],outgoing=node.firstElementChild;
  const {w,incoming}=item;
  const styles=['curtain','dissolve','lift','aperture'];
  const effect=styles[serial%styles.length];
  const right=i%3===2;
  const from={
   curtain:{clipPath:right?'inset(0% 0% 0% 100%)':'inset(0% 100% 0% 0%)',transform:'scale(1.12)'},
   dissolve:{opacity:0,transform:'scale(1.085)'},
   lift:{clipPath:'inset(100% 0% 0% 0%)',transform:'scale(1.12) translateY(4%)'},
   aperture:{clipPath:'inset(0% 50% 0% 50%)',transform:'scale(1.16)'}
  }[effect];
  const to={transform:'none',...(effect==='dissolve'?{opacity:1}:{clipPath:'inset(0% 0% 0% 0%)'})};
  incoming.className='xd-incoming';incoming.alt='';incoming.setAttribute('aria-hidden','true');
  incoming.style.objectFit=fillsFrame(w)?'cover':'contain';incoming.style.background=w.videoId?'#090909':'#fff';
  node.dataset.effect=effect;node.append(incoming);
  const opts={duration:effect==='dissolve'?900:810,easing:'cubic-bezier(.40,0,.16,1)',fill:'both'};
  const a=incoming.animate([from,to],opts);
  const b=outgoing.animate([{transform:'none'},{transform:'scale(1.055)'}],opts);
  active={i,node,w,incoming,effect,a,b};
  gallery.dataset.transitioning='1';
  a.onfinish=()=>{if(active?.a!==a)return;settle(true);schedule();};
 }
 function settle(commit){
  if(!active)return;
  const {i,node,w,incoming,effect,a,b}=active;
  active=null;a.onfinish=null;
  // At a tap, use the work which occupies most of the cell at that instant.
  if(commit===undefined)commit=(a.effect.getComputedTiming().progress||0)>=.5;
  const j=slots.indexOf(w);
  if(commit&&j>=grid.childElementCount){
   [slots[i],slots[j]]=[w,slots[i]];
   incoming.className='';incoming.alt=w.title;incoming.removeAttribute('aria-hidden');
   incoming.style.removeProperty('object-fit');incoming.style.removeProperty('background');
   setIdentity(node,w);node.replaceChildren(incoming);
   lastIndex=i;lastGenre=w.genre;seen.add(w.id);
   gallery.dataset.changeCount=String(++serial);
  }else incoming.remove();
  a.cancel();b.cancel();delete node.dataset.effect;gallery.dataset.transitioning='0';
  if(node.dataset.work===w.id)gallery.dispatchEvent(new CustomEvent('xen:gallery-change',{detail:{cell:i,id:w.id,effect}}));
 }
 function next(){
  if(state()!=='running'||active)return;
  const i=chooseSlot();
  if(i<0){schedule(550);return;}
  if(!prepared){prepare();return;}
  if(!prepared.ready)return;
  const item=prepared;prepared=null;
  if(slots.indexOf(item.w)<grid.childElementCount){schedule(150);return;}
  animateSwap(i,item);
 }
 function stop(){
  clearTimeout(rotationTimer);rotationTimer=0;
  settle();gallery.dataset.galleryState=state();
 }
 function resume(){if(state()!=='running')stop();else schedule(1250);}
 const observation='IntersectionObserver'in window?new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(entry.isIntersecting&&entry.intersectionRatio>=.15)inView.set(entry.target,entry.intersectionRatio);
   else inView.delete(entry.target);
  }
  if(active&&!inView.has(active.node))settle();
  resume();
 },{threshold:[0,.15,.62,1]}):null;
 function measureFallback(){
  if(observation)return;
  inView.clear();
  for(const node of grid.children){
   const r=node.getBoundingClientRect();
   if(r.height&&r.bottom>0&&r.top<innerHeight)inView.set(node,(Math.min(r.bottom,innerHeight)-Math.max(r.top,0))/r.height);
  }
 }
 control.addEventListener('click',()=>{
  paused=!paused;updateControl();stop();
  if(!paused)schedule(240);
 });
 more.addEventListener('click',()=>{
  stop();if(prepared)clearTimeout(prepared.timeout);prepared=null;
  shown+=PAGE_SIZE;render(true);measureFallback();schedule(1550);
 });
 grid.addEventListener('pointerover',e=>{
  if(active?.node.contains(e.target)){settle();schedule();}
 },{passive:true});
 grid.addEventListener('focusin',e=>{
  if(active?.node.contains(e.target)){settle();schedule();}
 });
 grid.addEventListener('pointerdown',e=>{holds.add(e.pointerId);stop();},{passive:true,capture:true});
 function release(e){if(holds.delete(e.pointerId))resume();}
 addEventListener('pointercancel',release,{passive:true});
 addEventListener('pointerup',release,{passive:true});
 addEventListener('blur',()=>{holds.clear();stop();});
 addEventListener('focus',resume);
 addEventListener('scroll',()=>{
  if(!scrolling){scrolling=true;stop();}
  clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{scrolling=false;measureFallback();resume();},220);
 },{passive:true});
 addEventListener('resize',()=>{measureFallback();resume();},{passive:true});
 document.addEventListener('visibilitychange',resume);
 document.addEventListener('xen:theme-modal',resume);
 const dialogs=new MutationObserver(resume);
 document.querySelectorAll('dialog').forEach(d=>dialogs.observe(d,{attributes:true,attributeFilter:['open']}));
 reduced.addEventListener('change',()=>{
  paused=reduced.matches||Boolean(navigator.connection?.saveData);stop();updateControl();resume();
 });
 addEventListener('pagehide',()=>{restoring=true;holds.clear();stop();});
 addEventListener('pageshow',()=>{restoring=false;resume();});
 function stopPlayer(){
  player.replaceChildren();player.hidden=true;image.hidden=false;
 }
 function setLink(link,href,label){
  link.hidden=!href;if(!href)return;
  link.href=href;
  const ext=/^https?:/i.test(href);
  if(ext){link.target='_blank';link.rel='noopener noreferrer'}
  else{link.removeAttribute('target');link.removeAttribute('rel')}
  if(label)link.setAttribute('aria-label',label);
 }
 function relatedWorks(work){
  const others=works.filter(w=>w.id!==work.id&&w.href!==work.href&&w.image!==work.image);
  const keywords=['シロワシ','タコレオ','アニメコント','ちいかわ','ポケパーク','サンリオ','からっぽバス'];
  function score(w){
   let n=w.genre===work.genre?10:0;
   const a=work.title,b=w.title;
   keywords.forEach(k=>{if(a.includes(k)&&b.includes(k))n+=20;});
   return n;
  }
  return others.sort((a,b)=>score(b)-score(a)).slice(0,6);
 }
 function renderDetail(w){
  current=w;dialog.dataset.work=w.id;stopPlayer();
  image.src=w.detailImage||w.image;image.alt=w.title;
  dialog.querySelector('#xd-work-title').textContent=w.title;
  dialog.querySelector('.xd-work-genre').textContent=w.genre;
  const d=dialog.querySelector('.xd-work-description');
  d.textContent=w.description||'';d.hidden=!w.description;
  const originLink=dialog.querySelector('.xd-work-origin-link');
  setLink(originLink,w.originHref);
  const mainLink=dialog.querySelector('.xd-work-link');
  setLink(mainLink,w.href,w.title+'の掲載ページを見る');
  const linkText=mainLink.firstChild;
  if(linkText&&linkText.nodeType===Node.TEXT_NODE){
   linkText.textContent=w.videoId&&/^https?:/.test(w.href)?'YouTubeで視聴する':'作品の詳細を見る';
  }
  setLink(dialog.querySelector('.xd-work-external'),w.externalHref||(w.videoId&&!/^https?:/.test(w.href)?w.videoUrl:''));
  play.hidden=!w.videoId;play.textContent='▶ 動画を再生';
  if(w.videoId)play.setAttribute('aria-label',w.title+' を再生');
  const items=relatedWorks(w);
  related.hidden=!items.length;relatedGrid.replaceChildren(...items.map((item,i)=>initialTile(item,i,true)));
  detailScroll.scrollTop=0;
 }
 function openWork(w,node,updateURL=true){
  if(!w||document.querySelector('.xd-theme-dialog[open]'))return;
  stop();
  const first=!dialog.open;
  if(first){
   opener=node||grid.querySelector('[data-work="'+w.id+'"]');
   pageY=scrollY;returnHash=location.hash.startsWith('#work/')?'':location.hash;
   document.body.style.top='-'+pageY+'px';document.body.classList.add('xd-modal-open');dialog.showModal();

  }
  renderDetail(w);close.focus({preventScroll:true});
  if(!reduced.matches&&canAnimate){
   const opts={duration:420,easing,fill:'backwards'};
   if(first){
    const rect=node?.getBoundingClientRect();
    const x=rect?Math.round((rect.left+rect.width/2-innerWidth/2)*.085):0;
    const y=rect?Math.round((rect.top+rect.height/2-innerHeight/2)*.085):10;
    dialog.animate([{opacity:0,transform:'translate('+x+'px,'+y+'px) scale(.95)'},{opacity:1,transform:'none'}],opts);
   }
   media.animate([{opacity:.35,clipPath:'inset(4% 8% 4% 8%)'},{opacity:1,clipPath:'inset(0% 0% 0% 0%)'}],opts);
   dialog.querySelector('.xd-work-copy').animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{...opts,delay:65});
   for(const [i,tile] of [...relatedGrid.children].entries()){
    tile.animate([{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{...opts,delay:95+i*32});
   }
  }
  if(updateURL){
   history.replaceState(history.state,'',location.pathname+location.search+'#work/'+w.id);
  }
 }
 function closeWork(updateURL=true){
  if(!dialog.open)return;
  stopPlayer();dialog.close();current=null;
  document.body.classList.remove('xd-modal-open');document.body.style.top='';
  scrollTo({top:pageY,behavior:'instant'});opener?.focus({preventScroll:true});
  if(updateURL&&location.hash.startsWith('#work/')){
   history.replaceState(history.state,'',location.pathname+location.search+returnHash);
  }
 }
 function onTile(event){
  const node=event.target.closest('.xd-tile');
  if(!node||!(grid.contains(node)||relatedGrid.contains(node)))return;
  if(event.type==='keydown'){if(event.key!==' ')return;}
  else if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button)return;
  const w=works.find(item=>item.id===node.dataset.work);
  if(!w)return;
  event.preventDefault();openWork(w,node);
 }
 grid.addEventListener('click',onTile);grid.addEventListener('keydown',onTile);
 relatedGrid.addEventListener('click',onTile);relatedGrid.addEventListener('keydown',onTile);
 close.addEventListener('click',()=>closeWork());
 dialog.addEventListener('cancel',e=>{e.preventDefault();closeWork();});
 play.addEventListener('click',()=>{
  if(!current?.videoId||!/^[-_a-zA-Z0-9]{11}$/.test(current.videoId))return;
  const iframe=document.createElement('iframe');
  iframe.src='https://www.youtube-nocookie.com/embed/'+current.videoId+'?autoplay=1&playsinline=1';
  iframe.title=current.title;iframe.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
  iframe.allowFullscreen=true;
  player.replaceChildren(iframe);player.hidden=false;image.hidden=true;play.hidden=true;
 });
 function sync(){
  const id=location.hash.startsWith('#work/')?location.hash.slice(6):'';
  const w=works.find(item=>item.id===id);
  if(w&&current?.id!==w.id)openWork(w,null,false);
  else if(!id&&dialog.open)closeWork(false);
 }
 addEventListener('hashchange',sync);addEventListener('popstate',sync);
 addEventListener('pagehide',()=>{if(dialog.open)closeWork(false)});
 // The local JSON catalog contains existing public works and committed metadata.
 // The latest public-video feed is merged so newly published videos appear automatically.
 function readJSON(path){
  return fetch(path).then(r=>{if(!r.ok)throw new Error('Catalog unavailable');return r.json()});
 }
 Promise.all([readJSON('./xen-discovery-gallery.json?v=20261220-motion2'),
   readJSON('./youtube-latest.json').catch(()=>null)]).then(([data,latest])=>{
  const base=Array.isArray(data.works)?data.works:[];
  const known=new Set(base.map(w=>w.videoId).filter(Boolean));
  const updates=(Array.isArray(latest?.items)?latest.items:[]).filter(v=>
    v&&!v.membersOnly&&!known.has(v.id)&&/^[-_a-zA-Z0-9]{11}$/.test(v.id)&&v.title&&v.thumbnail&&v.url
  ).map(v=>({id:'video-'+v.id,genre:'YOUTUBE',title:v.title,description:'',image:v.thumbnail,
    href:v.url,videoId:v.id,videoUrl:v.url,date:String(v.publishedAt||'').slice(0,10),source:'creator.html',position:'50% 50%'}));
  works=ordered([...base,...updates]);slots.push(...works);
  gallery.dataset.changeCount='0';gallery.dataset.transitioning='0';
  render();gallery.dataset.galleryReady='true';sync();measureFallback();schedule(1550);
 }).catch(()=>{status.textContent='画像から掲載ページへ進めます。';});
})();
