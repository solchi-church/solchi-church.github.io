// 일정·표어. 목사님이 '상담 > 목사님 로그인 > 일정·표어 관리'에서 고친 값이 있으면 그것을 쓰고, 없으면 아래 기본값을 쓴다.
// 일정은 SHOW_BEFORE_DAYS 안으로 다가오면 홈에서 뜨고, 그날이 지나면 저절로 사라진다.
window.SITE = (() => {
const DEFAULT = {
  motto: {text: '주 하나님을 사랑하고 네 이웃을 네 자신같이 사랑함을 실천하는 교회', ref: '누가복음 10:27', year: '2027', points: ['마음을 다하여', '목숨을 다하여', '힘과 뜻을 다하여']},
  events: [{date: '2027-01-01', time: '오전 11시 30분', title: '신년감사예배'}]
};
const get = () => JSON.parse(JSON.stringify((window.STORE && window.STORE.site()) || DEFAULT));
function apply() {
  const m = get().motto, p = document.getElementById('motto');
  p.textContent = '“' + m.text + '” ';
  const s = document.createElement('small');
  s.textContent = [m.ref, m.year && m.year + '년 표어'].filter(Boolean).join(' · ');
  p.append(s);
  if (m.points) {
    const list = document.createElement('span');
    list.className = 'pts';
    m.points.forEach(t => { const i = document.createElement('span'); i.textContent = t; list.append(i, ' '); });
    p.append(list);
  }
}
return {get, apply};
})();
(async () => {
window.SITE.apply();
if (window.STORE) await window.STORE.ready;
window.SITE.apply();
const EVENTS = window.SITE.get().events;
const SHOW_BEFORE_DAYS = 14, KEY = 'solchi-popup-hidden';

const now = new Date(), day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const soon = EVENTS.filter(e => { const n = Math.round((toDate(e.date) - day) / 864e5); return n >= 0 && n <= SHOW_BEFORE_DAYS; })
  .sort((a, b) => a.date.localeCompare(b.date));
let hidden = '';
try { hidden = localStorage.getItem(KEY) || ''; } catch (e) { /* 저장을 막은 브라우저 */ }
if (!soon.length || hidden === day.toDateString() || document.getElementById('home').hidden) return;

const $ = i => document.getElementById(i), box = $('pop');
const esc = t => t.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
$('popList').innerHTML = soon.map(e => '<li><small>' + e.date.slice(2) + ' (' + '일월화수목금토'[toDate(e.date).getDay()] + ') ' + esc(e.time) + '</small><b>' + esc(e.title) + '</b></li>').join('');
const shut = () => { box.hidden = true; };
box.hidden = false;
$('popToday').onclick = () => { try { localStorage.setItem(KEY, day.toDateString()); } catch (e) { /* 무시 */ } shut(); };
box.onclick = e => { if (e.target === box || e.target.closest('.dx,#popClose')) shut(); };
addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
})();
