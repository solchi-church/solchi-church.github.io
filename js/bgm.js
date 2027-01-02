// 상단 오른쪽 '오늘의 음악'. 열 때마다 MS Music cafe 노래 한 곡을 무작위로 고른다.
// 영상 자리를 처음부터 잡아 두어 재생해도 화면이 움직이지 않는다.
(() => {
const songs = window.VIDEOS.songs.filter(s => s.cover), css = document.createElement('style');
const svg = d => '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="' + d + '"/></svg>';
const PLAY = svg('M8 5v14l11-7z'), STOP = svg('M7 7h10v10H7z'), NEXT = svg('M5 5v14l10-7zM16 5h3v14h-3z'),
YT_ICON = svg('M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.900.5A3 3 0 0 0 1 7.200 31 31 0 0 0 .5 12 31 31 0 0 0 1 16.800a3 3 0 0 0 2.100 2.100c1.900.5 8.900.5 8.900.5s7 0 8.900-.5a3 3 0 0 0 2.100-2.100 31 31 0 0 0 .5-4.800 31 31 0 0 0-.5-4.800zM9.700 15.100V8.900l5.800 3.100z');
const PREV = svg('M19 5v14L9 12zM5 5h3v14H5z');
const LABEL = (el, t) => { el.dataset.tip = t; el.setAttribute('aria-label', t); };
css.textContent = 'header{justify-content:flex-start;flex-wrap:nowrap;gap:6px 22px}'
 + '#bgm{margin-left:auto;display:flex;align-items:center;gap:16px;min-width:0}'
 + '#bgmInfo{display:flex;flex-direction:column;align-items:flex-end;gap:6px;min-width:0;text-align:right}#bgm small{color:var(--gold);font-weight:700}'
 + '#bgm b{width:280px;max-width:100%;line-height:1.4;max-height:5.6em;overflow:hidden;white-space:pre-line;text-wrap:balance}'
 + '#bgm .r{display:flex;gap:6px}#bgm .r button{text-align:center;white-space:nowrap;border-radius:99px;border:1px solid var(--gold);color:var(--gold);padding:4px 14px;font-weight:700;font-size:.9rem}#bgm #bgmPlay{background:var(--gold);color:var(--navy);min-width:40px}'
 + '#bgm #bgmYt{border:1px solid #ffffff55;border-radius:99px;padding:4px 14px;font-size:.9rem;font-weight:700;color:#fff6ea;white-space:nowrap}'
 + '#bgmSlot{position:relative;flex:none;width:266px;height:150px;border-radius:12px;overflow:hidden;background:#000}#bgmSlot>*{position:absolute;inset:0;width:100%;height:100%}#bgm.on #bgmTh{visibility:hidden}#bgmBox iframe{display:block;width:100%;height:100%;pointer-events:none}'
 + '#bgmTh .play{left:50%;top:50%;right:auto;bottom:auto;transform:translate(-50%,-50%) scale(1);background:#131d38cc}'
 // 좁은 화면: 위아래로 쌓고, 머리 부분이 높으므로 화면에 고정하지 않는다
 + '@media(max-width:1099px){header{position:static;flex-direction:column;flex-wrap:wrap}#bgm{margin:0;flex-direction:column-reverse;gap:8px;width:100%}#bgmSlot{width:min(266px,100%)}#bgmInfo{align-items:center;text-align:center;width:100%}#bgm,#bgmInfo{max-width:100%}#bgmInfo{overflow:hidden}#bgm b{width:100%;min-width:0;height:auto;white-space:nowrap;text-overflow:ellipsis}#bgm small{display:none}}';
css.textContent += '#bgm .r>*{display:flex;align-items:center;justify-content:center;width:40px;height:40px;flex:none;border-radius:50%}#bgm .r button,#bgm .r #bgmPlay,#bgm .r #bgmYt{padding:0;min-width:0}#bgm .r svg{width:20px;height:20px}#bgm .r #bgmYt svg{width:24px;height:24px}';
// 말풍선: 마우스가 있는 기기에서만
css.textContent += '#bgm .r [data-tip]{position:relative}#bgm .r [data-tip]::before,#bgm .r [data-tip]::after{position:absolute;left:50%;opacity:0;pointer-events:none;transform:translate(-50%,-4px);transition:opacity .15s,transform .15s;z-index:10}'
 + '#bgm .r [data-tip]::after{content:attr(data-tip);top:calc(100% + 9px);background:var(--card);color:var(--navy);border:1px solid var(--gold);border-radius:99px;padding:4px 13px;font:700 .82rem/1.5 var(--font),sans-serif;white-space:nowrap;box-shadow:0 8px 20px #0005}'
 + '#bgm .r [data-tip]::before{content:"";top:calc(100% + 3px);border:6px solid transparent;border-top:0;border-bottom-color:var(--gold)}'
 + '@media(hover:hover){#bgm .r [data-tip]:hover::before,#bgm .r [data-tip]:hover::after,#bgm .r [data-tip]:focus-visible::before,#bgm .r [data-tip]:focus-visible::after{opacity:1;transform:translate(-50%,0)}}';
css.textContent += '#bgm .r button:disabled{opacity:.35;cursor:default}';
document.head.append(css);
const el = document.createElement('div');
el.id = 'bgm';
el.innerHTML = '<div id="bgmInfo"><small>♪ 오늘의 음악</small><b id="bgmT"></b><div class="r"><button id="bgmPrev" data-tip="이전 곡" aria-label="이전 곡" disabled>' + PREV + '</button><button id="bgmPlay" data-tip="듣기" aria-label="듣기">' + PLAY + '</button><button id="bgmNext" data-tip="다른 곡" aria-label="다른 곡">' + NEXT + '</button><a id="bgmYt" href="https://www.youtube.com/@msmusiccafe" target="_blank" rel="noopener" data-tip="유튜브 방문" aria-label="유튜브 방문">' + YT_ICON + '</a></div></div>'
 + '<div id="bgmSlot"><div id="bgmBox"><div id="bgmV"></div></div><button id="bgmTh" aria-label="노래 재생"><img alt=""><i class="play"></i></button></div>';
document.querySelector('header').append(el);
const $ = id => document.getElementById(id);
let bag = [], back = [], now, player, ready = false, on = false, want = false, auto = true;
const set = song => { now = song; $('bgmT').textContent = now.title.replace(/\s*(\([^()]*[A-Za-z][^()]*\))\s*$/, '\n$1'); $('bgmTh').firstChild.src = 'https://i.ytimg.com/vi/' + now.id + '/mqdefault.jpg'; $('bgmPrev').disabled = !back.length; };
const pick = () => { if (!bag.length) bag = songs.filter(s => s !== now); if (now) back.push(now); set(bag.splice(Math.random() * bag.length | 0, 1)[0]); };
const paint = v => { on = v; el.classList.toggle('on', v); $('bgmPlay').innerHTML = v ? STOP : PLAY; LABEL($('bgmPlay'), v ? '멈춤' : '듣기'); };
const play = () => { want = true; if (ready) player.playVideo(); };
const pause = () => { want = false; if (ready) player.pauseVideo(); paint(false); };
const next = go => { pick(); load(go); };
const load = go => { if (ready) go ? player.loadVideoById(now.id) : player.cueVideoById(now.id); else if (go) want = true; };
// 플레이어를 미리 만들어 두어야 첫 누름에 바로 재생된다
window.onYouTubeIframeAPIReady = () => {
  player = new YT.Player('bgmV', {width: '100%', height: '100%', videoId: now.id, playerVars: {rel: 0, playsinline: 1, controls: 0, disablekb: 1, iv_load_policy: 3},
    events: {onReady: () => { ready = true; player.cueVideoById(now.id); player.setVolume(40); if (want) player.playVideo(); },
      onStateChange: e => { if (e.data === 1) { auto = false; paint(true); } else if (e.data === 2) paint(false); else if (e.data === 0) next(true); }}});
};
// 첫 누름(마우스·터치·키)에 시작한다. 실제로 재생되거나 버튼을 직접 누르면 그만둔다
const first = e => { if (!auto || e.key === 'Escape' || e.target.closest('#bgm,[data-v]') || !$('modal').hidden) return; play(); };
['pointerup', 'keydown', 'contextmenu'].forEach(t => document.addEventListener(t, first, true));
$('bgmPlay').onclick = $('bgmTh').onclick = () => { auto = false; on ? pause() : play(); };
$('bgmNext').onclick = () => { const go = on; paint(false); next(go); };
$('bgmPrev').onclick = () => { if (!back.length) return; const go = on; paint(false); set(back.pop()); load(go); };
// 다른 영상을 열면 잠시 멈추고, 닫으면 이어서 튼다
let held = false;
new MutationObserver(() => { if (!$('modal').hidden) { if (on) { held = true; pause(); } } else if (held) { held = false; play(); } }).observe($('modal'), {attributes: true});
const api = document.createElement('script'); api.src = 'https://www.youtube.com/iframe_api';
pick(); document.head.append(api);
})();
