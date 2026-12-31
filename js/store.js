// 저장소: Firebase(Firestore + 구글 로그인). 아래 연결 정보는 공개해도 되는 값이고,
// 누가 무엇을 읽고 쓸 수 있는지는 Firebase에 올린 보안 규칙이 막는다.
// 글은 board.js가 암호로 바꾼 뒤 넘겨 주므로 여기에는 암호문만 지나간다.
(() => {
const CONFIG = {
  apiKey: 'AIzaSyBOMnqYOW_u45c6nQQhcvCEI95F6t6Htr4',
  authDomain: 'solchi-church.firebaseapp.com',
  projectId: 'solchi-church',
  appId: '1:588124937274:web:84661a5794d35e6e8ce903'
};
const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';

// 암호 기능은 https(또는 내 PC)에서만 동작한다.
if (!(window.crypto && crypto.subtle)) { window.STORE = null; return; }

// '이 기기에서 기억하기'를 고른 기기만 로그인을 남긴다. 그 밖에는 창을 닫으면 끝난다.
const KEEP = 'solchi-admin-keep';
const kept = () => { try { return localStorage.getItem(KEEP) === '1'; } catch (e) { return false; } };
let db, fs, auth, au, site = null, admin = false;
const ref = (c, id) => fs.doc(db, c, id);
const read = async (c, id) => { const s = await fs.getDoc(ref(c, id)); return s.exists() ? s.data() : null; };
const batch = async f => { const b = fs.writeBatch(db); f(b); await b.commit(); };
const key = (id, token) => id + '_' + token;

const init = (async () => {
  const [app, f, a] = await Promise.all(['app', 'firestore', 'auth'].map(n => import(SDK + n + '.js')));
  fs = f; au = a;
  const fb = app.initializeApp(CONFIG);
  db = fs.getFirestore(fb);
  auth = au.initializeAuth(fb, {persistence: kept() ? au.browserLocalPersistence : au.inMemoryPersistence, popupRedirectResolver: au.browserPopupRedirectResolver});
  await auth.authStateReady();
})();
// 일정·표어는 첫 화면에 필요하므로 먼저 읽는다. 늦거나 실패하면 기본값으로 보여 준다.
const loadSite = init.then(() => read('meta', 'site')).then(v => { site = v; }).catch(e => console.warn('일정·표어를 읽지 못함', e));
const ready = Promise.race([loadSite, new Promise(r => setTimeout(r, 4000))]);

window.STORE = {
  ready,
  isReady: () => !!auth,
  // 목사님(교회 구글 계정)인지는 관리자만 읽을 수 있는 문서를 읽어 보고 판단한다.
  signIn: async () => {
    const provider = new au.GoogleAuthProvider();
    provider.setCustomParameters({prompt: 'select_account'});
    await au.signInWithPopup(auth, provider);
    try { await fs.getDoc(ref('meta', 'priv')); }
    catch (e) { await au.signOut(auth); throw e; }
    admin = true;
  },
  // 기억해 둔 로그인이 아직 쓸 수 있는지
  resume: async () => {
    await init;
    if (!auth.currentUser) return false;
    try { await fs.getDoc(ref('meta', 'priv')); } catch (e) { return false; }
    admin = true;
    return true;
  },
  remember: async () => {
    localStorage.setItem(KEEP, '1');
    await au.setPersistence(auth, au.browserLocalPersistence);
  },
  signOut: async () => {
    admin = false;
    try { localStorage.removeItem(KEEP); } catch (e) { /* 저장을 막은 브라우저 */ }
    if (!auth) return;
    await au.signOut(auth);
    await au.setPersistence(auth, au.inMemoryPersistence);
  },
  keys: async () => {
    await init;
    const pub = await read('meta', 'pub');
    if (!pub) return null;
    return admin ? {...pub, ...await read('meta', 'priv')} : pub;
  },
  setKeys: async k => batch(b => {
    b.set(ref('meta', 'pub'), {pub: k.pub});
    b.set(ref('meta', 'priv'), {salt: k.salt, priv: k.priv});
  }),
  site: () => site,
  setSite: async v => { await fs.setDoc(ref('meta', 'site'), v); site = v; },
  list: async () => { await init; return (await fs.getDocs(fs.collection(db, 'index'))).docs.map(d => d.data()); },
  add: async (row, token, doc) => batch(b => {
    b.set(ref('index', row.id), row);
    b.set(ref('docs', key(row.id, token)), doc);
  }),
  get: async (id, token) => read('docs', key(id, token)),
  all: async () => (await fs.getDocs(fs.collection(db, 'docs'))).docs.map(d => {
    const [id, token] = d.id.split('_');
    return {id, token, doc: d.data()};
  }),
  setReply: async (id, token, reply) => batch(b => {
    b.update(ref('docs', key(id, token)), {reply});
    b.update(ref('index', id), {answered: true});
  }),
  remove: async (id, token) => {
    // 글쓴이는 글의 토큰(비밀번호에서 나온 값)을 먼저 남겨야 목록에서도 지울 수 있다.
    if (!admin) await fs.setDoc(ref('del', id), {k: token});
    await batch(b => { b.delete(ref('docs', key(id, token))); b.delete(ref('index', id)); });
  }
};
})();
