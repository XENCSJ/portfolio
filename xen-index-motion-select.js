/* A shuffled deck for this tab. Preview links never change the deck. */
(() => {
  'use strict';
  const names=['radiate','converge','meridian','blueprint','constellation','resonance','aperture','enso','clover','prism'];
  const root=document.documentElement, key='xen-motion-deck-10';
  const forced=Number(new URLSearchParams(location.search).get('xen-preview-set'));
  const fixed=Number.isInteger(forced) && forced>0 && forced<=names.length;
  let rest=[], previous='';
  if(!fixed)try{
    const state=JSON.parse(sessionStorage.getItem(key));
    if(state && Array.isArray(state.rest)){
      rest=[...new Set(state.rest.filter(x=>names.includes(x)))];
      previous=state.previous;
    }
  }catch{/* Private browsing can disable storage. */}
  function next(){
    if(fixed)return names[forced-1];
    if(!rest.length){
      rest=names.slice();
      for(let i=rest.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [rest[i],rest[j]]=[rest[j],rest[i]];
      }
      const end=rest.length-1;
      if(rest[end]===previous)[rest[0],rest[end]]=[rest[end],rest[0]];
    }
    previous=rest.pop();
    try{sessionStorage.setItem(key,JSON.stringify({rest,previous}));}catch{}
    return previous;
  }
  root.dataset.xenIndexSet=next();
  window.xenIndexMotion={names,next,fixed};
})();
