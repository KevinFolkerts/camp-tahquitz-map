// The flat map by itself (made by _work/build_standalone2d.py from interactive-map: edit there, not here).
// It never loads the 3D map; the screen runs as it does on a device that cannot show 3D.
//   index.html#commissary  opens a place's card      ?tour=1  starts "A day at camp"
import { makeUI } from './ui.js?v=202612151215';
import { makeMap2D } from './map2d.js?v=202612151215';

const V = '?v=202612151215';
const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);
const json = (u, optional) => fetch(u + V).then((r) => { if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); }).catch((e) => { if (optional) return null; throw e; });

(async () => {
  const [meta, placesDoc, campsites, stats] = await Promise.all([json('data/meta.json'), json('data/places.json'), json('data/campsites.json', true), json('data/stats.json', true)]);
  const ui = makeUI({ meta, placesDoc, campsites, stats });
  ui.no3d = true; ui.userChose2d = true; ui.load3d = () => Promise.reject(new Error('this page is the flat map'));
  window.__ui = ui;
  ui.addView(makeMap2D(ui));
  document.body.classList.add('ready', 'no-3d');
  // Shown in a frame on the camp's website, a place's link is the website page's address, not this file's. The website
  // page hands its own address over in ?at=, and passes a #place on to the frame.
  const at = (() => { try { const u = new URL(q.get('at') || ''); return /^https:$/.test(u.protocol) && /(^|\.)camptahquitz\.com$/.test(u.hostname) ? u.origin + u.pathname : ''; } catch { return ''; } })();
  // (the website's own round accessibility button sits over the frame's bottom right corner: the compass moves up clear of it)
  if (at) { const s = document.createElement('style'); s.textContent = '#compass { bottom: 84px; }'; document.head.append(s); }
  if (at) $('card-link').addEventListener('click', async (e) => {
    e.stopImmediatePropagation(); const b = $('card-link'), link = at + location.hash;
    try { await navigator.clipboard.writeText(link); b.textContent = 'Link copied'; } catch { prompt('Copy this link', link); }
    setTimeout(() => (b.textContent = 'Copy link'), 1800);
  }, true);
  if (q.has('tour')) ui.startTour(isNaN(+q.get('tour')) ? q.get('tour') : +q.get('tour')).catch((e) => console.error('tour', e));
  await ui.fromHash(1);
})().catch((err) => {
  console.error(err);
  $('note').hidden = false;
  $('note').textContent = 'The map could not be loaded. Please try again. (' + String((err && (err.message || err)) || 'unknown').slice(0, 200) + ')';
});
