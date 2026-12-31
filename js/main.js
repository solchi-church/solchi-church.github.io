const views=[...document.querySelectorAll('.view')],tabs=[...document.querySelectorAll('nav button')];
function go(n){views.forEach(v=>v.hidden=v.id!==n);tabs.forEach(t=>t.classList.toggle('on',t.dataset.go===n));scrollTo(0,0)}
const modal=document.getElementById('modal'),box=document.getElementById('player'),$=id=>document.getElementById(id);
const META={},BUL={},ORDER=[];
window.VIDEOS.services.forEach(s=>{const tag=s.kind+' · '+s.date;META[s.id]={tag,title:s.title,sub:s.sub,bul:s.bul};ORDER.push(s.id);
if(s.bul)BUL[s.bul]={tag:'주보 · '+s.date,title:s.title,sub:s.sub,back:s.id}});
let list=[],cur='';
function songs(id){const a=document.querySelector('#music .al[data-v="'+id+'"]');return a?[...a.parentElement.querySelectorAll('.al')].map(x=>x.dataset.v):[id]}
function show(id){cur=id;const w=META[id],b=BUL[id];let tag,title,sub='';
if(w){tag=w.tag;title=w.title;sub=w.sub;list=ORDER}else if(b){tag=b.tag;title=b.title;sub=b.sub;list=[]}
else{const a=document.querySelector('#music .al[data-v="'+id+'"]');title=a.querySelector('b').textContent;tag=a.closest('section').querySelector('.tag').textContent;list=songs(id)}
$('vtag').textContent=tag;$('vtitle').textContent=title;$('vsub').textContent=sub;$('vsub').hidden=!sub;
$('vbul').hidden=!(b||(w&&w.bul));$('vbul').textContent=b?'예배 영상 보기':'주보 보기';$('vyt').href='https://youtu.be/'+id;
const i=list.indexOf(id),step=w?1:-1,unit=w?'예배':'곡';
[['vprev',i+step,'‹ 이전 '+unit],['vnext',i-step,'다음 '+unit+' ›']].forEach(([n,k,t])=>{const e=$(n);e.textContent=t;e.style.visibility=list.length>1?'visible':'hidden';e.disabled=!list[k];e.dataset.to=list[k]||''});
box.innerHTML=location.protocol==='file:'?'<p class="nofile">파일로 연 화면에서는 재생되지 않습니다.<br>‘유튜브에서 보기’를 눌러 주세요.</p>':'<iframe title="영상" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" src="https://www.youtube.com/embed/'+id+'?autoplay=1&rel=0"></iframe>';
modal.hidden=false;document.body.style.overflow='hidden'}
function close(){modal.hidden=true;box.innerHTML='';document.body.style.overflow=''}
document.addEventListener('click',e=>{const g=e.target.closest('[data-go]');if(g)return go(g.dataset.go);
const v=e.target.closest('[data-v]');if(v)return show(v.dataset.v);
const t=e.target.closest('[data-to]');if(t&&t.dataset.to)return show(t.dataset.to);
if(e.target.id==='vbul')return show(BUL[cur]?BUL[cur].back:META[cur].bul);
if(e.target===modal||e.target.id==='x')close()});
addEventListener('keydown',e=>{if(e.key==='Escape')close()});

let kind='';const q=document.getElementById('q');
function filt(){let n=0;document.querySelectorAll('#worship .sm').forEach(c=>{const s=(!kind||c.dataset.k===kind)&&c.textContent.toLowerCase().includes(q.value.trim().toLowerCase());c.hidden=!s;n+=s});document.getElementById('none').hidden=n>0}
q.oninput=filt;document.querySelectorAll('#worship .chip').forEach(c=>c.onclick=()=>{kind=c.dataset.k;document.querySelectorAll('#worship .chip').forEach(x=>x.classList.toggle('on',x===c));filt()});
document.querySelectorAll('.copy').forEach(b=>{const label=b.textContent;b.onclick=async()=>{const t=b.closest('.give').querySelector('.acc').textContent;try{await navigator.clipboard.writeText(t);b.textContent='복사했습니다'}catch(e){b.textContent='길게 눌러 복사해 주세요'}setTimeout(()=>b.textContent=label,2000)}});

// 새로고침해도 보던 화면 유지
(()=>{const h=location.hash.slice(1),b=h&&document.querySelector('nav [data-go="'+h+'"]');if(b)b.click();
const V=[...document.querySelectorAll('main.view')],save=()=>{const v=V.find(x=>!x.hidden);if(v)history.replaceState(null,'',v.id==='home'?location.pathname:'#'+v.id)};
V.forEach(v=>new MutationObserver(save).observe(v,{attributes:true,attributeFilter:['hidden']}))})();
