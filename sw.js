// Guarda a app no telemóvel para funcionar sem internet.
// Ao mudar a app, aumenta o número da versão para os telemóveis receberem a nova.
const C = 'sistema-v8';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  // Página: tenta a rede (para receber atualizações), senão usa a cópia guardada.
  if (r.mode === 'navigate' || u.pathname.endsWith('.html') || u.pathname.endsWith('/')) {
    // Espera pela página inteira antes de a entregar e guardar, para nunca ficar cortada a meio.
    const net = fetch(r).then(async res => {
      if (!res.ok) return res;
      const body = await res.arrayBuffer(), h = { 'Content-Type': 'text/html; charset=utf-8' };
      const c = await caches.open(C);
      await c.put('./index.html', new Response(body.slice(0), { headers: h }));
      return new Response(body, { headers: h });
    });
    e.waitUntil(net.catch(() => {}));
    const slow = new Promise(ok => setTimeout(ok, 3000)).then(() => caches.match('./index.html'));
    e.respondWith(Promise.race([net, slow]).then(x => x || net).catch(() => caches.match('./index.html')));
    return;
  }
  // Resto (ícones, letras): usa a cópia guardada; se não houver, vai à rede e guarda.
  e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => {
    if (res.ok || res.type === 'opaque') { const cp = res.clone(); e.waitUntil(caches.open(C).then(c => c.put(r, cp))); }
    return res;
  })));
});
