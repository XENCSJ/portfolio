/* Progressive enhancement for both existing XEN work lists. */
(()=>{
  'use strict';
  const nav=document.getElementById('rv-catalog'), rail=nav?.querySelector('.rv-tiles');
  if(!rail || nav.classList.contains('is-rail'))return;
  const tiles=[...rail.querySelectorAll('a[data-rv-jump]')], tabs=[...nav.querySelectorAll('button[data-rv-tab]')];
  if(!tiles.length)return;
  const header=nav.querySelector('.rv-overview'), count=header.querySelector('span');
  const svg=(path,size=20)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round">'+path+'</svg>';
  const mode=document.createElement('button');
  mode.type='button';mode.className='rail-button rail-mode';header.append(mode);
  rail.id='xen-work-tiles';mode.setAttribute('aria-controls',rail.id);
  const tools=document.createElement('div');
  tools.className='rail-tools';
  const arrow=(dir,d)=>'<button class="rail-button" type="button" aria-label="'+dir+'の作品" aria-controls="'+rail.id+'">'+svg('<path d="'+d+'"/>',23)+'</button>';
  tools.innerHTML=arrow('前','M21 12H3m7-7-7 7 7 7')+'<div class="rail-meter" aria-hidden="true"><b></b></div><output aria-label="表示中の作品" aria-live="polite"></output>'+arrow('次','M3 12h18m-7-7 7 7-7 7');
  rail.after(tools);
  const [back,next]=tools.querySelectorAll('button'),bar=tools.querySelector('b'),position=tools.querySelector('output');
  const motion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
  let expanded=false, current=[], saved=0, group=null, drag=null, blockClick=false;
  const limit=n=>Math.max(0,Math.min(current.length-2,n));
  const step=()=>current[1]?current[1].getBoundingClientRect().left-current[0].getBoundingClientRect().left:1;
  const index=()=>limit(Math.round(rail.scrollLeft/(step()||1)));
  const fmt=n=>String(n).padStart(2,'0');
  function paint(){
    if(expanded||current.length<2)return;
    const n=current.length,i=index();
    back.disabled=i===0;next.disabled=i===n-2;
    const label=fmt(i+1)+' – '+fmt(i+2)+' / '+fmt(n);
    if(position.textContent!==label)position.textContent=label;
    bar.style.width=(200/n)+'%';
    bar.style.left=(Math.max(0,Math.min(1,rail.scrollLeft/Math.max(1,rail.scrollWidth-rail.clientWidth)))*(100-200/n))+'%';
    saved=i;
  }
  function go(i,instant=false){
    if(expanded)return;
    rail.scrollTo({left:limit(i)*step(),behavior:instant?'instant':motion()});
    if(instant)paint();
  }
  function view(){
    nav.classList.toggle('is-expanded',expanded);
    mode.innerHTML=expanded?svg('<rect x="2" y="5" width="8" height="14" rx="1"/><rect x="14" y="5" width="8" height="14" rx="1"/>',16)+'2件ずつ':svg('<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',16)+'全件表示';
    mode.setAttribute('aria-expanded',String(expanded));
    tools.hidden=expanded||current.length<=2;
    mode.hidden=current.length<=2;
    go(saved,true);
  }
  function sync(){
    const selected=tabs.find(t=>t.getAttribute('aria-pressed')==='true')?.dataset.rvTab||'0';
    // common.js hides the old grid on filtered pages. Keep matching thumbnails visible.
    if(rail.hidden)rail.hidden=false;
    if(group===selected)return;
    group=selected; saved=0;
    current=tiles.filter(tile=>{tile.hidden=group!=='0'&&tile.dataset.rvJump!==group;return !tile.hidden});
    count.textContent='全'+current.length+'作品';
    view();
  }
  for(const tile of tiles){
    tile.draggable=false;
    const picture=tile.querySelector('img'),target=document.getElementById(tile.hash.slice(1));
    if(!picture||!target)continue;
    const cover=document.createElement('span');cover.className='rail-cover';
    picture.before(cover);cover.append(picture);
    cover.insertAdjacentHTML('beforeend','<span class="rail-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6.5 3 21 12 6.5 21Z"/></svg></span>');
    // The title keeps its native permalink. The picture starts the existing player.
    tile.addEventListener('click',event=>{
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0)return;
      if(!cover.contains(event.target)&&event.detail!==0)return;
      const btn=target.querySelector('button.xen-cinema-cover');
      if(!btn&&!target.querySelector('iframe'))return;
      if(location.protocol==='file:' || location.protocol==='about:'){
        const url=target.querySelector('.video-source')?.href;
        if(url){event.preventDefault();window.open(url,'_blank','noopener,noreferrer');}
        return;
      }
      if(!window.XENCinema)return;
      event.preventDefault();
      if(location.hash!==tile.hash)history.pushState(null,'',tile.hash);
      target.scrollIntoView({block:'start',behavior:'instant'});
      if(btn)btn.click();
      else target.querySelector('iframe')?.contentWindow?.postMessage(JSON.stringify({event:'command',func:'playVideo',args:[]}),'https://www.youtube-nocookie.com');
    });
    tile.setAttribute('aria-label',tile.textContent.trim()+' を再生');
  }
  nav.classList.add('is-rail');
  mode.addEventListener('click',()=>{expanded=!expanded;view()});
  back.addEventListener('click',()=>go(index()-1));
  next.addEventListener('click',()=>go(index()+1));
  rail.addEventListener('scroll',paint,{passive:true});
  rail.addEventListener('keydown',e=>{
    if(expanded||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    const i=current.indexOf(e.target.closest('a'));
    const j=e.key==='Home'?0:e.key==='End'?current.length-1:i+(e.key==='ArrowRight'?1:-1);
    if(!current[j])return;
    current[j].focus({preventScroll:true});go(j<index()?j:j>index()+1?j-1:index());
  });
  rail.addEventListener('pointerdown',e=>{
    blockClick=false;
    if(!expanded&&e.pointerType==='mouse'&&e.button===0)drag={x:e.clientX,start:rail.scrollLeft,id:e.pointerId};
  });
  rail.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId||!e.buttons)return;
    const dx=drag.x-e.clientX;
    if(!blockClick&&Math.abs(dx)<6)return;
    blockClick=true;rail.classList.add('grabbing');
    if(!rail.hasPointerCapture(e.pointerId))rail.setPointerCapture(e.pointerId);
    rail.scrollLeft=drag.start+dx;
  });
  function stopDrag(){
    if(!drag)return;drag=null;
    if(blockClick){const i=index();rail.classList.remove('grabbing');go(i);setTimeout(()=>{blockClick=false},0)}
  }
  rail.addEventListener('click',e=>{if(blockClick){e.preventDefault();e.stopImmediatePropagation()}},true);
  window.addEventListener('pointerup',stopDrag);window.addEventListener('pointercancel',stopDrag);
  window.addEventListener('blur',stopDrag);
  const listener=new MutationObserver(sync);
  for(const tab of tabs)listener.observe(tab,{attributeFilter:['aria-pressed']});
  listener.observe(rail,{attributeFilter:['hidden']});
  if('ResizeObserver' in window)new ResizeObserver(()=>go(saved,true)).observe(rail);
  else window.addEventListener('resize',()=>go(saved,true));
  sync();
})();
