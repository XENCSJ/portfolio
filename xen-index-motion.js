/* INDEX. The two families use the same clipped contours, bilingual text and
   65-second orbit. The rim carries a single flat-ended, fading gold line. */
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
  const strokes = [...source.querySelectorAll('.xen-trace-line')];
  if (!links.length || strokes.length!==23) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const deck = window.xenIndexMotion;
  const durations = {
    'xen-join':2500, 'xen-center':2500,
    original:2500, 'sequential-trace':2800, 'soft-reveal':3500, 'reverse-trace':3000, 'dual-reveal':3200,
    'outline-flow':2900, 'inward-trace':3200, 'bloom-trace':3400, 'ascending-trace':3000, 'mirror-trace':3100
  };
  let name, duration, trace, timer, pending=true;
  const mod=(n,max)=>(n%max+max)%max;
  const svg=(tag,attrs)=>{
    const el=document.createElementNS(source.namespaceURI,tag);
    Object.entries(attrs).forEach(([key,v])=>el.setAttribute(key,v));
    return el;
  };

  // Route times are shared by the pen and the two languages on each link.
  // Only the base orbit moves the links; none of these effects change layout.
  function score(){
    const n=links.length;
    const angles=links.map(a=>180+parseFloat(a.querySelector('textPath').getAttribute('startOffset'))*3.6);
    const index=links.map((_,i)=>i);
    const anchor=side=>links.findIndex(a=>a.dataset.orbitAnchor===side);
    const top=anchor('top'), right=anchor('right'), bottom=anchor('bottom'), left=anchor('left');
    const routes=[], delay=Array(n).fill(Infinity);
    const original=name==='original', soft=name==='soft-reveal', dual=name==='dual-reveal';
    const textTime=original?400:soft?950:name==='bloom-trace'?790:name==='outline-flow'?430:550;
    const step=original?120:(duration-textTime-200)/((dual?Math.ceil(n/2):n)-1);
    const beat=i=>(original?0:200)+step*i;
    const lead=soft?235:original?92:textTime*.245;
    function add(indices,sign,clock){
      const points=indices.map((ix,i)=>{
        const at=clock(i,ix);
        delay[ix]=Math.min(delay[ix],at);
        return {angle:angles[ix],at};
      });
      for(let i=1;i<points.length;i++){
        if(sign*(points[i].angle-points[i-1].angle)<0)points[i].angle+=sign*360;
      }
      routes.push({points,sign});
    }
    // Interpolate measured arc lengths so paired sweeps meet on the same frame.
    function arc(from,to,sign,start,span){
      const count=mod((to-from)*sign,n);
      const ids=Array.from({length:count+1},(_,i)=>mod(from+i*sign,n));
      const length=mod((angles[to]-angles[from])*sign,360);
      add(ids,sign,(_,ix)=>start+span*mod((angles[ix]-angles[from])*sign,360)/length);
    }
    if(name==='inward-trace'){
      const ids=index.map(i=>(i+top)%n);
      add(ids,1,(_,ix)=>135+2200*mod(angles[ix]-angles[top],360)/360);
    }else if(name==='bloom-trace'){
      arc(top,bottom,1,375,2130); arc(top,bottom,-1,375,2130);
    }else if(name==='ascending-trace'){
      arc(bottom,top,1,140,2120); arc(bottom,top,-1,140,2120);
    }else if(name==='mirror-trace'){
      arc(left,top,1,160,2130); arc(left,bottom,-1,160,2130);
      arc(right,top,-1,160,2130); arc(right,bottom,1,160,2130);
    }else if(dual){
      const half=Math.ceil(n/2);
      add(index.slice(0,half),1,beat); add(index.slice(half),1,beat);
    }else if(name==='reverse-trace'){
      add(index.map(i=>mod(-i,n)),-1,beat);
    }else if(name==='outline-flow'){
      add(index,1,i=>130+2020*i/(n-1));
    }else add(index,1,beat);
    links.forEach((a,i)=>{
      a.style.setProperty('--xen-text-delay',delay[i]+'ms');
      a.style.setProperty('--xen-text-duration',textTime+'ms');
    });
    return {routes,beat,lead,step};
  }
  // Map the 23 real contours to the original 15 beats. Each centre cut is
  // clipped with the source even-odd mask, retaining all negative space.
  const phrases=[0,1,1.5,2,3,4,5,4.5,6,6.25,6.75,6.75,7.3,7.3,8,9,9.5,10,11,12,12.5,13,14];
  const paired=[0,3,4,5,0,1,2,1.5,6,6.3,6.6,6.6,6.9,6.9,7,2,1.5,1,2.75,5,4,3,2.75];
  const groups=[
    [0], [1,2,3], [4],
    [5,7,6], [8,9,10,11,12,13,14], [15,16,17],
    [18], [19,20,21], [22]
  ];
  const lengths=strokes.map(p=>p.getTotalLength());
  function scoreMark(beat){
    const soft=name==='soft-reveal', dual=name==='dual-reveal', backwards=name==='reverse-trace';
    const plan=lengths.map((len,i)=>{
      const delay=beat((dual?paired:phrases)[backwards?22-i:i]);
      const draw=Math.min(soft?840:480,(soft?490:205)+len*.068);
      return {delay,draw,fill:delay+draw*(dual ? .46 : .72),both:dual};
    });
    function glyph(g,start,gap,tempo,hold,style='',back=false,fillTime=390){
      const order=back?groups[g].slice().reverse():groups[g];
      order.forEach((i,j)=>{
        const delay=start+j*gap, draw=tempo+Math.min(275,lengths[i]*.071);
        plan[i]={delay,draw,fill:delay+draw*.64+hold,style,fillTime};
      });
    }
    switch(name){
      case 'outline-flow': {
        // Continuous white stroke, alternating direction on each row. Ink
        // remains as an outline until the pen reaches the final row.
        const order=[0,1,2,5,4,3,6,7,8].flatMap(g=>groups[g]);
        const sum=lengths.reduce((a,b)=>a+b,0);
        let t=130;
        order.forEach((i,j)=>{
          const draw=2020*lengths[i]/sum;
          plan[i]={delay:t,draw,fill:1910+495*j/(order.length-1),style:'xh-white',fillTime:435};
          t+=draw;
        });
        break;
      }
      case 'inward-trace':
        // North, clockwise around the perimeter, then the centre X.
        [1,2,5,8,7,6,3,0].forEach((g,j)=>glyph(g,135+275*j,70,250,50,'',g===7||g===3));
        glyph(4,2290,41,235,15);break;
      case 'bloom-trace':
        // The centre resolves first. Its four neighbouring sets of bars
        // open outwards, with the diagonal letters last.
        glyph(4,90,63,510,90,'xh-soft',false,730);
        [1,7,3,5].forEach((g,j)=>glyph(g,690+j*160,134,490,18,'xh-soft',g===1||g===3,710));
        [0,4,18,22].forEach((i,j)=>{
          const delay=1510+j*190;
          plan[i]={delay,draw:735,fill:delay+395,style:'xh-soft',fillTime:675};
        });
        break;
      case 'ascending-trace':
        // Follow the lower arc upwards. Fine contours run in reverse.
        [7,6,8,4,3,5,1,0,2].forEach((g,j)=>{
          const at=[125,365,430,945,1160,1240,1810,2085,2150][j];
          glyph(g,at,g===4?51:78,265,7,'xh-reverse',true);
        });
        break;
      case 'mirror-trace':
        // Pair the outer left and right edges before joining at the X.
        [3,5].forEach(g=>glyph(g,145,191,314,110,g===5?'xh-reverse':'',g===5));
        [0,2,6,8].forEach((g,j)=>glyph(g,780+(j>1?245:0),0,380,50,j%2?'xh-reverse':''));
        [1,7].forEach(g=>glyph(g,1530,127,255,5,g===7?'xh-reverse':'',g===7));
        glyph(4,2080,42,230,40);break;
    }
    return plan;
  }
  function buildTrace({beat}){
    const overlay=source.cloneNode(true);
    overlay.classList.replace('xen-precision-trace','xen-set-trace');
    overlay.querySelector('clipPath').id='xen-set-clip';
    const group=overlay.querySelector('g');
    group.setAttribute('clip-path','url(#xen-set-clip)');
    const paths=[...group.querySelectorAll('.xen-trace-line')];
    const fills=svg('g',{stroke:'none',fill:'#fff'});
    group.insertBefore(fills,paths[0]);
    const plan=scoreMark(beat);
    paths.forEach((path,i)=>{
      const {delay,draw,both,fill,style,fillTime=390}=plan[i];
      path.setAttribute('class',style?'xen-set-line '+style:'xen-set-line');
      path.removeAttribute('style');
      path.style.setProperty('--xen-draw-delay',delay+'ms');
      path.style.setProperty('--xen-draw-duration',draw+'ms');
      if(both){
        const back=path.cloneNode(false);
        back.style.animationName='xen-set-draw-reverse';
        group.append(back);
      }
      const part=svg('path',{d:path.getAttribute('d'),class:'xen-set-fill'});
      part.style.setProperty('--xen-fill-delay',Math.min(fill,duration-fillTime-30)+'ms');
      part.style.setProperty('--xen-fill-time',fillTime+'ms');
      fills.append(part);
    });
    return overlay;
  }
  // Use the same 172-unit fade on every route, in local SVG coordinates.
  function drawOrbit({routes,lead,step}){
    if(!orbit.animate)return;
    const layer=svg('g',{'aria-hidden':'true','pointer-events':'none',class:'xh-ink'});
    const gradient=svg('linearGradient',{
      id:'xh-gold-line',gradientUnits:'userSpaceOnUse',
      x1:590,y1:300,x2:540.471,y2:137.908
    });
    for(const [offset,opacity] of [[0,1],[.28,.94],[.61,.62],[.89,.16],[1,0]]){
      gradient.append(svg('stop',{offset,'stop-color':'#E7C78C','stop-opacity':opacity}));
    }
    const defs=svg('defs',{});
    defs.append(gradient);
    layer.append(defs);
    orbit.append(layer);
    const meet=['ascending-trace','bloom-trace','mirror-trace'].includes(name);
    for(const {points,sign} of routes){
      if(!points.length)continue;
      const arm=svg('g',{class:'xh-arm'});
      const pen=svg('g',sign<0?{transform:'translate(0 600) scale(1 -1)'}:{});
      const line=svg('path',{
        d:'M540.471 137.908 A290 290 0 0 1 590 300',
        fill:'none',stroke:'url(#xh-gold-line)','stroke-width':3,'stroke-linecap':'butt'
      });
      // Keep each flat end 0.45 degrees from the meeting point, before mirroring.
      if(meet)line.setAttribute('transform','rotate(-0.45 300 300)');
      pen.append(line);
      arm.append(pen);layer.append(arm);
      const start=points[0], last=points[points.length-1];
      const end=Math.min(duration,last.at+lead+(meet?200:step*1.45));
      const key=(a,t,opacity)=>({transform:'rotate('+a+'deg)',offset:t/end,opacity});
      const keys=[key(start.angle-(meet?0:sign*15),0,0)];
      if(meet)keys.push(key(start.angle,start.at,0));
      points.forEach(({angle,at})=>keys.push(key(angle,at+lead,1)));
      keys.push(key(last.angle+(meet?0:sign*28),end,0));
      arm.animate(keys,{duration:end,fill:'both'});
    }
  }

  // A new SVG on each draw restarts the keyframes even after rapid taps.
  // Use the same seven centre contours and sixteen perimeter paths as INDEX.
  function buildWordmark(){
    const template=document.createElement('template');
    template.innerHTML=name==='xen-join' ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2232 2293" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" fill="#fff" class="xen-letter-mark" aria-hidden="true" focusable="false">
<defs><clipPath id="xj-crop" clipPathUnits="userSpaceOnUse"><rect width="730" height="730"/></clipPath><clipPath id="xj-n-shape" clipPathUnits="userSpaceOnUse">
<path d="M0 0H77.08L621 543.92V0H730V730H652.92L109 186.08V730H0Z"/></clipPath></defs>
<g class="xj-building"><g transform="translate(1115.5 1146.5)"><g class="xj-word"><g transform="translate(-365 -365)"><g class="xj-left"><g clip-path="url(#xj-crop)">
<path class="xj-xa" d="M0 0L730 730" stroke="#fff" fill="none" stroke-width="109" stroke-dasharray="1032.376 1042.376" stroke-linecap="butt"/>
<path class="xj-xb" d="M730 0L0 730" stroke="#fff" fill="none" stroke-width="109" stroke-dasharray="1032.376 1042.376" stroke-linecap="butt"/></g></g>
<g transform="translate(0 365)"><rect class="xj-es" x="0" y="-365" width="109" height="730"/></g><rect class="xj-et" x="0" y="0" width="730" height="109"/><rect class="xj-em" x="0" y="310.5" width="730" height="109"/><rect class="xj-eb" x="0" y="621" width="730" height="109"/><g class="xj-right"><g clip-path="url(#xj-n-shape)"><g class="xj-overlap"><g transform="translate(0 730)"><rect class="xj-nl" x="0" y="-730" width="109" height="730"/></g>
<path class="xj-nd" d="M0 0L730 730" stroke="#fff" fill="none" stroke-width="109" stroke-dasharray="1032.376 1042.376" stroke-linecap="butt"/></g>
<g transform="translate(621 730)"><rect class="xj-nr" x="0" y="-730" width="109" height="730"/></g></g></g></g></g></g></g>
<path class="xj-square" fill-rule="evenodd" data-square=""/>
<g class="xj-appear"><g transform="translate(1115.5 1146.5)"><g class="xj-zen"><g transform="translate(-1115.5 -1146.5)">
<path fill-rule="evenodd" data-zen=""/></g></g></g></g>
</svg>` : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2232 2293" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" fill="#fff" class="xen-letter-mark" aria-hidden="true" focusable="false">
<g transform="translate(750.5 781.5)">
<path class="xc-x" d="M0 0H77.08L365 287.92L652.92 0H730V77.08L442.08 365L730 652.92V730H652.92L365 442.08L77.08 730H0V652.92L287.92 365L0 77.08Z"/>
<path class="xc-e" d="M0 0H730V109H109V310.5H730V419.5H109V621H730V730H0Z"/>
<path class="xc-n" d="M0 0H77.08L621 543.92V0H730V730H652.92L109 186.08V730H0Z"/></g>
<path class="xc-square" fill-rule="evenodd" data-square=""/>
<g class="xc-appear"><g transform="translate(1115.5 1146.5)"><g class="xc-zen"><g transform="translate(-1115.5 -1146.5)">
<path fill-rule="evenodd" data-zen=""/></g></g></g></g>
</svg>`;
    const mark=template.content.firstElementChild;
    const paths=strokes.map(path=>path.getAttribute('d'));
    mark.querySelector('[data-square]').setAttribute('d',paths.slice(8,15).join(' '));
    const zen=mark.querySelector('[data-zen]');
    if(name==='xen-center'){
      const shape=indices=>indices.map(i=>paths[i]).join(' ');
      // Only the four corners take part in the final zoom.
      zen.setAttribute('d',shape([0,4,18,22]));
      // Match the fade-ins of xc-x, xc-e and xc-n, keeping every row lit.
      const rows=[
        [[3,6,15,19],0,125],
        [[2,7,16,20],480,120],
        [[1,5,17,21],1010,120]
      ];
      for(const [indices,delay,fade] of rows){
        const row=svg('path',{d:shape(indices)});
        row.style.animation=`xc-appear ${fade}ms cubic-bezier(.333333,0,.666667,1) ${delay}ms both`;
        mark.append(row);
      }
    }else{
      zen.setAttribute('d',paths.slice(0,8).concat(paths.slice(15)).join(' '));
    }
    return mark;
  }

  function reset(){
    clearTimeout(timer);
    stage.classList.remove('is-precision-tracing');
    delete root.dataset.xenIndexState;
    trace?.remove();
    trace=null;
    orbit.querySelector('.xh-ink')?.remove();
    root.dataset.xenIntro='complete';
  }
  function play(next=false){
    if(document.hidden||!image.complete){pending=true;return;}
    pending=false;
    reset();
    if(reduce.matches||!image.naturalWidth)return;
    try{
      const selected=next&&deck?deck.next():root.dataset.xenIndexSet;
      name=Object.prototype.hasOwnProperty.call(durations,selected)?selected:'original';
      root.dataset.xenIndexSet=name;
      duration=durations[name];
      const timing=score();
      if(name==='xen-join'||name==='xen-center')trace=buildWordmark();
      else if(name!=='original')trace=buildTrace(timing);
      void stage.offsetWidth;
      root.style.setProperty('--xen-set-duration',duration+'ms');
      if(trace)stage.append(trace);
      else stage.classList.add('is-precision-tracing');
      root.dataset.xenIndexState='playing';
      timer=setTimeout(reset,duration+90);
      try{drawOrbit(timing)}catch{/* The original drawing works without the rim stroke. */}
    }catch{reset();}
  }
  const again=()=>play(true), ready=()=>{if(pending)play();};
  stage.setAttribute('aria-label',deck?.fixed?'XENロゴのアニメーションを再生':'XENロゴの次のアニメーションを再生');
  stage.addEventListener('click',again);
  stage.addEventListener('keydown',e=>{
    if(e.key!=='Enter' && e.key!==' ')return;
    e.preventDefault();if(e.key==='Enter'&&!e.repeat)again();
  });
  stage.addEventListener('keyup',e=>{if(e.key===' '){e.preventDefault();again();}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();else ready();});
  addEventListener('pagehide',reset);
  addEventListener('pageshow',e=>{if(e.persisted)again();});
  if(reduce.addEventListener)reduce.addEventListener('change',reset);else reduce.addListener(reset);
  if(!image.complete){image.addEventListener('load',ready,{once:true});image.addEventListener('error',reset,{once:true});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})();
