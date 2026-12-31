// 상담 게시판: 글은 브라우저에서 암호로 바꾼 뒤 저장한다.
// 저장소(store)는 js/store.js(Firebase). 암호 기능이 없는 접속(http)에서는 "준비 중"으로 잠긴다.
(() => {
const $ = i => document.getElementById(i);
const esc = t => t.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const POST_PW_MIN = 6, ADMIN_PW_MIN = 8;

/* ---------- 암호 ---------- */
const subtle = crypto.subtle, enc = new TextEncoder(), dec = new TextDecoder();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rand = n => crypto.getRandomValues(new Uint8Array(n));
const hex = buf => [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, '0')).join('');
const aesKey = raw => subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function seal(key, bytes, aad) {
  const iv = rand(12);
  return {iv: b64(iv), data: b64(await subtle.encrypt({name: 'AES-GCM', iv, additionalData: enc.encode(aad)}, key, bytes))};
}
const open = (key, box, aad) => subtle.decrypt({name: 'AES-GCM', iv: unb64(box.iv), additionalData: enc.encode(aad)}, key, unb64(box.data));
const sealJson = (key, obj, aad) => seal(key, enc.encode(JSON.stringify(obj)), aad);
const openJson = async (key, box, aad) => JSON.parse(dec.decode(await open(key, box, aad)));
// 비밀번호 하나에서 (열쇠를 잠그는 키, 글 위치를 찾는 토큰)을 함께 만든다.
async function derive(pw, salt) {
  const base = await subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: unb64(salt), iterations: 600000}, base, 512);
  return {key: await aesKey(bits.slice(0, 32)), token: hex(bits.slice(32))};
}
const RSA = {name: 'RSA-OAEP', hash: 'SHA-256'};
async function makeAdminKeys(pw) {
  const pair = await subtle.generateKey({...RSA, modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1])}, true, ['encrypt', 'decrypt']);
  const salt = b64(rand(16)), {key} = await derive(pw, salt);
  return {pub: b64(await subtle.exportKey('spki', pair.publicKey)), salt, priv: await seal(key, await subtle.exportKey('pkcs8', pair.privateKey), 'admin')};
}
async function openAdminKey(keys, pw) {
  const {key} = await derive(pw, keys.salt);
  return subtle.importKey('pkcs8', await open(key, keys.priv, 'admin'), RSA, false, ['decrypt']);
}

const store = window.STORE;

/* ---------- 이 기기에서 기억하기 ---------- */
// 비밀번호는 저장하지 않는다. 밖으로 꺼낼 수 없는 열쇠(CryptoKey)만 이 브라우저에 둔다.
function vault(mode, act) {
  return new Promise((done, fail) => {
    const o = indexedDB.open('solchi-admin', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('k');
    o.onerror = () => fail(o.error);
    o.onsuccess = () => {
      const db = o.result, tx = db.transaction('k', mode), q = act(tx.objectStore('k'));
      tx.oncomplete = () => { db.close(); done(q.result); };
      tx.onerror = tx.onabort = () => { db.close(); fail(tx.error); };
    };
  });
}
let saved = null; // 누른 즉시 로그인 창을 띄울 수 있게 미리 읽어 둔다
vault('readonly', s => s.get('admin')).then(v => { saved = v || null; }).catch(() => {});
const forget = async () => { saved = null; await vault('readwrite', s => s.delete('admin')).catch(() => {}); };
async function keepLogin(salt, key) {
  try {
    await store.remember();
    await vault('readwrite', s => s.put({salt, key}, 'admin'));
    saved = {salt, key};
  } catch (e) { console.warn('기억하지 못함', e); }
}

/* ---------- 화면 ---------- */
let admin = null, filter = '', desc = true, ask = null, rows = [], mine = new Map();
const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return p(d.getFullYear() % 100) + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
function pane(n) { ['bList', 'bForm', 'bView', 'bSite'].forEach(x => $(x).hidden = x !== n); scrollTo(0, 0); }
function draw() {
  const L = rows.filter(r => !filter || (filter === 'done') === r.answered).sort((a, b) => (desc ? b.at - a.at : a.at - b.at));
  $('bRows').innerHTML = L.map(r => '<button class="post" data-id="' + r.id + '">' + LOCK + '<span><b>' + (mine.has(r.id) ? esc(mine.get(r.id).post.title) : '비밀글입니다') + '</b><small>' + r.date + '</small></span><em class="' + (r.answered ? 'done' : '') + '">' + (r.answered ? '답변 완료' : '답변 대기') + '</em></button>').join('');
  $('bEmpty').hidden = L.length > 0;
  $('bEmpty').textContent = !store ? '상담 게시판은 준비 중입니다.' : failed ? '글 목록을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.' : rows.length ? '해당하는 글이 없습니다.' : '아직 글이 없습니다.';
  $('bAdmin').textContent = admin ? '목사님 로그아웃' : '목사님 로그인';
  $('bManage').hidden = !admin;
}
let failed = false;
async function list() {
  draw(); pane('bList');
  if (!store) return;
  try { rows = await store.list(); failed = false; } catch (e) { console.error(e); failed = true; }
  draw();
}
// 비밀번호(글쓴이) 또는 목사님 열쇠로 글을 푼다. K는 그 글만의 열쇠.
async function unlock(id, token, doc, raw) {
  const K = await aesKey(raw);
  return {id, token, K, post: await openJson(K, doc, id), reply: doc.reply ? await openJson(K, doc.reply, id + ':reply') : null};
}
async function adminLoad() {
  mine = new Map();
  for (const {id, token, doc} of await store.all()) {
    try {
      const raw = await subtle.decrypt(RSA, admin, unb64(doc.forAdmin));
      mine.set(id, await unlock(id, token, doc, raw));
    } catch (e) { console.warn('열 수 없는 글', id); }
  }
}
function view(p) {
  const r = rows.find(x => x.id === p.id);
  $('bView').innerHTML = '<p class="meta">' + r.date + '</p><h2>' + esc(p.post.title) + '</h2><p class="body">' + esc(p.post.body) + '</p>' +
    (p.post.tel ? '<p class="meta">연락처: ' + esc(p.post.tel) + '</p>' : '') +
    (p.reply ? '<div class="reply"><b>목사님 답글</b> <span class="meta">' + p.reply.date + '</span><p class="body">' + esc(p.reply.text) + '</p></div>' : (admin ? '' : '<div class="reply">아직 답글이 없습니다.</div>')) +
    (admin ? '<label>답글<textarea id="rText" rows="4">' + (p.reply ? esc(p.reply.text) : '') + '</textarea></label><p class="err" id="rErr"></p>' : '') +
    '<div class="act"><button class="btn sub" data-back>목록</button><button class="btn sub" id="bDel">삭제</button>' + (admin ? '<button class="btn" id="rSave">답글 저장</button>' : '') + '</div>';
  pane('bView');
  $('bDel').onclick = () => dialog({title: '글 삭제', msg: '이 글을 삭제할까요? 되돌릴 수 없습니다.', ok: '삭제', fn: async () => {
    await store.remove(p.id, p.token); mine.delete(p.id); await list();
  }});
  if (admin) $('rSave').onclick = async () => {
    const text = $('rText').value.trim();
    if (!text) { $('rErr').textContent = '답글을 입력해 주세요.'; return; }
    const reply = {text, date: today()};
    await store.setReply(p.id, p.token, await sealJson(p.K, reply, p.id + ':reply'));
    p.reply = reply; rows = await store.list(); view(p);
  };
}
// fn이 문자열을 돌려주면 그 문구를 오류로 보여 주고, 아니면 창을 닫는다.
function dialog({title, msg, pw, pw2, keep, ok, fn}) {
  ask = fn;
  $('dTitle').textContent = title; $('dMsg').textContent = msg; $('dOk').textContent = ok; $('dErr').textContent = '';
  $('dPw').hidden = !pw; $('dPw2').hidden = !pw2; $('dPw').value = $('dPw2').value = '';
  $('dKeepRow').hidden = !keep; $('dKeep').checked = false;
  $('dlg').hidden = false;
  if (pw) $('dPw').focus();
}
const shut = () => { $('dlg').hidden = true; ask = null; };
$('dlg').onclick = e => { if (e.target.id === 'dlg' || e.target.closest('.dx,[data-dclose]')) shut(); };
addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
$('dlg').querySelector('form').onsubmit = async e => {
  e.preventDefault();
  if (!ask || $('dOk').disabled) return;
  $('dOk').disabled = true; $('dErr').textContent = '';
  const job = ask;
  try {
    const err = await job($('dPw').value, $('dPw2').value, $('dKeep').checked);
    if (ask === job) { if (err) $('dErr').textContent = err; else shut(); }
  } catch (x) { console.error(x); $('dErr').textContent = '처리하지 못했습니다. 다시 시도해 주세요.'; }
  $('dOk').disabled = false;
};

$('bRows').onclick = e => {
  const b = e.target.closest('.post'); if (!b) return;
  const row = rows.find(r => r.id === b.dataset.id);
  if (admin) return view(mine.get(row.id));
  dialog({title: '비밀글 확인', msg: '글을 쓸 때 정한 비밀번호를 입력해 주세요.', pw: true, ok: '확인', fn: async pw => {
    const {key, token} = await derive(pw, row.salt), doc = await store.get(row.id, token);
    if (!doc) return '비밀번호가 맞지 않습니다.';
    view(await unlock(row.id, token, doc, await open(key, doc.forAuthor, row.id)));
  }});
};
$('bAdmin').onclick = async () => {
  if (admin) { admin = null; mine = new Map(); await forget(); await store.signOut(); return list(); }
  const fail = msg => dialog({title: '목사님 로그인', msg, ok: '확인', fn: () => {}});
  if (!store.isReady()) return fail('아직 연결 중입니다. 잠시 뒤 다시 눌러 주세요.');
  if (saved) {
    if (await store.resume()) {
      const k = await store.keys();
      if (k && k.salt === saved.salt) { admin = saved.key; await adminLoad(); return list(); }
    }
    await forget();
  }
  // 먼저 교회 구글 계정, 그다음 목사님 비밀번호(글을 푸는 열쇠)
  try { await store.signIn(); }
  catch (e) { console.warn(e); return fail('교회 구글 계정으로 로그인해야 합니다.'); }
  const keys = await store.keys();
  if (!keys) return dialog({title: '목사님 비밀번호 정하기', msg: ADMIN_PW_MIN + '자 이상으로 두 번 입력해 주세요. 잊으면 지난 글을 볼 수 없습니다.', pw: true, pw2: true, keep: true, ok: '저장', fn: async (a, b, keep) => {
    if (a.length < ADMIN_PW_MIN) return ADMIN_PW_MIN + '자 이상으로 정해 주세요.';
    if (a !== b) return '두 비밀번호가 다릅니다.';
    const k = await makeAdminKeys(a); await store.setKeys(k);
    admin = await openAdminKey(k, a); if (keep) await keepLogin(k.salt, admin);
    await adminLoad(); await list();
  }});
  dialog({title: '목사님 로그인', msg: '목사님 비밀번호를 입력해 주세요.', pw: true, keep: true, ok: '로그인', fn: async (pw, _, keep) => {
    try { admin = await openAdminKey(keys, pw); } catch (e) { return '비밀번호가 맞지 않습니다.'; }
    if (keep) await keepLogin(keys.salt, admin);
    await adminLoad(); await list();
  }});
};
$('bNew').onclick = async () => {
  if (!await store.keys()) return dialog({title: '준비 중', msg: '목사님이 먼저 비밀번호를 정해야 글을 받을 수 있습니다.', ok: '확인', fn: () => {}});
  $('bForm').reset(); $('fErr').textContent = ''; pane('bForm');
};
$('bForm').onsubmit = async e => {
  e.preventDefault();
  const btn = e.target.querySelector('button.btn:not(.sub)');
  if (btn.disabled) return;
  const post = {title: $('fTitle').value.trim(), body: $('fBody').value.trim(), tel: $('fTel').value.trim()}, pw = $('fPw').value;
  const m = !post.title ? '제목을 입력해 주세요.' : !post.body ? '내용을 입력해 주세요.' : pw.length < POST_PW_MIN ? '비밀번호를 ' + POST_PW_MIN + '자 이상 정해 주세요.' : '';
  $('fErr').textContent = m; if (m) return;
  btn.disabled = true;
  try {
    const keys = await store.keys(), id = hex(rand(12)), salt = b64(rand(16)), raw = rand(32);
    const {key, token} = await derive(pw, salt);
    const pub = await subtle.importKey('spki', unb64(keys.pub), RSA, false, ['encrypt']);
    const doc = {...await sealJson(await aesKey(raw), post, id), forAuthor: await seal(key, raw, id), forAdmin: b64(await subtle.encrypt(RSA, pub, raw)), reply: null};
    await store.add({id, salt, date: today(), at: Date.now(), answered: false}, token, doc);
    $('bForm').reset();
    if (admin) await adminLoad();
    await list();
  } catch (x) { console.error(x); $('fErr').textContent = '등록하지 못했습니다. 다시 시도해 주세요.'; }
  btn.disabled = false;
};
$('board').addEventListener('click', e => { if (e.target.closest('[data-back]')) list(); });
document.querySelectorAll('[data-f]').forEach(c => c.onclick = () => { filter = c.dataset.f; document.querySelectorAll('[data-f]').forEach(x => x.classList.toggle('on', x === c)); draw(); });
$('bSort').onclick = () => { desc = !desc; $('bSort').textContent = desc ? '최신순 ↓' : '오래된순 ↑'; draw(); };
/* ---------- 일정·표어 관리(목사님) ---------- */
const shortDate = d => d.slice(2), WEEK = '일월화수목금토';
// 'yy-mm-dd' -> 'YYYY-MM-DD', 없는 날짜면 ''
function longDate(t) {
  const m = /^(\d{2})-(\d{1,2})-(\d{1,2})$/.exec(t.trim()); if (!m) return '';
  const d = new Date(2000 + +m[1], m[2] - 1, +m[3]);
  return d.getMonth() === m[2] - 1 ? d.getFullYear() + '-' + String(+m[2]).padStart(2, '0') + '-' + String(+m[3]).padStart(2, '0') : '';
}
function drawEvents() {
  const L = [...window.SITE.get().events].sort((a, b) => a.date.localeCompare(b.date));
  $('eRows').innerHTML = L.length ? L.map(e => '<li><span><small>' + shortDate(e.date) + ' (' + WEEK[new Date(e.date + 'T00:00').getDay()] + ') ' + esc(e.time) + '</small><b>' + esc(e.title) + '</b></span><button type="button" class="btn sub" data-del="' + e.date + '|' + esc(e.title) + '">삭제</button></li>').join('') : '<li>등록한 일정이 없습니다.</li>';
}
$('bManage').onclick = () => {
  const m = window.SITE.get().motto;
  $('mText').value = m.text; $('mRef').value = m.ref; $('mYear').value = m.year;
  $('eDate').value = $('eTime').value = $('eTitle').value = ''; $('eErr').textContent = $('mErr').textContent = '';
  drawEvents(); pane('bSite');
};
const saveSite = async v => { await store.setSite(v); window.SITE.apply(); };
$('mSave').onclick = async () => {
  const motto = {text: $('mText').value.trim(), ref: $('mRef').value.trim(), year: $('mYear').value.trim()};
  if (!motto.text) { $('mErr').textContent = '표어를 입력해 주세요.'; return; }
  const old = window.SITE.get().motto;
  if (old.points && old.text === motto.text) motto.points = old.points;   // 문장을 그대로 두면 실천 항목도 남긴다
  await saveSite({...window.SITE.get(), motto}); $('mErr').textContent = '';
  $('mSave').textContent = '저장했습니다'; setTimeout(() => $('mSave').textContent = '표어 저장', 1500);
};
$('eForm').onsubmit = async e => {
  e.preventDefault();
  const date = longDate($('eDate').value), time = $('eTime').value.trim(), title = $('eTitle').value.trim();
  const msg = !date ? '날짜를 27-01-01 형식으로 입력해 주세요.' : !title ? '일정 이름을 입력해 주세요.' : '';
  $('eErr').textContent = msg; if (msg) return;
  const site = window.SITE.get();
  await saveSite({...site, events: [...site.events, {date, time, title}]});
  $('eForm').reset(); drawEvents();
};
$('eRows').onclick = e => {
  const b = e.target.closest('[data-del]'); if (!b) return;
  dialog({title: '일정 삭제', msg: '이 일정을 삭제할까요?', ok: '삭제', fn: async () => {
    const site = window.SITE.get(), i = site.events.findIndex(x => x.date + '|' + x.title === b.dataset.del);
    if (i >= 0) site.events.splice(i, 1);
    await saveSite(site); drawEvents();
  }});
};
if (!store) { $('bNew').hidden = true; $('bAdmin').hidden = true; }
list();
})();
