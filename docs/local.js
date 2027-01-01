// Phone version only: stands in for the claude.ai store, keeping every day in this app on this device.
window.onPhone = true;
{
  const KEY = 'pixels-days';
  const read = () => JSON.parse(localStorage.getItem(KEY) || '{}'); // throws on damage, so damaged data is never overwritten
  const write = async (k, v) => { const all = read(); if (v) all[k] = v; else delete all[k]; localStorage.setItem(KEY, JSON.stringify(all)); };
  const snap = y => ({ metadata: { fromCache: false }, docs: Object.entries(read()).filter(([, v]) => v.y === y).map(([id, v]) => ({ id, data: () => v })) });
  const days = {
    doc: k => ({ set: v => write(k, v), delete: () => write(k, null) }),
    where: (field, op, y) => ({ limit: () => ({
      get: async () => snap(y),
      onSnapshot: (next, fail) => { let on = true; queueMicrotask(() => { if (on) try { next(snap(y)); } catch (e) { fail(e); } }); return () => { on = false; }; },
    }) }),
  };
  const save = async ({ filename, data }) => {
    const file = new File([data], filename, { type: filename.endsWith('.ics') ? 'text/calendar' : 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); } catch (e) { throw { code: e.name === 'AbortError' ? 'declined' : 'unavailable' }; }
      return;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  };
  const parts = { db: { collection: () => days }, user: { id: async () => 'phone' }, downloads: { save } };
  window.claude = { use: async name => parts[name] ?? null };
  navigator.storage?.persist?.();
  if (navigator.standalone === false) { // iPhone Safari, not yet opened from the Home Screen
    const p = document.createElement('p'); p.id = 'install';
    p.textContent = 'Add this page to your Home Screen first (Share, then Add to Home Screen) and log your days from there. Days logged in Safari stay in Safari.';
    document.body.prepend(p);
  }
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
