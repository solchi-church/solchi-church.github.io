// data/videos.js의 목록으로 화면을 그린다. main.js보다 먼저 불러야 한다.
(() => {
const {services, songs} = window.VIDEOS;
const esc = t => t.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const thumb = (id, size) => 'https://i.ytimg.com/vi/' + id + '/' + size + '.jpg';
// 날짜 칸 색: 1월~12월
const MONTH = ['#1f3160','#6a3f9e','#2b7a4b','#a83a63','#4d6f1f','#14687f','#0f5699','#7d5200','#99461f','#7f2f4f','#4f5d2f','#a3261f'];
const row = s => '<article class="sm" data-k="' + s.kind + '"><time style="--m:' + MONTH[+s.date.slice(3, 5) - 1] + '">' + +s.date.slice(3, 5) + '월<b>' + s.date.slice(6) + '</b></time>' +
  '<button class="smt" data-v="' + s.id + '"><h3>' + esc(s.title) + '</h3><p>' + esc(s.sub) + '</p></button>' +
  (s.bul ? '<button class="mini" data-v="' + s.bul + '">주보</button>' : '') + '</article>';
const card = s => '<button class="al" data-v="' + s.id + '"><span><img src="' + thumb(s.id, 'mqdefault') + '" alt="" loading="lazy"><i class="play"></i></span><b>' + esc(s.title) + '</b></button>';
const put = (id, html) => { document.getElementById(id).innerHTML = html; };

// 홈에는 주일예배와 절기 예배(신년·성탄 등)를 보여 준다. 수요예배는 뺀다.
const mains = services.filter(s => s.kind !== '수요예배'), top = mains[0] || services[0];
put('heroText', '<span class="tag">이번 주 말씀 · ' + top.date + '</span><h1>' + esc(top.title) + '</h1><p>' + esc(top.sub) + '</p>' +
  '<div class="btns"><button class="btn" data-v="' + top.id + '">말씀 듣기</button>' + (top.bul ? '<button class="btn sub" data-v="' + top.bul + '">주보 보기</button>' : '') + '</div>');
const shot = document.getElementById('heroShot'), img = shot.querySelector('img');
shot.dataset.v = top.id;
// 큰 섬네일이 없는 영상은 유튜브가 120px 그림을 돌려주므로 작은 크기로 바꾼다
img.onload = () => { if (img.naturalWidth <= 120) img.src = thumb(top.id, 'hqdefault'); };
img.onerror = () => { img.onerror = null; img.src = thumb(top.id, 'hqdefault'); };
img.src = thumb(top.id, 'maxresdefault');
put('recentList', mains.filter(s => s !== top).slice(0, 4).map(row).join(''));
put('allList', services.map(row).join(''));
put('homeSongs', songs.slice(0, 4).map(card).join(''));
put('allSongs', songs.map(card).join(''));
})();
