/* MVV owns its entry and disclosure state; shared page motion is untouched. */
(() => {
  'use strict';
  const root = document.querySelector('#studio-mvv[data-mvv-pyramid]');
  if (!root) return;
  const scene = root.querySelector('.mvv-pyramid');
  const drawer = root.querySelector('.mvv-detail');
  const buttons = [...root.querySelectorAll('.mvv-layer')];
  const panels = [...root.querySelectorAll('.mvv-detail-panel')];
  if (buttons.length !== 3 || panels.length !== 3 || !scene || !drawer) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let selected = null, animation = null, finishTimer = 0, played = false;

  // The three paths share the dimensions of the original equilateral pyramid.
  const defs=['存在意義','目指す未来','4つの行動指針'];
  const outlines=['M100 172 H1 L100 1 199 172 Z','M200 172 H1 L100 1 H300 L399 172 Z','M300 172 H1 L100 1 H500 L599 172 Z'];
  const svgNS='http://www.w3.org/2000/svg';
  for(const [i,b] of buttons.entries()){
    const label=b.querySelector('.mvv-layer-label');
    const sub=document.createElement('small');sub.lang='ja';sub.textContent=defs[i];label.append(sub);
    const svg=b.querySelector('svg');
    const stroke=document.createElementNS(svgNS,'path');
    for(const [k,v] of Object.entries({d:outlines[i],pathLength:'1',class:'mvv-gold-ink',fill:'none','vector-effect':'non-scaling-stroke'}))stroke.setAttribute(k,v);
    svg.append(stroke);
    b.style.setProperty('--order',2-i);
  }
  const rail=scene.querySelector('.mvv-outline');
  rail.innerHTML='<g fill="none" stroke="#846841" stroke-width=".85"><path d="M300 -18V-6 M-16 519.6H-4 M604 519.6H616 M85 346.4H96 M504 346.4H515 M186 173.2H196 M404 173.2H414"/><path stroke-dasharray="2 8" d="M300 -5V-16 M5 528H595"/></g>';
  const replay=document.createElement('button');
  replay.type='button';replay.className='rv-replay';replay.setAttribute('aria-label','理念のアニメーションをもう一度見る');
  replay.innerHTML='<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4v6h6M3.6 9a9 9 0 1 1-.1 6"/></svg>もう一度見る';
  replay.addEventListener('click',()=>{
    finish();scene.getBoundingClientRect();played=false;play();
  });
  root.querySelector('.mvv-hint').append(replay);

  function finish() {
    clearTimeout(finishTimer);
    root.dataset.mvvState = 'complete';
  }
  function play() {
    if (played) return;
    played = true;
    if (reduced.matches || document.hidden) { finish(); return; }
    root.dataset.mvvState = 'assembling';
    finishTimer = setTimeout(finish, 1570);
  }
  function settleDrawer() {
    if (animation) { animation.onfinish = null; animation.cancel(); animation = null; }
    drawer.hidden = selected === null;
  }
  function select(key) {
    const height = drawer.hidden ? 0 : drawer.getBoundingClientRect().height;
    selected = selected === key ? null : key;
    settleDrawer();
    buttons.forEach(button => button.setAttribute('aria-expanded', String(button.dataset.mvvSelect === selected)));
    panels.forEach(panel => { panel.hidden = panel.id !== selected; });
    if (!selected || reduced.matches || !drawer.animate) return;
    const end = drawer.getBoundingClientRect().height;
    animation = drawer.animate([
      {height:height + 'px', opacity:.25, transform:'translateY(-6px)'},
      {height:end + 'px', opacity:1, transform:'translateY(0)'}
    ], {duration:320, easing:'cubic-bezier(.2,.7,.3,1)', fill:'both'});
    animation.onfinish = settleDrawer;
  }
  buttons.forEach((button,index) => {
    button.disabled = false;
    button.setAttribute('aria-expanded','false');
    button.addEventListener('click', () => { played = true;finish();select(button.dataset.mvvSelect); });
    button.addEventListener('keydown', event => {
      const offsets = {ArrowDown:1, ArrowRight:1, ArrowUp:-1, ArrowLeft:-1};
      if (event.key in offsets) { event.preventDefault(); buttons[(index + offsets[event.key] + 3) % 3].focus(); }
      else if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); buttons[event.key === 'Home' ? 0 : 2].focus(); }
      // Enter / Space use native button activation.
    });
  });
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && selected) {
      const button = buttons.find(item => item.dataset.mvvSelect === selected);
      select(selected); button.focus();
    }
  });
  panels.forEach(panel => { panel.hidden = true; });
  drawer.hidden = true;
  root.dataset.mvvState = 'complete';

  if ('IntersectionObserver' in window && !reduced.matches) {
    try {
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          root.dataset.mvvVisible = String(entry.isIntersecting);
          if (entry.isIntersecting) play();
          else if (played) finish();
        }
      }, {threshold:.15});
      observer.observe(scene);
      root.dataset.mvvState = 'waiting';
    } catch (_) { played = true; finish(); }
  } else { played = true; finish(); }

  // Existing #mission / #vision / #values links remain meaningful.
  function followHash() {
    const target = document.getElementById(location.hash.slice(1));
    const key = target?.closest('.mvv-detail-panel')?.id;
    if (!key) return;
    if (selected !== key) select(key);
    played = true; finish();
    requestAnimationFrame(() => target.scrollIntoView({block:'start'}));
  }
  addEventListener('hashchange',followHash);
  addEventListener('resize',settleDrawer,{passive:true});
  addEventListener('pagehide',() => { if (played) finish(); settleDrawer(); });
  document.addEventListener('visibilitychange',() => { if (document.hidden && played) finish(); });
  reduced.addEventListener('change',() => { if (reduced.matches) { played = true; finish(); } settleDrawer(); });
  followHash();
})();
