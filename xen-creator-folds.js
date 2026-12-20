/* XEN / CREATOR. Profile accordion enhancement. Original details remain usable without JS.
   Only the career, lifestyle and questions sections are reorganized. */
(()=>{
 'use strict';
 const setup=()=>{
   const find=id=>document.getElementById(id);
   const ids=['background','personal','xen-qa'];
   const source=ids.map(find);
   if(source.some(s=>!s)||find('xen-bio'))return;
   const [career,daily,faq]=source;
   const stages=Array.from(career.querySelectorAll('.ce2-stage'));
   const context=career.querySelector('.ce-context');
   const hobbies=Array.from(daily.querySelectorAll('.cp-personal li'));
   const questions=Array.from(faq.querySelectorAll('.xen-qa-item'));
   if(!context||!stages.length||!hobbies.length||!questions.length)return;
   if(questions.some(x=>!x.querySelector('.xen-qa-question')||!x.querySelector('.xen-qa-answer')))return;
   const node=(tag,cls,text='')=>{
     const el=document.createElement(tag);el.className=cls;
     if(text)el.textContent=text;
     return el;
   };
   const copy=(tag,cls,el)=>{
     const c=node(tag,cls);
     Array.from(el.childNodes).forEach(n=>c.append(n.cloneNode(true)));
     c.querySelectorAll('a').forEach(a=>{a.removeAttribute('style');a.removeAttribute('data-ql-motion');a.className='xb-anchor'});
     return c
   };
   const icons=[
    '<path d="M4 13 16 6l12 7-12 7zM4 18l12 7 12-7M4 23l12 7 12-7" transform="translate(0 -2)"/>',
    '<path d="M16 15C-2 15 6 2 12 7 17 0 23 10 16 15ZM17 16C17-2 30 6 25 12 32 17 22 23 17 16ZM16 17C34 17 26 30 20 25 15 32 9 22 16 17ZM15 16C15 34 2 26 7 20 0 15 10 9 15 16Z"/>',
    '<path d="M16 5C8.7 5 3.5 9.3 3.5 15.1c0 3.1 1.35 5.5 4.3 7.6L6.5 28l6.35-3.2c1.1.22 2.15.33 3.15.33 7.4 0 12.5-4 12.5-10S23.3 5 16 5Z"/><path d="M12.8 12.45c.45-3.7 6.5-3.25 6.5.1 0 2.58-3.3 2.26-3.3 4.56M16 20h.01"/>'
   ];
   const titles=[['経歴','CAREER','creator-career'],['趣味と日常','LIFESTYLE','personal-title'],['よくある質問','Q&A','xen-qa-title']];
   const group=node('div','xb-group');group.id='xen-bio';
   group.setAttribute('role','group');group.setAttribute('aria-label','XENのプロフィール詳細');
   const sign=()=>{const el=node('span','xb-sign');el.setAttribute('aria-hidden','true');return el};
   const rows=titles.map(([jp,en,heading],i)=>{
     const section=node('section','xb-section');
     section.id=ids[i];section.setAttribute('aria-labelledby',heading);
     const details=node('details','xb-row'),summary=node('summary','xb-heading');
     const h=node('h2','xb-h');h.id=heading;
     const icon=node('span','xb-symbol');icon.setAttribute('aria-hidden','true');
     icon.innerHTML='<svg viewBox="0 0 32 32" width="31" height="31" stroke="currentColor" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+icons[i]+'</svg>';
     const label=node('span','xb-ja',jp);
     const enLabel=node('span','xb-en',en);enLabel.lang='en';
     h.append(icon,label,enLabel,sign());summary.append(h);
     const content=node('div','xb-body');
     details.append(summary,content);section.append(details);group.append(section);
     return {section,details,content,summary}
   });
   const narrative=node('div','xb-narrative');
   for(const p of context.querySelectorAll('p')){
     const a=copy('p','xb-copy',p);
     if(p.id)a.id=p.id;
     if(a.querySelector('a')){a.classList.add('xb-foot');a.querySelectorAll('[aria-hidden=true]').forEach(span=>span.remove())}
     narrative.append(a)
   }
   const works=node('details','xb-more');
   const intro=node('summary','xb-subtitle');
   intro.id='creative-evolution-title';
   intro.append(node('span','xb-subname','活動の広がり'),sign());works.append(intro);
   const list=node('ol','xb-stages');list.setAttribute('aria-label','活動を開始した順に広がる5つの創作領域');
   for(const [i,stage] of stages.entries()){
     const entry=node('li','xb-stage');
     const label=stage.querySelector('.ce2-heading p')?.textContent||stage.querySelector('.ce2-caption')?.textContent||'';
     const sub=node('h3','xb-stage-title',label.trim());
     const all=node('div','xb-links');
     stage.querySelectorAll('.ce2-card').forEach(a=>{
       const link=node('a','xb-work');link.href=a.getAttribute('href');link.setAttribute('aria-label',a.getAttribute('aria-label')||a.textContent.trim());
       const svg=a.querySelector('.ce2-image svg')?.cloneNode(true);
       if(svg){svg.removeAttribute('class');svg.removeAttribute('style');link.append(svg)}
       const caption=copy('span','xb-caption',a.querySelector('.ce2-caption')||a);link.append(caption);
       all.append(link);
     });
     if(all.children.length>1){entry.append(sub)}
     entry.append(all);list.append(entry)
   }
   works.append(list);rows[0].content.append(narrative,works);
   const grid=node('ul','xb-hobbies');
   for(const original of hobbies){
     const tile=node('li','xb-hobby'), drawing=original.querySelector('svg')?.cloneNode(true);
     if(drawing)tile.append(drawing);
     const pair=node('div','xb-pair');
     pair.append(node('p','xb-topic',original.querySelector('p')?.textContent.trim()),
       node('span','xb-caption-en',original.querySelector('h3')?.textContent.trim()));
     tile.append(pair);grid.append(tile)
   }
   rows[1].content.append(grid);
   const qrows=questions.map((item,i)=>{
     const sub=node('details','xb-q');sub.id='xen-faq-'+(i+1);
     const q=node('summary','xb-subtitle');
     const text=item.querySelector('.xen-qa-question').textContent.trim().replace(/^Q\s*\d+\s*[.．、:：]?\s*/i,'');
     const question=node('h3','xb-query');
     const phrases=text.split(/(?=クリエイターですか？|どこで|デザインした|キャラクターですか？|グッズは|映像制作を|依頼できますか？)/u);
     if(phrases.length>1)phrases.forEach(part=>question.append(node('span','xb-phrase',part)));
     else question.textContent=text;
     q.append(node('span','xb-letter','Q'+(i+1)),question,sign());
     const answer=copy('p','xb-answer',item.querySelector('.xen-qa-answer'));
     sub.append(q,answer);rows[2].content.append(sub);return sub;
   });
   const jump=document.querySelector('.cp-jump');
   if(jump){
     const links=ids.map(id=>jump.querySelector('a[href="#'+id+'"]'));
     if(links.every(Boolean))links[0].after(...links.slice(1));
   }
   career.before(group);
   source.forEach(s=>s.remove());
   const panels=rows.map(r=>r.details);
   const reduced=matchMedia('(prefers-reduced-motion: reduce)');
   function showPanel(d,siblings){
     siblings.forEach(s=>{if(s!==d&&s.open)s.open=false});
     d.open=true
   }
   function wire(items){
     for(const d of items){
       const summary=d.querySelector(':scope > summary');
       summary.addEventListener('click',event=>{
         if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
         event.preventDefault();
         if(d.open){d.open=false;return}
         const y=summary.getBoundingClientRect().top;
         showPanel(d,items);
         const top=summary.getBoundingClientRect().top;
         const space=Math.max(16,(document.getElementById('xen-site-header')?.getBoundingClientRect().height||0)+12);
         if(top<space||top>innerHeight*.55||top<y-4){
           const goal=top<y-4?Math.max(space,Math.min(y,innerHeight*.22)):space;
           window.scrollBy({top:top-goal,behavior:(reduced.matches||top<y-4)?'instant':'smooth'})
         }
       });
       d.addEventListener('toggle',()=>{if(!d.open)d.querySelectorAll('details[open]').forEach(k=>k.open=false)});
     }
   }
   wire(panels);wire(qrows);
   function reveal(hash,scroll){
     if(!hash||hash==='#')return;
     const target=find(hash.slice(1));
     if(!target||!group.contains(target))return;
     const row=rows.find(x=>x.section.contains(target));
     if(!row)return;
     showPanel(row.details,panels);
     const q=target.closest('details.xb-q');
     if(q)showPanel(q,qrows);
     if(works.contains(target))works.open=true;
     if(scroll)requestAnimationFrame(()=>target.scrollIntoView({block:'start',behavior:'instant'}))
   }
   window.addEventListener('hashchange',()=>reveal(location.hash,true));
   jump?.addEventListener('click',e=>{
     const a=e.target.closest('a[href^="#"]');
     if(a&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.shiftKey)reveal(a.hash,false)
   });
   reveal(location.hash,true)
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});else setup();
})();
