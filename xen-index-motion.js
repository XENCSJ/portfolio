/* INDEX: the paths of the original mark and the bilingual orbit share a score.
   Each visit (including a cached Back) plays one complete, finite entrance. */
(() => {
  'use strict';
  const root = document.documentElement;
  const wheel = document.querySelector('body.home-page .wheel');
  const stage = wheel?.querySelector('.logo-stage');
  const image = stage?.querySelector('.center-logo');
  const source = stage?.querySelector('.xen-precision-trace');
  const orbit = wheel?.querySelector('.orbit');
  if (!image || !source || !orbit) return;
  const links = [...orbit.querySelectorAll(':scope > a')];
  if (!links.length) return;
  const durations = {original:2500, 'sequential-trace':2800, 'soft-reveal':3500, 'reverse-trace':3000, 'dual-reveal':3200};
  const selected = root.dataset.xenIndexSet;
  const name = Object.prototype.hasOwnProperty.call(durations,selected) ? selected : 'original';
  root.dataset.xenIndexSet = name;
  const duration = durations[name], original = name==='original', reverse = name==='reverse-trace';
  const dual = name==='dual-reveal', soft = name==='soft-reveal';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const svg = (tag,attrs) => {
    const node = document.createElementNS(source.namespaceURI,tag);
    for(const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
    return node;
  };
  // Use the measured bilingual label centres, not an assumed 24-degree spacing.
  function score() {
    const angles=links.map(a=>180+parseFloat(a.querySelector('textPath').getAttribute('startOffset'))*3.6);
    const order=links.map((_,i)=>reverse?(links.length-i)%links.length:i);
    const routes=[order];
    if(dual) {
      const half = Math.ceil(links.length/2);
      routes.push(order.splice(half));
    }
    const count=routes[0].length;
    const textTime=original?400:soft?950:550;
    const step=original?120:(duration-textTime-200)/Math.max(count-1,1);
    const beat=i=>(original?0:200)+step*i;
    for(const route of routes) route.forEach((index,i)=>{
      links[index].style.setProperty('--xen-text-delay',beat(i)+'ms');
      links[index].style.setProperty('--xen-text-duration',textTime+'ms');
    });
    return {routes,beat,angles,step};
  }

  // Source contours run top left to bottom right. Join the short bars and
  // interior cuts of the X into 15 phrases, each cued by its orbit label.
  const phrases=[0,1,1.5,2,3,4,5,4.5,6,6.25,6.75,6.75,7.3,7.3,8,9,9.5,10,11,12,12.5,13,14];
  const paired=[0,3,4,5,0,1,2,1.5,6,6.3,6.6,6.6,6.9,6.9,7,2,1.5,1,2.75,5,4,3,2.75];
  function buildTrace({beat}) {
    const overlay=source.cloneNode(true);
    overlay.classList.replace('xen-precision-trace','xen-set-trace');
    overlay.querySelector('clipPath').id='xen-set-clip';
    const group=overlay.querySelector('g');
    group.setAttribute('clip-path','url(#xen-set-clip)');
    const paths=[...group.querySelectorAll('.xen-trace-line')];
    const strokes=[...source.querySelectorAll('.xen-trace-line')];
    const sequence=dual?paired:phrases;
    const fills=svg('g',{stroke:'none',fill:'#fff'});
    group.insertBefore(fills,paths[0]);
    paths.forEach((path,i)=>{
      const k=reverse?paths.length-i-1:i;
      const position=sequence[k]??0;
      const delay=beat(position);
      const drawing=Math.min(soft?840:480, (soft?490:205)+strokes[i].getTotalLength()*.068);
      path.setAttribute('class','xen-set-line');
      path.removeAttribute('style');
      path.style.setProperty('--xen-draw-delay',delay+'ms');
      path.style.setProperty('--xen-draw-duration',drawing+'ms');
      if(dual){
        const back=path.cloneNode(false);
        back.style.animationName='xen-set-draw-reverse';
        group.append(back);
      }
      const part=svg('path',{d:path.getAttribute('d'),class:'xen-set-fill'});
      const fillStart=Math.min(delay+drawing*(dual ? .46 : .72),duration-420);
      part.style.setProperty('--xen-fill-delay',fillStart+'ms');
      fills.append(part);
    });
    return overlay;
  }

  // A tapered nib passes each label just as it lights up. Keeping it in the
  // orbit's own SVG makes it follow the existing spin, hover pause and resize.
  function drawOrbit({routes,beat,angles,step}) {
    if(!orbit.animate || angles.some(a=>!Number.isFinite(a)))return;
    const layer=svg('g',{'aria-hidden':'true','pointer-events':'none',class:'xh-ink'});
    const gradient=svg('linearGradient',{id:'xh-foil',x1:'0',y1:'0',x2:'0',y2:'1'});
    [[0,'#c9aa78',0],[.65,'#d9b478',.6],[1,'#ffeac9',1]].forEach(([offset,color,opacity])=>{
      gradient.append(svg('stop',{offset,'stop-color':color,'stop-opacity':opacity}));
    });
    layer.append(gradient);
    orbit.append(layer);
    const direction=reverse?-1:1;
    for(const route of routes) {
      if(!route.length)continue;
      const arm=svg('g',{class:'xh-arm'});
      const pen=svg('g',reverse?{transform:'translate(0 600) scale(1 -1)'}:{});
      pen.append(svg('path',{d:'M 522.16 113.59 A 290 290 0 0 1 591.1 300 L 588.9 300 A 290 290 0 0 0 522.16 113.59 Z',fill:'url(#xh-foil)'}));
      pen.append(svg('circle',{cx:590,cy:300,r:5.2,fill:'#efc584',opacity:'.16'}));
      pen.append(svg('circle',{cx:590,cy:300,r:2.35,fill:'#ffedcd'}));
      arm.append(pen);layer.append(arm);
      const points=route.map(i=>angles[i]);
      for(let i=1;i<points.length;i++) {
        if(direction*(points[i]-points[i-1])<0)points[i]+=direction*360;
      }
      const lead=soft?235:original?92:135;
      const end=Math.min(duration,beat(route.length-1)+lead+step*1.45);
      const key=(angle,time,opacity)=>({transform:'rotate('+angle+'deg)',offset:time/end,opacity});
      const keys=[key(points[0]-direction*15,0,0)];
      points.forEach((angle,i)=>keys.push(key(angle,beat(i)+lead,1)));
      keys.push(key(points.at(-1)+direction*28,end,0));
      arm.animate(keys,{duration:end,fill:'both'});
    }
  }

  let timer,trace,pending=true;
  function reset() {
    clearTimeout(timer);
    stage.classList.remove('is-precision-tracing');
    delete root.dataset.xenIndexState;
    trace?.remove();
    orbit.querySelector('.xh-ink')?.remove();
    root.dataset.xenIntro='complete';
  }
  function play() {
    if(document.hidden || !image.complete){pending=true;return;}
    pending=false;
    reset();
    if(reduce.matches || !image.naturalWidth)return;
    try {
      const timing=score();
      if(!original)trace=buildTrace(timing);
      // Flush once so tapping, including during playback, restarts both tracks.
      void stage.offsetWidth;
      root.style.setProperty('--xen-set-duration',duration+'ms');
      if(trace)stage.append(trace);
      else stage.classList.add('is-precision-tracing');
      root.dataset.xenIndexState='playing';
      timer=setTimeout(reset,duration+90);
      try{drawOrbit(timing)}catch{/* Optional glint. The artwork plays independently. */}
    } catch {reset();}
  }
  stage.setAttribute('aria-label','XENロゴのアニメーションを再生');
  stage.addEventListener('click',play);
  stage.addEventListener('keydown',e=>{
    if(e.key!=='Enter' && e.key!==' ')return;
    e.preventDefault();if(e.key==='Enter'&&!e.repeat)play();
  });
  stage.addEventListener('keyup',e=>{if(e.key===' '){e.preventDefault();play();}});
  const ready=()=>{if(pending)play();};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();else ready();});
  addEventListener('pagehide',reset);
  addEventListener('pageshow',e=>{if(e.persisted)play();});
  if(reduce.addEventListener)reduce.addEventListener('change',reset);else reduce.addListener(reset);
  if(!image.complete){image.addEventListener('load',ready,{once:true});image.addEventListener('error',reset,{once:true});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})();
