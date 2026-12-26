// An app that stays open for days would keep its old code. This asks now and then which version is live, and starts again only when nobody can lose anything.
const live = () => fetch('/', { method: 'HEAD', cache: 'no-store' }).then(r => r.ok ? r.headers.get('x-version') : null).catch(() => null);
let old = false, asked = Date.now(); const mine = live();
async function ask() {
  if (old || document.hidden || Date.now() - asked < 60e3) return; asked = Date.now();
  const [a, b] = [await mine, await live()]; old = !!a && !!b && a !== b;
}
setInterval(ask, 15 * 60e3);
// `idle` says whether this is a good moment for someone who just came back. Everyone else gets the new version when they move to another page.
export function refresh(idle) { document.addEventListener('visibilitychange', async () => { await ask(); if (outdated() && !document.hidden && idle()) location.reload(); }); }
export const outdated = () => old && navigator.onLine;
