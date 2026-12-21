/* INDEX: keep the original ten in a shuffle bag. The two XEN wordmarks
   share half of normal draws. Preview links never consume a draw. */
(() => {
  'use strict';
  const legacy=['original', 'sequential-trace', 'soft-reveal', 'reverse-trace', 'dual-reveal', 'outline-flow', 'inward-trace', 'bloom-trace', 'ascending-trace', 'mirror-trace'];
  const wordmarks=['xen-join','xen-center'];
  const names=[...legacy,...wordmarks];
  const root=document.documentElement, key='xen-motion-traces-10';
  const forced=Number(new URLSearchParams(location.search).get('xen-preview-set'));
  const fixed=Number.isInteger(forced) && forced>0 && forced<=names.length;
  let rest=[], previous='', last='';
  if(!fixed)try{
    const state=JSON.parse(sessionStorage.getItem(key));
    if(state && Array.isArray(state.rest)){
      rest=[...new Set(state.rest.filter(x=>legacy.includes(x)))];
      previous=legacy.includes(state.previous)?state.previous:'';
      last=names.includes(state.last)?state.last:previous;
    }
  }catch{/* Private browsing can disable storage. */}
  function nextLegacy(){
    if(!rest.length){
      rest=legacy.slice();
      for(let i=rest.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [rest[i],rest[j]]=[rest[j],rest[i]];
      }
      const end=rest.length-1;
      if(rest[end]===previous)[rest[0],rest[end]]=[rest[end],rest[0]];
    }
    previous=rest.pop();
    return previous;
  }
  function next(){
    if(fixed)return names[forced-1];
    // Equally likely wordmarks. A consecutive wordmark draw always uses
    // the other one, preserving the no-repeat rule and the 50% group share.
    const u=Math.random();
    if(u<.5) last=nextLegacy();
    else if(last===wordmarks[0]) last=wordmarks[1];
    else if(last===wordmarks[1]) last=wordmarks[0];
    else last=wordmarks[u<.75?0:1];
    try{sessionStorage.setItem(key,JSON.stringify({rest,previous,last}));}catch{}
    return last;
  }
  root.dataset.xenIndexSet=next();
  window.xenIndexMotion={names,next,fixed};
})();
