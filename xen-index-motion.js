/* XEN INDEX · One finite animation per visit. The original SVG paths and
   measured bilingual links share one timeline. No hit areas are replaced. */
(() => {
'use strict';
const root=document.documentElement, wheel=document.querySelector('.home-page .wheel');
if(!wheel)return;
const $=s=>wheel.querySelector(s),all=s=>Array.from(wheel.querySelectorAll(s));
const stage=$('.logo-stage'),img=$('.center-logo'),orbit=$('.orbit'),items=all('.orbit > a');
const source=$('.xen-precision-trace'), reduce=matchMedia('(prefers-reduced-motion: reduce)');
const deck=window.xenIndexMotion;
if(!stage || !img || !orbit || !source || !items.length || !deck)return;
const labels=items.map(item=>item.querySelector('.orbit-en'));
const textPaths=labels.map(el=>el.querySelector('textPath'));
const anchor=Math.max(0,items.findIndex(it=>it.dataset.orbitAnchor==='top'));
const durations=[3200,3500,3350,3400,3400,3400,3400,3400,3400,3400];
const gold='#e6c589',cream='#fff5d6',wrap=a=>(a%360+360)%360;
function build(mode,ink){

const D=Math.PI/180, clamp=x=>Math.max(0,Math.min(x,1)),smooth=x=>{x=clamp(x);return (3-2*x)*x*x},out=x=>1-(1-clamp(x))**3;
const f=(t,s,d)=>smooth((t-s)/d), pulse=(t,s,d,h,e)=>f(t,s,d)*(1-f(t,s+d+h,e));
const pt=(a,r)=>[300+r*Math.cos(a*D),300+r*Math.sin(a*D)];
const arc=(a,b,r)=>'M'+pt(a,r)+'A'+r+' '+r+' 0 '+(Math.abs(b-a)>180?1:0)+' '+(b>a?1:0)+' '+pt(b,r);
function svg(tag,attrs={},parent=ink){const e=document.createElementNS(ink.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);parent.append(e);return e}
const val=(el,k,v)=>el.setAttribute(k,v),fade=(el,x)=>val(el,'opacity',clamp(x)); 
const defs=svg('defs');
const light=svg('radialGradient',{id:'glow'},defs);
for(const [p,o] of [[0,1],[.12,.77],[.32,.36],[.58,.095],[1,0]])svg('stop',{offset:p,'stop-color':p<.2?cream:'#ffb448','stop-opacity':o},light);
const gleam=svg('linearGradient',{id:'gleam',gradientUnits:'userSpaceOnUse',x1:-310,x2:310,y1:-70,y2:70},defs);
for(const [a,b]of [[0,0],[.35,0],[.48,.2],[.52,.84],[.565,.25],[.63,0],[1,0]])svg('stop',{offset:a,'stop-color':'#ecc07c','stop-opacity':b},gleam);
function spark(parent=ink,scale=1){
 const g=svg('g',{opacity:0},parent);
 svg('circle',{r:17*scale,fill:'url(#glow)',opacity:.7},g);
 svg('circle',{r:1.58*scale,fill:'#fff9df'},g);
 svg('path',{d:'M-12 0L-.65 -.55L0 -7L.65 -.55L12 0L.65 .55L0 7L-.65 .55Z',fill:'#ffecc2',opacity:.9,transform:'scale('+scale+')'},g);
 return (x,y,v,a=0)=>{fade(g,v);if(v>0)val(g,'transform','translate('+x+' '+y+') rotate('+a+')')};
}
const paper=svg('g'),ring=svg('g'),construct=svg('g'),outer=svg('g');
const layout=[-1,1].flatMap(sign=>[0,1].map(vertical=>{
 const cross=300+57.5*sign;
 const line=svg('line',{opacity:0,stroke:'#c69a5b','stroke-width':.6},paper);
 return (t,s)=>{
  const q=out((t-s)/840)*185;fade(line,pulse(t,s,200,710,740)*.44);
  const v=vertical?[cross,300-q,cross,300+q]:[300-q,cross,300+q,cross];
  ['x1','y1','x2','y2'].forEach((k,i)=>val(line,k,v[i]));
 };
}));
const crosses=[];
for(let a of [-1,1])for(let b of [-1,1])crosses.push(svg('path',{opacity:0,d:'M-4 0H4M0 -4V4',transform:'translate('+(300+57.5*a)+' '+(300+57.5*b)+')',stroke:'#e0ba78','stroke-width':.86},paper));
const cord=Array.from({length:4},()=>{
 const train=svg('line',{stroke:gold,'stroke-width':.96,'stroke-linecap':'round'},construct);
 const star=spark(outer,1.04);
 return (a,s,e,v)=>{
  fade(train,v*.72);if(v>0){
   const points=[...pt(a,s),...pt(a,e)];['x1','y1','x2','y2'].forEach((k,i)=>val(train,k,points[i]));
  }
  star(...pt(a,e),v,a);
 };
});
const sweep=Array.from({length:4},()=>{
 const trail=svg('g',{fill:'none',stroke:gold,'stroke-linecap':'round'},ring);
 const guide=svg('path',{'stroke-width':.8},trail);
 const tails=[23,14,6].map((_,i)=>svg('path',{stroke:i===2?cream:gold,'stroke-width':.75+i*.46,opacity:[.42,.65,.94][i]},trail));
 const star=spark(ring,1.2);
 return (start,span,p,vis)=>{
  const a=start+span*p,dir=Math.sign(span);
  fade(trail,vis);
  if(vis>0){
   val(guide,'d',arc(start,a,290));fade(guide,.4);
   tails.forEach((el,i)=>val(el,'d',arc(a-dir*Math.min(Math.abs(span*p),[27,14,5][i]),a,290)));
  }
  star(...pt(a,290),vis,a+90);
 };
});
const ticks=items.map((_,i)=>svg('line',{stroke:gold,'stroke-width':1.1},ring));
const scale=324/2293;
const logo=svg('g',{transform:'translate(300 300) scale('+scale+') translate(-1116 -1146.5)'});
const silhouette=$('.xen-precision-trace clipPath path').getAttribute('d');
const marks=svg('g',{'clip-path':'url(#xen-precision-clip)'},logo);
const guide=svg('path',{d:silhouette,fill:'none',stroke:'#ecd3a0','stroke-width':12,'fill-rule':'evenodd'},marks);
const fills=svg('g',{},marks),edges=svg('g',{},marks),pinpoints=svg('g');
const orderA=[1560,850,1010,1170,1560,850,1170,1010,75,130,190,190,190,190,130,1170,1010,850,1560,1170,1010,850,1560];
const orderB=[410,140,230,320,410,980,1170,1080,2070,2210,2260,2260,2320,2320,2390,1170,1080,980,1440,1740,1830,1920,1440];

// These layers sit behind the mark. The outer 60 units stay clear for links.
function geometricEffect(mode,layer){
 const line=(d,w=1,c=gold,o=1,g=layer)=>svg('path',{d,fill:'none',stroke:c,'stroke-width':w,opacity:o,'stroke-linecap':'round'},g);
 const rotate=(e,a)=>val(e,'transform','rotate('+a+' 300 300)');
 if(mode===3){
   // Meridian. The compass follows the lettering through a complete revolution.
   const dial=svg('g',{},layer);
   for(const r of [205,211,228])svg('circle',{cx:300,cy:300,r,stroke:gold,'stroke-width':.8,fill:'none',opacity:.48},dial);
   for(const count of [0,1]){
     let d='';
     for(let i=0;i<120;i++){
       if(+(i%5===0)!==count)continue;
       d+='M'+pt(i*3,225)+'L'+pt(i*3,i%15===0?201:count?211:219);
     }
     line(d,count?1.5:.85,count?cream:gold,count?.94:.6,dial);
   }
   const needle=svg('g',{},layer), tip=spark(needle,1);
   svg('path',{d:'M82 300L300 285L519 300L300 315Z',fill:'#caa772','fill-opacity':.14,stroke:gold,'stroke-width':1},needle);
   svg('path',{d:'M300 285L519 300H300ZM82 300H300V315Z',fill:gold,opacity:.56},needle);
   svg('circle',{cx:300,cy:300,r:7,fill:'#1b160f',stroke:cream},needle);
   tip(519,300,1);
   return (t,top)=>{
     fade(layer,pulse(t,0,325,1750,620));
     rotate(dial,top-29*(1-out(t/1600)));
     rotate(needle,top+360*clamp((t-100)/2040));
   };
 }
 if(mode===4){
   // Drafting sheet: measured construction grid and a travelling section line.
   let grid='';
   for(let j=0;j<15;j++) {
     const k=124+j*25.14;
     grid+='M124 '+k+'H476M'+k+' 124V476';
   }
   const graph=line(grid,.65,'#d5ba8d',.3);
   const dims=[-1,1].flatMap(a=>[-1,1].map(b=>{
     const x=300+a*176,y=300+b*176;
     return line('M'+(x-a*35)+' '+y+'H'+x+'V'+(y-b*35)+'M'+(x-5)+' '+(y-5)+'l10 10M'+(x+5)+' '+(y-5)+'l-10 10',1.6,cream);
   }));
   const pen=svg('g',{},layer);
   line('M0 111V489M-5 120L5 120M-5 480H5',1.35,cream,.9,pen);
   line('M-9 124V476',.8,gold,.45,pen);
   const p1=spark(pen,1),p2=spark(pen,1);p1(0,124,1);p2(0,476,1);
   const diagonals=line('M124 124L476 476M124 476L476 124',.75,gold);
   return t=>{
     fade(graph,pulse(t,40,410,1420,740)*.32);fade(diagonals,pulse(t,250,250,660,750)*.7);
     dims.forEach((e,i)=>fade(e,pulse(t,120+i*78,210,1430,645)));
     val(pen,'transform','translate('+(118+364*clamp((t-120)/2000))+' 0)');
     fade(pen,pulse(t,60,110,1880,280));
   };
 }
 if(mode===5){
   // Constellation. Draw each chord once, then let it dissolve into the letters.
   const verts=[-90,54,198,342,126,270].map(a=>pt(a,222));
   const points=verts.slice(0,5).map((p,i)=>{
     const b=verts[i+1], chord=line('M'+p+'L'+b,1.2), head=spark(layer,.98);
     val(chord,'pathLength',1);val(chord,'stroke-dasharray','1 1');
     return t=>{
       const s=i*370+90, q=f(t,s,435);
       val(chord,'stroke-dashoffset',1-q);
       fade(chord,.85*pulse(t,s,140,600,850));
       head(p[0]+(b[0]-p[0])*q,p[1]+(b[1]-p[1])*q,pulse(t,s,80,370,320),54+144*i);
     };
   });
   const stars=Array.from({length:45},(_,i)=>{
     const star=spark(layer,i<5?1.18:.15+(i%7)/15);
     const [x,y]=i<5?verts[i]:pt(i*137.5,48+((i*37)%177));
     return t=>star(x,y,pulse(t,i<5?i*370:(i*167)%1540,145,180+i%3*105,620),i*33+t/9);
   });
   return t=>{points.forEach(fn=>fn(t));stars.forEach(fn=>fn(t))};
 }
 // Prism. Eight faceted kites fold out of the centre, refract, then nest in the mark.
 const facets=Array.from({length:8},(_,i)=>{
   const g=svg('g',{},layer), h=i%2;
   svg('path',{d:'M0 0L122 -50L216 0L122 50Z',fill:h?'#ddb373':'#fff4d9','fill-opacity':h?.22:.09,stroke:gold,'stroke-width':1.25},g);
   svg('path',{d:'M0 0L122 50L216 0Z',fill:h?'#f9ddac':'#b57948','fill-opacity':.29},g);
   line('M0 0H216M122 -50V50M78 -32L152 34',.95,cream,.83,g);
   const s=spark(g,.83);s(216,0,1);
   return t=>{
     const q=out((t-i*32)/970), fall=f(t,1320+(i%2)*220,890);
     fade(g,pulse(t,i*32,225,1110,810));
     val(g,'transform','translate(300 300) rotate('+(45*i-60*(1-q)+45*fall)+') scale('+(q*(1-.74*fall))+','+(q*(1-fall*.96))+')');
   };
 });
 return t=>facets.forEach(fn=>fn(t));
}

// The leaf spines fold onto the two diagonals of the central X.
function petalEffect(mode, layer) {
 if(mode===9){
  const bloom=svg('g',{'stroke-linejoin':'round','stroke-linecap':'round'},layer);
  const edge='M175 0C214 -27 202 -80 149 -79C84 -78 55 -16 4 0';
  const leaf=edge+'C55 16 84 78 149 79C202 80 214 27 175 0Z';
  const vein='M4 0Q83 -4 175 0M56 -1Q86 -43 140 -58M93 -2Q122 -34 176 -42M122 -1Q146 -18 168 -17';
  const petals=Array.from({length:4},(_,i)=>{
   const g=svg('g',{},bloom);
   const tone=svg('path',{d:leaf,fill:'#dfa143'},g);
   const outline=svg('g',{stroke:cream,fill:'none','stroke-width':1.6,'stroke-dasharray':'1 1'},g);
   const veins=svg('g',{stroke:gold,fill:'none','stroke-width':.96,'stroke-dasharray':'1 1'},g);
   for(const sign of [1,-1]){
    const transform='scale(1 '+sign+')';
    svg('path',{d:edge,transform,pathLength:1},outline);
    svg('path',{d:vein,transform,pathLength:1},veins);
    svg('path',{d:'M178 0C222 -26 208 -91 145 -88Q91 -84 45 -32',transform,pathLength:1,'stroke-width':.8,opacity:.55,stroke:gold},outline);
   }
   const tip=spark(g,1.28);
   return t=>{
    const draw=f(t,i*68,925),fold=f(t,1370+42*i,850);
    val(g,'transform','rotate('+(-135+90*i)+') scale('+(1-.78*fold)+' '+(.66+.34*draw-.94*fold)+')');
    val(outline,'stroke-dashoffset',1-draw);
    val(veins,'stroke-dashoffset',1-f(t,400+i*68,810));
    fade(veins,.88*(1-fold));
    fade(tone,.14*pulse(t,500+i*68,620,140,620));
    tip(175-165*f(t,840+i*68,1020),0,pulse(t,i*68,205,1100,585));
   };
  });
  return t=>{
   fade(layer,pulse(t,0,180,1600,520));
   if(t>2300)return;
   val(bloom,'transform','translate(300 300) rotate('+(-15*(1-out(t/1270)))+')');
   petals.forEach(draw=>draw(t));
  };
 }

 // A dry brush has intermittent bristles and sheds flecks along the outer edge.
 // Build all of the fibres only once and uncover them under one curved nib.
 let id='xen-enso-clip';
 while(document.getElementById(id))id+='x';
 const clip=svg('clipPath',{id},layer);
 const reveal=svg('path',{},clip);
 const stroke=svg('g',{'clip-path':'url(#'+id+')'},layer);
 const at=(theta,r)=>pt(theta,r).map(n=>n.toFixed(1)).join(' ');
 const spine=u=>201-10*u+4*Math.sin(u*11)+3*Math.sin(7*u*u);
 const point=(u,h)=>{
  const w=(.38+.82*Math.sin(u*Math.PI)**.5+.26*Math.sin(u*16)+.13*Math.sin(u*27))*(1-.57*f(u,.64,.34));
  return at(180+350*u,spine(u)+h*w+.66*Math.cos(70*u+h)+.38*Math.sin(147*u+h));
 };
 // Unbroken and fragmented strokes track the same uneven, tapering curve.
 for(let i=-8;i<=8;i++){
  const h=i*1.46,a=.002*Math.abs(i),b=1-.1*(1+Math.cos(i*3.6))-.005*Math.abs(i);
  const strand=(j,s)=>point(a+(b-a)*j/78,h+s*(i%3 ? .92 : .66));
  const path=[];
  for(let j=0;j<=78;j++)path.push(strand(j,1));
  for(let j=78;j>=0;j--)path.push(strand(j,-1));
  svg('path',{d:'M'+path.join('L')+'Z',fill:i%4?gold:cream,opacity:.72-.24*Math.sin(i*2)-.025*Math.abs(i)},stroke);
 }
 const flecks=[];
 for(let i=1;i<=48;i++){
  const u=(.618*i)%1,r=spine(u)+(i%2?-1:1)*(14+8*Math.sin(i*4.78)**2);
  const a=180+350*u;
  flecks.push('M'+at(a,r)+'L'+at(a+.08+.47*Math.cos(i)**4,r-.45));
 }
 svg('path',{d:flecks.join(''),stroke:gold,'stroke-width':1.15,'stroke-linecap':'round',opacity:.78},stroke);
 for(let h of [-15,16,-19]){
  const points=Array.from({length:84},(_,j)=>point(.012*j,h));
  svg('path',{d:'M'+points.join('L'),stroke:cream,'stroke-width':h===16?.96:.76,'stroke-dasharray':h===16?'221 25 46 6':'85 19 5 6 10 28',fill:'none',opacity:.58},stroke);
 }
 const lamp=spark(layer,1.55);
 return t=>{
  fade(layer,pulse(t,80,140,1730,815));
  if(t<80||t>2765)return;
  const u=clamp((t-100)/2000),a=180+u*350,r=spine(u);
  val(reveal,'d',arc(180,a,228)+'Q'+at(a+9,r)+' '+at(a,165)+'L300 300Z');
  lamp(...pt(a+2,r),pulse(t,80,120,1800,225),a+90);
 };
}

// Both instruments sit behind the original lettering. Geometry is in the 600 unit dial.
function instrumentEffect(mode,layer) {
  const group=(parent,attrs={})=>svg('g',attrs,parent);
  const stroke=(parent,color,w,opacity,d='')=>svg('path',{d,fill:'none',stroke:color,'stroke-width':w,opacity},parent);
  const point=(angle,r)=>pt(angle,r).map(n=>Math.round(n*10)/10).join(' ');
  const dial=(r,opacity,attrs={})=>svg('circle',{cx:300,cy:300,r,fill:'none',stroke:gold,opacity,...attrs},layer);
  if(mode===6){
    // Two channels share one spectrum. Batch each band into a single path.
    const spec=group(layer,{'stroke-linecap':'round'});
    dial(227,.42,{'stroke-dasharray':'1 8.905'});
    dial(184,.27);
    const waves=[0,1].map(()=>dial(0,0));
    const tracks=[stroke(spec,gold,2,.42),stroke(spec,gold,2.7,.86),stroke(spec,cream,2.8,1),stroke(spec,cream,2.3,.85)];
    const reflected=group(layer,{transform:'translate(300 300) scale(-1)','stroke-linecap':'round'});
    const lower=tracks.map(path=>reflected.appendChild(path.cloneNode(false)));
    const heads=[0,1].map(()=>spark(layer,1.18));
    const bins=Array.from({length:80},(_,i)=>{
      const a=i*2.25,x=Math.cos(a*D),y=Math.sin(a*D);
      return {a,coord:r=>Math.round(x*r*10)/10+' '+Math.round(y*r*10)/10};
    });
    val(spec,'transform','translate(300 300)');
    return (t,top)=>{
      fade(layer,pulse(t,0,185,1775,730));
      if(t>=2690)return;
      const angle=180*clamp((t-100)/2000),paths=['','','',''];
      waves.forEach((ring,i)=>{
        const q=((t+i*345)%690)/690;
        val(ring,'r',45+135*q);fade(ring,.26*Math.sin(q*Math.PI));
      });
      for(const {a,coord} of bins){
        const delta=angle-a;
        const phase=delta<0 && angle<40?delta+180:delta;
        const chase=Math.exp(-Math.pow((phase-3)/15,2));
        const strength=clamp((delta+9)/12)*(.36+.64*Math.exp(-Math.max(0,delta)/42));
        const wave=Math.abs(.52*Math.sin(a*.15-t*.006)+.28*Math.cos(a*.63-t*.008)+.2*Math.sin(a*.78+t*.013));
        const h=clamp(strength*(.19+wave)+chase*(.38+.47*wave));
        const r=188+32*h,band=chase>.49?2:strength>.23?1:0;
        const A=coord(187-41*h),B=coord(r);
        paths[band]+='M'+A+'L'+B;
        if(h>.23){
          const u=coord(r+4),v=coord(r+5);
          paths[3]+='M'+u+'L'+v;
        }
      }
      tracks.forEach((p,i)=>{val(p,'d',paths[i]);val(lower[i],'d',paths[i])});
      heads.forEach((star,i)=>star(...pt(angle+180*i,215),pulse(t,55,135,1880,265),angle+90));
    };
  }

  // Eight blades meet on a regular octagon. Extend each edge to the fixed lens rim.
  const lens=group(layer), mount=group(layer), blades=group(layer);
  const defs=svg('defs',{},lens);
  const metal=svg('linearGradient',{id:'xen-blade-metal',x1:'15%',y1:'0%',x2:'70%',y2:'100%'},defs);
  for(const [offset,color] of [[0,'#13100d'],[.24,'#443829'],[.5,'#211e1b'],[.92,'#100f0f'],[1,'#4a3b26']])
    svg('stop',{offset,'stop-color':color},metal);
  const rim=207,glass=dial(rim,.64);
  dial(225,.34);
  let cuts='';
  for(let i=0;i<120;i++)cuts+='M'+point(i*3,222)+'L'+point(i*3,i%15===0?210:i%5===0?214:219);
  stroke(mount,gold,1.1,.75,cuts);
  const parts=Array.from({length:8},(_,i)=>{
    const b=group(blades,{transform:'rotate('+i*45+' 300 300)'});
    return [svg('path',{fill:'url(#xen-blade-metal)',stroke:'#bd995d','stroke-width':1},b),stroke(b,cream,1.9,.95)];
  });
  const finder=group(layer,{'stroke-linecap':'round'});
  for(const dir of [0,90,180,270]){
    const pair=group(finder,{transform:'rotate('+dir+' 300 300)'});
    stroke(pair,cream,2,.91,'M258 242H242V258');
    stroke(pair,gold,1,.9,'M300 231V247');
  }
  const glints=[0,1].map(()=>spark(layer,1.05));
  return (t,top)=>{
    fade(layer,pulse(t,0,205,1510,985));
    if(t>=2700)return;
    const open=f(t,350,1500),r=12+(rim-12)*open;
    const angle=Math.acos(Math.cos(22.5*D)*r/rim)/D-22.5;
    const seam='M'+point(0,r)+'L'+point(45,r);
    const d=seam+'L'+point(45+angle,rim)+'A207 207 0 0 0 '+point(angle,rim)+'Z';
    const rot=-24+22*out(t/510)+57*open;
    val(blades,'transform','rotate('+rot+' 300 300)');
    val(mount,'transform','rotate('+(-32*open)+' 300 300)');
    fade(blades,1-f(t,1490,380));
    fade(glass,.62+.35*Math.sin(open*Math.PI));
    for(const [blade,edge] of parts){val(blade,'d',d);val(edge,'d',seam)}
    const zoom=2.15-1.52*out(t/400)+1.92*f(t,430,900);
    val(finder,'transform','translate(300 300) scale('+zoom+') translate(-300 -300)');
    fade(finder,pulse(t,45,220,340,650));
    glints.forEach((star,i)=>star(...pt(rot+i*180,r),pulse(t,180,350,770,550),rot));
  };
}

const special=mode<3?null:mode<=5 || mode===10?geometricEffect(mode,paper):mode<8?instrumentEffect(mode,paper):petalEffect(mode,paper);
const pathTimes=(i,x,y,center)=>{
 const r=Math.hypot(x,y),theta=wrap(Math.atan2(y,x)/D);
 const centerTime=base=>base+(i-8)*46;
 switch(mode){
  case 1: return orderA[i];
  case 2: return orderB[i];
  case 3: return center?centerTime(930):180+wrap(theta+90)*5.4;
  case 4: return 140+1800*((x+158)/316)+(i%3)*60;
  case 5: {
    if(center)return centerTime(1680);
    const beat=[500,0,1260,750,0,670,810,0,1440];
    return beat[(y<-55?0:y>55?6:3)+(x<-55?0:x>55?2:1)]+220+i%3*82;
  }
  case 6: return center?centerTime(580):220+(180+Math.sign(x||1)*y)*4.1+i%3*116;
  case 7: return center?centerTime(350):460+r*6.1+(i%3)*92;
  case 8: return center?centerTime(1810):165+wrap(theta-180)*5.37;
  case 9: return center?centerTime(1900):690+(210-r)*7+i%3*79;
  case 10: return center?centerTime(1290):300+wrap(theta+45)%180*7.7+i%3*108;
 }
};
const paths=all('.xen-precision-trace .xen-trace-line').map((o,i)=>{
 const d=o.getAttribute('d'),len=o.getTotalLength(),center=i>=8&&i<=14;
 const box=o.getBBox(),x=(box.x+box.width/2-1116)*scale,y=(box.y+box.height/2-1146.5)*scale;
 const s=pathTimes(i,x,y,center), dur=260+Math.min(560,len*.13);
 const delay=center&&mode<=2?(mode===1?570:2450):Math.min(2520,s+dur*.51);
 const reverse=(mode===8 || mode===4&&i%2 || mode===9&&x*y<0 || mode===10&&y<0);
 const fill=svg('path',{d,fill:'white',opacity:0},fills);
 const outline=svg('path',{d,fill:'none',stroke:gold,'stroke-width':20,'stroke-dasharray':len+' '+len,'stroke-linejoin':'round',opacity:0},edges);
 const tip=spark(pinpoints,center ? .54 : .65);
 let complete=false;
 tip(0,0,0);
 return t=>{
  if(t<s || complete)return;
  const q=f(t,s,dur),white=f(t,delay,500);
  fade(fill,white);fade(outline,q>0?1-white:0);
  if(white===1){complete=true;tip(0,0,0);return;}
  val(outline,'stroke-dashoffset',(reverse?-1:1)*len*(1-q));
  val(outline,'stroke',q>.85?'#fff0c9':gold);
  if(q>0&&q<1){
   const p=o.getPointAtLength(len*(reverse?1-q:q));
   tip(300+(p.x-1116)*scale,300+(p.y-1146.5)*scale,Math.sin(q*Math.PI)**.6*(1-white));
  } else tip(0,0,0);
 };
});

const brush=svg('rect',{x:0,y:0,width:600,height:600,fill:'url(#gleam)','clip-path':'url(#sweep-clip)'});
const clip=svg('clipPath',{id:'sweep-clip'},defs);
svg('path',{d:silhouette,'clip-rule':'evenodd',transform:logo.getAttribute('transform')},clip);
const centerPulse=spark(outer,1.85);

const L=durations[mode-1],isA=mode===1;
const anchors=items.map(el=>el.hasAttribute('data-orbit-anchor'));
const angles=items.map(()=>0);
const glintStart=mode===1?2040:mode===2?2580:2390;
const ringTime=mode===1?1440:mode===2?1750:mode===3?2040:2000;
const start=mode===1?815:mode===2?120:100;
// Relative progress of each label along its artist's route, from 0 to 1.
function step(angle,top,i){
 const theta=wrap(angle-top);
 switch(mode){
  case 1:return anchors[i]?0:(theta%90)/90;
  case 2:return Math.min(theta,360-theta)/180;
  case 3:return theta/360;
  case 4:return (1+Math.cos(angle*D))/2;
  case 5:return ((Math.round(theta/72)*3)%5+Math.abs((theta+36)%72-36)/44)/5;
  case 6:return wrap(angle)%180/180;
  case 7:return wrap(-theta)%90/90;
  case 8:return wrap(angle-180)/360;
  case 9:return wrap(theta-45)%90/90;
  case 10:return wrap(45-theta)%180/180;
 }
}
let lastRotation=0, anglesReady=false, timings=[];
function draw(t){
 // Read geometry before changing the SVG. The live orbit can pause on hover.
 const matrix=orbit.getScreenCTM();
 const rotation=matrix?Math.atan2(matrix.b,matrix.a)/D:lastRotation;
 for(let i=0;i<items.length;i++)angles[i]=180+parseFloat(textPaths[i].getAttribute('startOffset'))*3.6+rotation;
 const top=angles[anchor];
 if(!anglesReady){
  timings=angles.map((angle,i)=>Math.max(0,start-(isA?130:95)+ringTime*step(angle,top,i)));
  anglesReady=true;
 }
 lastRotation=rotation;
 img.style.opacity=f(t,L-380,265);
 fade(ink,1-f(t,L-140,140));
 fade(guide,.17*pulse(t,50,530,1470,550));
 if(mode<=2 || mode===4){
  layout.forEach((fn,i)=>fn(t,(isA?120:650)+i*27));
  crosses.forEach(c=>fade(c,.87*pulse(t,isA?340:960,180,550,620)));
 } else if(t<2900) special(t,top);
 if(mode===4 && t<2900)special(t,top);
 if(mode>2 && t>=2900)fade(paper,0);
 paths.forEach(fn=>fn(t));
 const glint=f(t,glintStart,830);
 val(gleam,'gradientTransform','translate('+(-70+750*glint)+' 300)');
 fade(brush,.82*pulse(t,glintStart,180,430,205));
 centerPulse(300,300,pulse(t,[0,0,2260,1030,1120,1820,690,255,2010,2040,1390][mode],125,10,365),45);
 const q=clamp((t-start)/ringTime),vis=pulse(t,start-115,155,ringTime-60,430);
 for(let i=0;i<4;i++){
   const angle=top+90*i;
   if(mode<=2){
    const s=isA?270:1710+(i%2===0?0:60);
    const a=out((t-s)/(isA?690:840)), b=out((t-s-295)/(isA?620:640));
    cord[i](angle,isA?51+177*b:228-181*b,isA?51+177*a:228-181*a,pulse(t,s,90,390,400));
   } else if(mode===10){
    const r=out((t-120-i*50)/1370);
    cord[i](angle+45+180*r,70+110*r,100+126*r,pulse(t,100+i*50,320,780,650));
   }
   switch(mode){
    case 1:sweep[i](angle,90,q,vis);break;
    case 2:if(i<2)sweep[i](top,i===0?180:-180,q,vis);break;
    case 3:if(!i)sweep[i](top,359.95,q,vis);break;
    case 4:if(i<2)sweep[i](180,i?180:-180,Math.acos(1-2*q)/Math.PI,vis);break;
    case 5:break;
    case 6:if(i<2)sweep[i](i*180,180,q,vis);break;
    case 7:sweep[i](angle,-90,q,vis);break;
    case 8:if(!i)sweep[i](180,359.95,q,vis);break;
    case 9:sweep[i](angle+45,90,q,vis);break;
    case 10:if(i<2)sweep[i](top+45+i*180,-180,q,vis);break;
   }
 }
 for(let i=0;i<items.length;i++){
   const angle=angles[i],s=timings[i],u=f(t,s,395),v=pulse(t,s,185,50,370);
   const el=items[i],en=labels[i];el.style.opacity=u;
   if(v>0){
    const g=anchors[i]?[200,171,117]:[238,238,238];
    en.style.fill='rgb('+g.map((x,j)=>Math.round(x+([255,224,163][j]-x)*v)).join(',')+')';
    const tick=ticks[i],points=[...pt(angle,286),...pt(angle,286+(mode===5?13:8)*v)];
    ['x1','y1','x2','y2'].forEach((k,j)=>val(tick,k,points[j]));
   }else en.style.removeProperty('fill');
   fade(ticks[i],.93*v);
 }
}
return draw;
}
let raf=0,timer=0,pending=true;
function reset(){
 cancelAnimationFrame(raf);clearTimeout(timer);
 $('.xen-ink')?.remove();
 img.style.removeProperty('opacity');
 items.forEach((el,i)=>{el.style.removeProperty('opacity');labels[i].style.removeProperty('fill')});
 delete root.dataset.xenIndexState;
 root.dataset.xenIntro='complete';
}
function play(next=false){
 if(document.hidden||!img.complete){pending=true;return}
 pending=false;
 reset();
 if(reduce.matches||!img.naturalWidth)return;
 try{
  if(next)root.dataset.xenIndexSet=deck.next();
  const mode=1+Math.max(0,deck.names.indexOf(root.dataset.xenIndexSet));
  const ink=document.createElementNS(source.namespaceURI,'svg');
  ink.setAttribute('viewBox','0 0 600 600');
  ink.setAttribute('class','xen-ink');
  ink.setAttribute('aria-hidden','true');
  ink.setAttribute('focusable','false');
  const draw=build(mode,ink);
  wheel.append(ink);
  root.dataset.xenIndexState='playing';
  const start=performance.now(),duration=durations[mode-1];
  function frame(now){
    try{
     const t=Math.max(0,now-start);
     if(t>=duration||reduce.matches){reset();return}
     draw(t);
     raf=requestAnimationFrame(frame);
    }catch{reset()}
  }
  timer=setTimeout(reset,duration+220);
  frame(start);
 }catch{reset()}
}
const again=()=>play(true),ready=()=>{if(pending)play()};
stage.setAttribute('aria-label',deck.fixed?'XENロゴのアニメーションを再生':'XENロゴの次のアニメーションを再生');
stage.addEventListener('click',again);
stage.addEventListener('keydown',e=>{
 if(e.key!=='Enter'&&e.key!==' ')return;
 e.preventDefault();if(e.key==='Enter'&&!e.repeat)again();
});
stage.addEventListener('keyup',e=>{if(e.key===' '){e.preventDefault();again()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();else ready()});
addEventListener('pagehide',reset);
addEventListener('pageshow',e=>{if(e.persisted)again()});
if(reduce.addEventListener)reduce.addEventListener('change',reset);else reduce.addListener(reset);
if(!img.complete){img.addEventListener('load',ready,{once:true});img.addEventListener('error',reset,{once:true})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})();
