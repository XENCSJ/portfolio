/* INDEX: retain the five logo treatments, with a short return entrance.
   The original logo is visible with no script, or if SVG measurement fails. */
(() => {
  'use strict';
  const root = document.documentElement;
  const stage = document.querySelector('body.home-page .logo-stage');
  const image = stage?.querySelector('.center-logo');
  const source = stage?.querySelector('.xen-precision-trace');
  if (!image || !source) return;
  const durations = {'original':2500, 'sequential-trace':2800, 'soft-reveal':3500, 'reverse-trace':3000, 'dual-reveal':3200};
  const selected = root.dataset.xenIndexSet;
  const name = Object.prototype.hasOwnProperty.call(durations, selected) ? selected : 'original';
  root.dataset.xenIndexSet = name;
  const duration = durations[name];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let returning = false;
  try {
    returning = sessionStorage.getItem('xen:index:entrance') === 'seen';
    sessionStorage.setItem('xen:index:entrance','seen');
  } catch (_) {
    returning = performance.getEntriesByType?.('navigation')[0]?.type === 'back_forward';
  }
  if (returning) {
    root.setAttribute('data-xen-return','');
    stage.classList.add('xh-short-intro');
  }

  // Use the original clipped silhouette and path lengths in all variations.
  function buildTrace() {
    const overlay = source.cloneNode(true);
    overlay.classList.replace('xen-precision-trace','xen-set-trace');
    overlay.querySelector('clipPath').id = 'xen-set-clip';
    const group = overlay.querySelector('g');
    group.setAttribute('clip-path','url(#xen-set-clip)');
    overlay.querySelector('.xen-trace-guide')?.remove();
    const paths = [...group.querySelectorAll('.xen-trace-line')];
    const lengths = [...source.querySelectorAll('.xen-trace-line')].map(p => p.getTotalLength());
    const total = lengths.reduce((a,b) => a+b,0);
    if (!Number.isFinite(total) || total <= 0) throw new Error('Empty XEN symbol');
    let cursor = 200;
    for (let j=0; j<paths.length; j++) {
      const i = name === 'reverse-trace' ? paths.length-1-j : j;
      const path = paths[i];
      let delay = cursor, drawing = lengths[i] / total * (duration-1250);
      cursor += drawing;
      if (name === 'dual-reveal') {
        const coords = path.getAttribute('d').match(/-?\d+(?:\.\d+)?/g).map(Number);
        const xs = coords.filter((_,k) => k%2 === 0);
        const distance = Math.min(Math.min(...xs),2232-Math.max(...xs));
        delay = 200 + Math.max(0,distance) / 1116 * 1600;
        drawing = 850;
      }
      if (name === 'soft-reveal') { delay=100; drawing=1800; }
      path.setAttribute('class','xen-set-line');
      path.removeAttribute('style');
      path.style.setProperty('--xen-draw-delay',delay+'ms');
      path.style.setProperty('--xen-draw-duration',drawing+'ms');
      if (name !== 'soft-reveal') {
        const fill = path.cloneNode(false);
        fill.setAttribute('class','xen-set-fill');
        fill.setAttribute('fill','#fff');
        fill.setAttribute('stroke','none');
        fill.style.setProperty('--xen-fill-delay',(delay+drawing)+'ms');
        group.insertBefore(fill,paths[0]);
      }
    }
    if (name === 'dual-reveal') paths.forEach(path => {
      const copy = path.cloneNode(false);
      copy.style.animationName = 'xen-set-draw-reverse';
      group.append(copy);
    });
    return overlay;
  }

  let timer, trace, played = false;
  function reset() {
    clearTimeout(timer);
    stage.classList.remove('is-precision-tracing','xh-short-intro');
    delete root.dataset.xenIndexState;
    trace?.remove();
  }
  function play() {
    if (reduce.matches || document.hidden || !image.complete || !image.naturalWidth) return;
    played = true;
    reset();
    if (name !== 'original' && !trace) {
      try { trace = buildTrace(); } catch (_) { /* Use the original trace. */ }
    }
    // Restart only the artwork. Never reset the ring or defer link activation.
    void stage.offsetWidth;
    if (trace) {
      root.style.setProperty('--xen-set-duration',duration+'ms');
      stage.append(trace);
      root.dataset.xenIndexState = 'playing';
    } else {
      stage.classList.add('is-precision-tracing');
    }
    timer = setTimeout(reset,(trace ? duration : durations.original)+100);
  }

  stage.setAttribute('aria-label','XENロゴのアニメーションを再生');
  stage.addEventListener('click',play);
  stage.addEventListener('keydown',e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (e.key === 'Enter' && !e.repeat) play();
  });
  stage.addEventListener('keyup',e => {
    if (e.key === ' ') { e.preventDefault(); play(); }
  });
  document.addEventListener('visibilitychange',() => { if (document.hidden) reset(); });
  addEventListener('pagehide',reset);
  if (reduce.addEventListener) reduce.addEventListener('change',reset);
  else reduce.addListener(reset);

  const autoplay = () => { if (!played && !returning) play(); };
  const ready = () => {
    if (image.complete) autoplay();
    else image.addEventListener('load',autoplay,{once:true});
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',ready,{once:true});
  else ready();
})();
