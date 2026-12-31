// 저장소. Firebase 연결 전까지 내 PC(localhost) 시험용만 있고, 실제 주소에서는 null이다.
(() => {
function localStore() {
  const K = 'solchi-board-test';
  const load = () => JSON.parse(localStorage.getItem(K) || '{"keys":null,"index":[],"docs":{}}');
  const change = f => { const d = load(); f(d); localStorage.setItem(K, JSON.stringify(d)); };
  return {
    keys: async () => load().keys,
    // 일정·표어(공개 내용). 저장한 적이 없으면 null
    site: () => load().site || null,
    setSite: async v => change(d => { d.site = v; }),
    setKeys: async k => change(d => { d.keys = k; }),
    list: async () => load().index,
    add: async (row, token, doc) => change(d => { d.index.push(row); d.docs[row.id + '_' + token] = doc; }),
    get: async (id, token) => load().docs[id + '_' + token] || null,
    all: async () => Object.entries(load().docs).map(([k, doc]) => ({id: k.split('_')[0], token: k.split('_')[1], doc})),
    setReply: async (id, token, reply) => change(d => { d.docs[id + '_' + token].reply = reply; d.index.find(r => r.id === id).answered = true; }),
    remove: async (id, token) => change(d => { delete d.docs[id + '_' + token]; d.index = d.index.filter(r => r.id !== id); })
  };
}
window.STORE = ['localhost', '127.0.0.1'].includes(location.hostname) && window.crypto && crypto.subtle ? localStore() : null;
})();
