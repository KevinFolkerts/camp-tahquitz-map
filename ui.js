// The screen: the one line of words, search, the place cards and their pins, Play, the compass, and the 2D / 3D switch.
// It knows nothing about how a map is drawn. Two views plug into it: the flat map (map2d.js), which shows at once, and the
// 3D map (app.js), which loads behind it. Both share the same pins, the same cards and the same search.
//
// A view: { kind: '2d' | '3d', focus(place), fitRoute(route), home(), getFlat() -> { x, z, mpp }, setFlat({ x, z, mpp }),
//           show(on), outline(siteId | null), showRoute(route | null) }  and, in 3D only: walkTo(place), walkRoute(route),
//           ride(name), setWhen(key), elevFt(x, z), nowSource().
import { loadForecast, skyWords, skyIcon } from './wx.js?v=202612211300';

const V = '?v=202612211300';
const $ = (id) => document.getElementById(id);
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const link = (href, text, cls) => { const a = mk('a', cls, text); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };
const TZ = 'America/Los_Angeles';
export const hhmm = (ms) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).format(new Date(ms)).toLowerCase();
const WHEN = [['now', 'Now'], ['morning', 'Morning'], ['sunset', 'Sunset'], ['night', 'Night'], ['spring', 'Spring'], ['summer', 'Summer'], ['fall', 'Fall'], ['winter', 'Winter']];

export function makeUI({ meta, placesDoc, campsites, stats }) {
  const E = meta.extent_m, HALF = E / 2, MPA = meta.m_per_art_px, cats = placesDoc.categories;
  const ui = { meta, cats, E, HALF, places: [], minor: [], routes: [], campsites: campsites || { sites: {} }, stats: stats || { elev: {}, routes: {} },
    selected: null, selRoute: null, views: {}, view: null, view2d: null, view3d: null, mode: '2d', tourOn: false, no3d: false, userChose2d: false, fc: null };
  const listeners = {};
  ui.on = (k, f) => { (listeners[k] ||= []).push(f); };
  const emit = (k, ...a) => { for (const f of listeners[k] || []) f(...a); };
  ui.emit = emit;

  // ---------- places and their pins ----------
  // The 27 small ones (roads, parking, restrooms, assembly points) have no pin and no card: the flat map has them drawn in,
  // and the 3D map writes road names along the road and lays small signs on the ground (app.js).
  const pinLayer = $('pins');
  ui.addPlace = (p) => {
    const o = { ...p, x: p.px[0] * MPA - HALF, z: p.px[1] * MPA - HALF, y: 0, w: 60, occluded: false };
    if (p.minor) { ui.minor.push(o); return o; }
    const el = mk('div', `pin ${p.cat} hidden`); el.style.setProperty('--c', cats[p.cat].color);
    const dot = mk('span', 'dot'); if (p.cat === 'campsite') dot.textContent = p.short;
    el.append(dot, mk('span', 'txt', p.cat === 'campsite' ? (p.title || p.name) : (p.short || p.name)));
    el.title = p.title || p.name; el.style.zIndex = String(p.pri);
    el.addEventListener('click', (ev) => { ev.stopPropagation(); if (!ui.tourOn) ui.select(o, true); });
    pinLayer.append(el); o.el = el;
    if (p.tag) {                                                // where its name is written on the flat map: a tap on the name opens the card too
      const t = mk('div', 'tag hidden'); t.addEventListener('click', (ev) => { ev.stopPropagation(); if (!ui.tourOn) ui.select(o, false); });
      pinLayer.append(t); o.tagEl = t; el.classList.add('tagged');
      const hot = (on) => () => { t.classList.toggle('hot', on); el.classList.toggle('hot', on); };      // the mouse over the name or the dot lights up both
      for (const e of [t, el]) { e.addEventListener('mouseenter', hot(true)); e.addEventListener('mouseleave', hot(false)); }
    }
    ui.places.push(o); ui.byPri = [...ui.places].sort((a, b) => b.pri - a.pri);
    return o;
  };
  for (const p of placesDoc.places) ui.addPlace(p);
  ui.measurePins = () => { for (const p of ui.places) { const w = p.el.querySelector('.txt').offsetWidth; if (w) p.w = w; } };
  // which places show at a zoom (mpp: metres to a screen pixel): the more important the place, the farther out it shows
  // a small place that belongs to a bigger one (places.json parent: the Shower House to the Family Cabins, the Lake House to
  // the lake, the apartment to K Lodge) shows only close in, or while that place, or itself, is open
  ui.near = (p, mpp, at = 0.75) => p === ui.selected || (!!ui.selected && (p.parent === ui.selected.id || ui.selected.parent === p.parent && !!p.parent)) || mpp < at;
  ui.showsAt = (p, mpp) => (p.parent ? ui.near(p, mpp) : p === ui.selected || p.pri >= 8 || (p.pri >= 7 ? mpp < 2.0 : p.pri >= 5 ? mpp < 2.6 : mpp < 1.3));
  // the outline a place's card lights up: a campsite's area, or an area outlined in the master file (data/areas.json)
  ui.areas = {}; fetch('data/areas.json' + V).then((r) => r.json()).then((d) => { ui.areas = d; if (ui.selected) emit('select', ui.selected); }).catch(() => {});
  ui.areaOf = (id) => (id && ((ui.campsites.sites[id] && ui.campsites.sites[id].poly) || ui.areas[id])) || null;
  // the pins in view (each with p.sx, p.sy on screen), most important first: a label that would cover another, or a dot, gives way
  ui.layoutLabels = (vis, mpp = 0) => {
    const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1], labels = [];
    for (const p of vis) { const r = p.cat === 'campsite' ? 13 : 9; p.dot = [p.sx - r, p.sy - r, p.sx + r, p.sy + r]; }
    for (const p of vis) {
      if (p.cat === 'campsite') continue;
      const box = [p.sx + 9, p.sy - 11, p.sx + 16 + p.w, p.sy + 11];
      const clash = p !== ui.selected && (labels.some((b) => hit(box, b)) || vis.some((o) => o !== p && hit(box, o.dot)));
      p.el.classList.toggle('nolabel', clash);
      if (clash && mpp > 1.6) p.el.classList.add('hidden');     // from far out, a dot with no name says nothing
      if (!clash) labels.push(box);
    }
  };

  // ---------- the card ----------
  const setHash = (id) => history.replaceState(null, '', location.pathname + location.search + (id ? '#' + id : ''));
  ui.elevOf = (p) => (ui.view3d ? ui.view3d.elevFt(p.x, p.z) : ui.stats.elev[p.id]);
  let photoAt = 0;
  // Winter at camp (Kevin, 2026-12-19): December 1 to March 31 by the camp's calendar, or the 3D map set to Winter. Then a card
  // with a snow photo (p.winter) shows it first, still three photos in all.
  const campMonth = new Intl.DateTimeFormat('en-US', { timeZone: TZ, month: 'numeric' });
  ui.isWinter = () => {
    const s = ui.view3d && ui.view3d.nowSource ? ui.view3d.nowSource() : null;
    if (s && s.season && s.season !== 'auto') return s.season === 'winter';
    const m = +campMonth.format(new Date(s ? s.ms : Date.now()));
    return m === 12 || m <= 3;
  };
  const photosOf = (p) => {
    const list = p.photos || (p.photo ? [p.photo] : []);
    return p.winter && ui.isWinter() ? [p.winter, ...list.filter((f) => f !== p.winter)].slice(0, 3) : list;
  };
  function showPhoto(p) {
    const list = photosOf(p), box = $('card-photos');
    box.hidden = !list.length; if (!list.length) return;
    photoAt = ((photoAt % list.length) + list.length) % list.length;
    $('card-photo').src = list[photoAt] + V; $('card-photo').alt = p.title || p.name;
    $('card-photo-n').hidden = list.length < 2; $('card-photo-n').textContent = `${photoAt + 1} / ${list.length}`;
  }
  $('card-photos').addEventListener('click', () => { if (ui.selected) { photoAt++; showPhoto(ui.selected); } });
  function fillCard(p) {
    $('card').style.setProperty('--c', cats[p.cat].color);
    $('card-cat').textContent = cats[p.cat].label; $('card-name').textContent = p.title || p.name;
    $('card-status').hidden = !p.status; $('card-status').textContent = p.status || '';
    const facts = [...(p.facts || [])], ft = ui.elevOf(p); if (ft) facts.push(`Elevation ${Math.round(ft).toLocaleString()} ft`);
    $('card-facts').replaceChildren(...facts.map((f) => mk('li', null, f))); $('card-facts').hidden = !facts.length;
    $('card-desc').textContent = p.desc || ''; $('card-desc').hidden = !p.desc;
    $('card-stats').hidden = true;
    photoAt = 0; showPhoto(p);
    const a = $('card-main'); a.hidden = !p.action; if (p.action) { a.href = p.action.url; a.textContent = p.action.label; }
    const m = $('card-more'); if (m) { m.hidden = !p.more; if (p.more) { m.href = p.more.url; m.textContent = p.more.label; } }      // a second, lighter link (the ranges: rental sessions)
    $('card-walk').textContent = p.id === 'ranger-truck' ? 'Ride along' : 'Walk here'; $('card-walk').hidden = ui.no3d;
    showBadges(p);
  }
  // Where a place should sit on screen while its card is open, in px above the middle of the screen. On a wide screen the card
  // is a panel at the side and the middle is clear (0). On a phone the card is a sheet over the lower half, so the place goes
  // in the middle of the strip of map left between the top bar and the card.
  ui.cardShift = () => {
    const c = $('card'); if (c.hidden) return 0;
    const r = c.getBoundingClientRect(); if (r.width < innerWidth * 0.9) return 0;
    const top = $('top').getBoundingClientRect().bottom;
    return Math.max(0, innerHeight / 2 - (top + Math.max(r.top, top + 60)) / 2);
  };
  // how much of the bottom of the screen a phone's card sheet covers, in px (0 with no card, or with the card at the side)
  ui.sheetCover = () => { const c = $('card'); if (c.hidden) return 0; const r = c.getBoundingClientRect(); return r.width < innerWidth * 0.9 ? 0 : Math.max(0, innerHeight - r.top); };
  ui.select = (p, fly) => {
    if (ui.selected) { ui.selected.el.classList.remove('sel'); if (ui.selected.tagEl) ui.selected.tagEl.classList.remove('sel'); }
    if (ui.selRoute) { ui.selRoute = null; emit('route', null); }
    ui.selected = p || null; document.body.classList.toggle('card-open', !!p);
    emit('select', ui.selected);
    if (!p) { $('card').hidden = true; setHash(''); return; }
    p.el.classList.add('sel'); if (p.tagEl) p.tagEl.classList.add('sel'); fillCard(p); $('card').hidden = false; $('card').scrollTop = 0; setHash(p.id);
    if (fly && ui.view) ui.view.focus(p);
  };
  // a trail or a road: its name and its length (the climb and the walking time come from the terrain: data/stats.json, or the 3D map)
  ui.routeStats = (r) => {
    let len = 0; for (let i = 1; i < r.line.length; i++) len += Math.hypot(r.line[i][0] - r.line[i - 1][0], r.line[i][1] - r.line[i - 1][1]);
    const s = { mi: len / 1609.344, ...(ui.stats.routes[r.id] || {}), ...(r.up !== undefined ? { up: r.up, down: r.down, mins: r.mins } : {}) }, ft = (m) => Math.round(m / 0.3048).toLocaleString();
    const climb = s.up !== undefined ? ` · climbs ${ft(s.up)} ft, drops ${ft(s.down)} ft` : '';
    return r.kind === 'trail' ? `${s.mi.toFixed(2)} miles one way${climb}${s.mins ? ` · about ${s.mins} minutes on foot` : ''}` : `${s.mi.toFixed(2)} miles within this map${climb}`;
  };
  ui.selectRoute = (r, fly) => {
    if (ui.selected) { ui.selected.el.classList.remove('sel'); if (ui.selected.tagEl) ui.selected.tagEl.classList.remove('sel'); ui.selected = null; emit('select', null); }
    ui.selRoute = r || null; document.body.classList.toggle('card-open', !!r);
    emit('route', ui.selRoute);
    if (!r) { $('card').hidden = true; setHash(''); return; }
    $('card').style.setProperty('--c', '#c2410c');
    $('card-cat').textContent = r.kind === 'trail' ? 'Trail' : 'Road'; $('card-name').textContent = r.name;
    for (const id of ['card-status', 'card-facts', 'card-desc', 'card-photos', 'card-main', 'card-more', 'card-badges']) if ($(id)) $(id).hidden = true;
    $('card-stats').hidden = false; $('card-stats').textContent = ui.routeStats(r);
    $('card-walk').textContent = 'Walk it'; $('card-walk').hidden = ui.no3d;
    $('card').hidden = false; setHash(r.id);
    if (fly && ui.view) ui.view.fitRoute(r);
  };
  $('card-close').addEventListener('click', () => (ui.selRoute ? ui.selectRoute(null) : ui.select(null)));
  $('card-link').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(location.href); $('card-link').textContent = 'Link copied'; }
    catch { $('card-link').textContent = 'Copy from address bar'; }
    setTimeout(() => ($('card-link').textContent = 'Copy link'), 1800);
  });
  $('card-walk').addEventListener('click', async () => {
    const p = ui.selected, r = ui.selRoute;
    const v = await ui.go3d().catch(() => null); if (!v) return;
    if (r) v.walkRoute(r); else if (p && p.id === 'ranger-truck') v.ride('truck'); else if (p) v.walkTo(p);
  });

  // summer camp merit badges on the program-area cards (data/badges.json, from the camp website's merit badge data)
  let badgesP = null;
  async function showBadges(p) {
    const box = $('card-badges'); box.hidden = true; box.replaceChildren();
    if (p.cat !== 'program' && p.id !== 'kiwanis-lodge' && p.id !== 'lake') return;
    badgesP ||= fetch('data/badges.json' + V).then((r) => r.json()).catch(() => null);
    const B = await badgesP, e = B && B.places[p.id];
    if (!e || ui.selected !== p) return;
    box.append(mk('h3', null, 'Summer camp merit badges'));
    const sub = mk('div', 'mb-sub', e.area + (e.isNew ? ' · ' + e.isNew : '') + (e.url ? ' · ' : ''));
    if (e.url) sub.append(link(e.url, 'Program page'));
    box.append(sub);
    const tag = (t, cls) => mk('span', 'mb-tag ' + cls, t);
    if (e.badges.length) {
      const ul = mk('ul', 'mb-list');
      for (const b of e.badges) {
        const li = mk('li'), row = mk('button', 'mb-row'), more = mk('div', 'mb-more'); more.hidden = true;
        const img = mk('img'); img.src = 'img/badges/' + b.key + '.webp'; img.alt = ''; img.loading = 'lazy'; img.width = img.height = 40;
        const txt = mk('div', 'mb-txt'); txt.append(mk('strong', null, b.name));
        const tags = mk('div', 'mb-tags');
        if (b.level) tags.append(tag(b.level, 'lv-' + b.level.toLowerCase()));
        if (b.days) tags.append(tag(b.days + ' days', 'days'));
        if (b.eagle) tags.append(tag('Eagle Required', 'eagle'));
        if (b.isNew) tags.append(tag(b.isNew, 'new'));
        txt.append(tags); row.append(img, txt);
        row.setAttribute('aria-expanded', 'false');
        row.addEventListener('click', () => { more.hidden = !more.hidden; row.setAttribute('aria-expanded', String(!more.hidden)); });
        if (b.desc) more.append(mk('p', null, b.desc));
        more.append(link(b.req, 'Official requirements'));
        li.append(row, more); ul.append(li);
      }
      box.append(ul);
    }
    if (e.mentor.length) {
      box.append(mk('h4', null, 'Mentor badges'));
      box.append(mk('p', 'mb-note', "Work on these at your own pace during the week and meet with this area's staff to review them, like a merit badge counselor back home. Some requirements are done before camp."));
      const ul = mk('ul', 'mb-chips');
      for (const b of e.mentor) {
        const li = mk('li'), a = link(b.req, b.name + (b.eagle ? ' ★' : '')); if (b.note) a.title = b.note;
        li.append(a); if (b.note) li.append(mk('span', 'mb-chipnote', b.note)); ul.append(li);
      }
      box.append(ul);
    }
    const foot = mk('p', 'mb-foot', 'Offerings are subject to change. ');
    foot.append(link(B.page, 'All Summer 2027 merit badges'));
    box.append(foot);
    box.hidden = false;
  }

  // ---------- search: places, campsites by number or name, trails and roads by name ----------
  const search = $('search'), results = $('results');
  let hits = [], routesP = null;
  // the trails and roads (data/routes.json): fetched when first needed on the flat map; the 3D map hands over its own
  ui.needRoutes = () => (routesP ||= ui.routes.length ? Promise.resolve(ui.routes)
    : fetch('data/routes.json' + V).then((r) => r.json()).then((d) => { if (!ui.routes.length) ui.routes = d; return ui.routes; }).catch(() => ui.routes));
  function runSearch() {
    const s = search.value.trim().toLowerCase();
    results.replaceChildren();
    const has = (t) => (t || '').toLowerCase().includes(s);
    hits = s ? [...ui.places.filter((p) => has(p.name) || has(p.title) || (p.short || '').toLowerCase() === s), ...ui.routes.filter((r) => has(r.name))].slice(0, 8) : [];
    for (const p of hits) {
      const li = mk('li'); li.append(mk('span', null, p.title || p.name), mk('small', null, p.kind ? (p.kind === 'trail' ? 'Trail' : 'Road') : cats[p.cat].label));
      li.addEventListener('click', () => pick(p));
      results.append(li);
    }
    results.hidden = hits.length === 0;
  }
  function pick(p) { search.value = ''; results.hidden = true; search.blur(); if (p.kind) ui.selectRoute(p, true); else ui.select(p, true); }
  search.addEventListener('focus', () => ui.needRoutes().then(runSearch));
  search.addEventListener('input', runSearch);
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter' && hits[0]) pick(hits[0]); if (e.key === 'Escape') { search.value = ''; runSearch(); search.blur(); } });

  // ---------- the one line of words ----------
  // "Right now at camp: 5:02 pm, light rain, 41°F". With the 3D map showing another time or season, it says which, and a
  // tap brings up the choices: now, morning, sunset, night, and the four seasons.
  ui.nowSource = () => { const c = ui.fc && ui.fc.current; return { ms: Date.now(), live: true, sky: c ? skyWords(c.weather_code) : '', tempF: c ? c.temperature_2m : null, code: c ? c.weather_code : null, night: c ? c.is_day === 0 : false }; };
  function showNow() {
    const s = (ui.view3d && ui.view3d.nowSource ? ui.view3d.nowSource() : ui.nowSource()), bits = [hhmm(s.ms)];
    if (s.sky) bits.push(s.sky); if (s.tempF != null) bits.push(`${Math.round(s.tempF)}°F`);
    $('now-text').textContent = ui.tourOn ? '' : s.live ? `Right now at camp: ${bits.join(', ')}` : `Showing ${s.what || 'another time'}: ${bits.join(', ')}`;
    $('now').classList.toggle('set', !s.live);
    const ic = ui.tourOn ? '' : skyIcon(s.code, s.night), box = $('now-icon');           // the sky as a small picture before the words
    if (box.dataset.k !== ic) { box.dataset.k = ic; box.innerHTML = ic; box.hidden = !ic; }
  }
  ui.showNow = showNow;
  const when = $('when');
  for (const [k, label] of WHEN) { const b = mk('button', k === 'spring' ? 'gap' : null, label); b.dataset.when = k; when.append(b); }
  when.addEventListener('click', async (e) => {
    const k = e.target.dataset && e.target.dataset.when; if (!k) return;
    when.hidden = true;
    if (k === 'now' && !ui.view3d) return;
    const v = await ui.go3d().catch(() => null); if (v) { v.setWhen(k); showNow(); }
  });
  $('now').addEventListener('click', () => { if (ui.no3d) return; when.hidden = !when.hidden; });
  document.addEventListener('pointerdown', (e) => { if (!when.hidden && !when.contains(e.target) && !$('now').contains(e.target)) when.hidden = true; });
  setInterval(showNow, 15000); showNow();
  loadForecast().then((f) => { ui.fc = f.data; showNow(); });

  // ---------- 2D and 3D ----------
  ui.addView = (v) => { ui.views[v.kind] = v; if (v.kind === '3d') ui.view3d = v; else ui.view2d = v; if (!ui.view) { ui.view = v; v.show(true); } };
  // lift: the first time the 3D map is ready, it opens looking straight down at exactly what the flat map shows, the flat
  // map fades away over it, and the view tilts up into 3D
  ui.setMode = (m, { lift = false, keepView = false } = {}) => {
    const v = ui.views[m]; if (!v || ui.mode === m) return;
    const from = ui.view, flat = keepView ? null : from.getFlat();
    ui.mode = m; ui.view = v;
    document.body.classList.toggle('mode-3d', m === '3d'); pinLayer.classList.toggle('flat', m === '2d');
    $('mode-2d').setAttribute('aria-pressed', String(m === '2d')); $('mode-3d').setAttribute('aria-pressed', String(m === '3d'));
    if (flat) v.setFlat(flat, { lift });
    v.show(true); from.show(false, { lift });
    if (m === '3d') requestAnimationFrame(ui.measurePins);
    emit('mode', m); showNow();
  };
  let loading3d = null;
  // the 3D map: loaded once, on a good connection by itself, otherwise when asked for
  ui.go3d = ({ auto = false, keepView = false } = {}) => {
    if (ui.no3d) return Promise.reject(new Error('no 3D on this device'));
    if (!loading3d) {
      $('loading').hidden = false; document.body.classList.add('loading-3d');
      loading3d = ui.load3d().then((v) => { ui.addView(v); return v; }, (err) => {
        console.error(err); ui.no3d = true; document.body.classList.add('no-3d');
        $('note').textContent = "This device can't show the 3D map, so here is the flat map. (" + String((err && (err.message || err)) || 'unknown').slice(0, 200) + ')'; $('note').hidden = false;
        setTimeout(() => { $('note').hidden = true; }, 9000);
        throw err;
      }).finally(() => { document.body.classList.remove('loading-3d'); });
    }
    return loading3d.then((v) => {
      if (!(auto && ui.userChose2d) && !ui.tourOn) ui.setMode('3d', { lift: auto && !keepView, keepView });
      $('loading').hidden = true; return v;
    }, (err) => { $('loading').hidden = true; throw err; });
  };
  $('mode-2d').addEventListener('click', () => { ui.userChose2d = true; if (!ui.tourOn) ui.setMode('2d'); });
  $('mode-3d').addEventListener('click', () => { ui.userChose2d = false; if (!ui.tourOn) ui.go3d().catch(() => {}); });
  $('compass').addEventListener('click', () => { if (ui.view && !ui.tourOn) ui.view.home(); });
  // + and -: on the flat map (the 3D map is zoomed by its own gestures)
  const zin = $('zoom-in'), zout = $('zoom-out');
  const zoomEnds = () => { const e = ui.view && ui.view.zoomEnds ? ui.view.zoomEnds() : [false, false]; zin.disabled = e[0]; zout.disabled = e[1]; $('zoom').hidden = !(ui.view && ui.view.zoomBy); };
  zin.addEventListener('click', () => { if (ui.view && ui.view.zoomBy) { ui.touched(); ui.view.zoomBy(0.5); } });
  zout.addEventListener('click', () => { if (ui.view && ui.view.zoomBy) { ui.touched(); ui.view.zoomBy(2); } });
  setInterval(zoomEnds, 300); ui.on('mode', zoomEnds);
  // Full screen, on the map itself. Where the browser lets this page fill the screen, it does. In a frame that may not
  // (the website's page), or on an iPhone, the button opens the map by itself in a new tab; the page opened by itself on a
  // device with no full screen has no button.
  { const fs = $('fs'), d = document, root = d.documentElement, framed = (() => { try { return window.top !== window; } catch { return true; } })();
    const can = !!(d.fullscreenEnabled || d.webkitFullscreenEnabled), isOn = () => !!(d.fullscreenElement || d.webkitFullscreenElement);
    const tab = () => window.open(location.href, '_blank', 'noopener');
    fs.hidden = !(can || framed);
    fs.addEventListener('click', () => {
      if (isOn()) return (d.exitFullscreen || d.webkitExitFullscreen).call(d);
      if (!can) return tab();
      try { const p = (root.requestFullscreen || root.webkitRequestFullscreen).call(root); if (p && p.catch) p.catch(() => { if (framed) tab(); }); } catch { if (framed) tab(); }
    });
    const sync = () => { const on = isOn(); fs.classList.toggle('on', on); fs.title = on ? 'Leave full screen' : 'Full screen'; fs.setAttribute('aria-label', fs.title); };
    d.addEventListener('fullscreenchange', sync); d.addEventListener('webkitfullscreenchange', sync); }

  // ---------- Play: a day at camp (tour.js, loaded when first pressed) ----------
  let tourP = null;
  ui.startTour = async (at) => {
    tourP ||= import('./tour.js' + V).then((m) => m.makeTour(ui));
    const t = await tourP; ui.tour = t; t.start(at); return t;
  };
  $('play').addEventListener('click', () => ui.startTour().catch((e) => console.error('tour', e)));

  // ---------- the help line: shown until the first touch, then never again on this device ----------
  { const help = $('help'); let seen = false; try { seen = !!localStorage.getItem('tahquitz-help'); } catch { /* private */ }
    if (seen) help.classList.add('gone');
    ui.touched = () => { if (seen) return; seen = true; help.classList.add('gone'); try { localStorage.setItem('tahquitz-help', '1'); } catch { /* private */ } }; }

  // ---------- links to a place or a trail: index.html#commissary ----------
  ui.fromHash = async (ms) => {
    const id = decodeURIComponent(location.hash.slice(1)); if (!id) return;
    const p = ui.places.find((o) => o.id === id);
    if (p) { ui.select(p, false); ui.view.focus(p, ms); return; }
    const r = (await ui.needRoutes()).find((o) => o.id === id);
    if (r) { ui.selectRoute(r, false); ui.view.fitRoute(r, ms); }
  };
  window.addEventListener('hashchange', () => ui.fromHash());
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && e.target.tagName !== 'INPUT') { if (!when.hidden) when.hidden = true; else if (ui.selected) ui.select(null); else if (ui.selRoute) ui.selectRoute(null); } });
  return ui;
}
