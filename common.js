(()=>{
 'use strict';
 const q=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
 q('[data-rv-menu]')?.addEventListener('click',()=>q('#xen-site-header .xen-header-toggle')?.click());
 q('[data-rv-up]')?.addEventListener('click',e=>{
  e.preventDefault();
  history.replaceState(null,'',location.pathname+location.search);
  window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
 });
 const tabs=all('[data-rv-tab]');
 if(tabs.length){
  const section=q('.rv-full'),list=q('.rv-tiles');
  function show(id){
   for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.rvTab===id));
   const group=q('#animation-comedy');
   group.hidden=id!=='0'&&id!=='1';
   for(const el of all('.rv-full [data-rv-group]'))el.hidden=id!=='0'&&el.dataset.rvGroup!==id;
   list.hidden=id!=='0';
   section.classList.toggle('rv-filtered',id!=='0');
   for(const frame of all('main .rv-full iframe')){
    if(frame.closest('[hidden]'))frame.contentWindow?.postMessage(JSON.stringify({event:'command',func:'pauseVideo',args:[]}),'https://www.youtube-nocookie.com');
   }
  }
  for(const tab of tabs)tab.addEventListener('click',()=>{
   show(tab.dataset.rvTab);
   if(location.hash)history.replaceState(null,'',location.pathname);
  });
  function target(){
   const landed=document.getElementById(location.hash.slice(1));
   if(landed?.closest('.rv-full [hidden]')){show('0');landed.scrollIntoView({block:'start'});}
  }
  window.addEventListener('hashchange',target);
 }
 if(document.body.dataset.rvKey==='creator'){
  const intro=q('#about');
  if(intro&&location.hash==='#about')document.addEventListener('DOMContentLoaded',()=>q('#background details')?.setAttribute('open',''),{once:true});
 }
})();
