// The flat map: Kevin's labelled drawing with the campsite areas shaded (img/flat, made by _work/build_map2d.py), laid in the
// same frame as the 3D map, so a place is in the same spot on both. It shows at once, before anything 3D is loaded, and is
// all a visitor needs on a slow connection or a device that cannot run 3D: drag to move, pinch or scroll to zoom, tap a
// place for its card, tap a trail for its name and length. The picture is one small image first (2048 px); sharper tiles
// (8 x 8 of 1024 px) are fetched for the part in view once the visitor zooms in.
const V = '?v=202612211300';
const $ = (id) => document.getElementById(id);
const SVG = 'http://www.w3.org/2000/svg';

export function makeMap2D(ui) {
  const E = ui.E, HALF = ui.HALF, host = $('flat'), pinLayer = $('pins'), BASE = 2048, NT = 8;
  const world = document.createElement('div'); world.className = 'world'; world.style.width = world.style.height = BASE + 'px';
  const base = new Image(); base.className = 'base'; base.alt = 'Map of Camp Tahquitz'; base.draggable = false; base.src = 'img/flat/base.webp' + V;
  const tiles = document.createElement('div'); tiles.className = 'tiles';
  const svg = document.createElementNS(SVG, 'svg'); svg.setAttribute('viewBox', `${-HALF} ${-HALF} ${E} ${E}`); svg.classList.add('over');
  world.append(base, tiles, svg); host.append(world);
  const st = { x: 0, z: 40, mpp: 2 }, size = () => [host.clientWidth || innerWidth, host.clientHeight || innerHeight];
  // The strip of screen left clear between the top bar (search, 2D/3D, the line of words) and the buttons along the bottom
  // (A day at camp, the compass): [px covered at the top, px covered at the bottom, clear height].
  function bars() {
    const [, h] = size(), hb = host.getBoundingClientRect(); let t = 0, b = 0;
    const top = $('top'); if (top) { const r = top.getBoundingClientRect(); if (r.height) t = Math.max(0, r.bottom - hb.top + 6); }
    for (const id of ['play', 'compass']) { const e = $(id); if (!e) continue; const r = e.getBoundingClientRect(); if (r.height) b = Math.max(b, hb.bottom - r.top + 6); }
    t = Math.min(t, h * 0.3); b = Math.min(b, h * 0.3);
    return [t, b, h - t - b];
  }
  const fit = () => { const [w] = size(), [, , ch] = bars(); return Math.max(E / w, E / ch); };   // the whole drawing in the clear strip
  // Opening (and compass) view: on a screen wider than tall, the whole drawing, logo and outer labels included, fitted into
  // the clear strip; on an upright phone, 1720 m across so the property fills the width (the sides of the drawing are cut).
  const homeMpp = () => { const [w] = size(), [, , ch] = bars(); return w >= ch ? fit() : Math.min(fit(), Math.max(1720 / w, 1720 / ch)); };
  const MPP_MIN = 0.11;
  // The view stops at the drawing's edges. One exception: on a phone a place's card is a sheet over the lower half of the
  // screen, and a place in the south of camp (the Pool, the Craft Lodge) could never rise clear of it. So while a sheet is
  // up, the south edge may come up as far as the sheet's top (`slack`, in metres); it eases back when the card closes.
  let slack = 0;
  function clamp() {
    const [w, h] = size(), top = fit() * 1.02;
    st.mpp = Math.min(Math.max(st.mpp, MPP_MIN), top);
    const want = (ui.sheetCover ? ui.sheetCover() : 0) * st.mpp; if (want > slack) slack = want;
    const rx = Math.max(0, HALF - w * st.mpp / 2), rz = Math.max(0, HALF - h * st.mpp / 2);
    st.x = Math.min(Math.max(st.x, -rx), rx);
    if (rz > 0) st.z = Math.min(Math.max(st.z, -rz), rz + slack);
    else { const [t, , ch] = bars(), zc = (h / 2 - t - ch / 2) * st.mpp; st.z = Math.min(Math.max(st.z, zc), zc + slack); }   // whole height in view: centred in the clear strip
  }
  function settle() {
    const want = (ui.sheetCover ? ui.sheetCover() : 0) * st.mpp; if (slack <= want) return;
    slack = Math.max(want, slack - Math.max(8 * st.mpp, (slack - want) * 0.22)); render(); if (slack > want) requestAnimationFrame(settle);
  }
  ui.on('select', () => requestAnimationFrame(settle)); ui.on('route', () => requestAnimationFrame(settle));
  st.mpp = homeMpp(); clamp();       // opens on the whole camp

  // ---------- drawing ----------
  let queued = false, shown = false;
  const loaded = new Set();
  function render() {
    queued = false; clamp();
    const [w, h] = size(), s = E / (BASE * st.mpp), tx = w / 2 - (st.x + HALF) / st.mpp, tz = h / 2 - (st.z + HALF) / st.mpp;
    world.style.transform = `translate(${tx.toFixed(2)}px, ${tz.toFixed(2)}px) scale(${s.toFixed(5)})`;
    // sharper tiles for what is in view, once zoomed past the first picture's detail
    if (st.mpp < 1.05) {
      const c0 = Math.floor((st.x - w * st.mpp / 2 + HALF) / (E / NT)), c1 = Math.floor((st.x + w * st.mpp / 2 + HALF) / (E / NT));
      const r0 = Math.floor((st.z - h * st.mpp / 2 + HALF) / (E / NT)), r1 = Math.floor((st.z + h * st.mpp / 2 + HALF) / (E / NT));
      for (let r = Math.max(0, r0); r <= Math.min(NT - 1, r1); r++) for (let c = Math.max(0, c0); c <= Math.min(NT - 1, c1); c++) {
        const k = c + '_' + r; if (loaded.has(k)) continue; loaded.add(k);
        const im = new Image(); im.draggable = false; im.alt = ''; im.style.left = c * BASE / NT + 'px'; im.style.top = r * BASE / NT + 'px'; im.style.width = im.style.height = BASE / NT + 'px';      // exact size: a tile drawn even half a pixel larger is stretched out of line with the next (Kevin: "odd stitching"); the picture under them fills any hairline
        im.onload = () => im.classList.add('in'); im.onerror = () => { im.remove(); loaded.delete(k); };
        im.src = `img/flat/t_${k}.webp${V}`; tiles.append(im);
      }
    }
    if (view.hereAt) dot.setAttribute('r', (9 * st.mpp).toFixed(2));           // the tour's dot keeps its size on screen
    if (ui.mode !== '2d') return;
    // the pins: a ring over each campsite's number, a dot on each other place; the names are in the drawing itself
    pinLayer.style.setProperty('--r', Math.max(12, 16.6 / st.mpp).toFixed(1) + 'px');
    for (const p of ui.places) {
      const sx = (p.x - st.x) / st.mpp + w / 2, sy = (p.z - st.z) / st.mpp + h / 2;
      const on = !p.only3d && !p.no2d && !ui.tourOn && (!p.parent || ui.near(p, st.mpp)) && sx > -30 && sx < w + 30 && sy > -30 && sy < h + 30 && (p.cat === 'campsite' || ui.showsAt(p, st.mpp) || (p.tag && p.pri >= 5 && st.mpp < 3));   // a named program area or building keeps its dot out to the whole-camp view
      p.el.classList.toggle('hidden', !on);
      if (on) {
        p.sx = sx; p.sy = sy; let dx = sx, dy = sy;
        if (p.tag) {                                            // a dot that would sit on its own drawn name moves just off the name's left end
          const [x0, z0, x1, z1] = p.tag, l = (x0 - st.x) / st.mpp + w / 2, r = (x1 - st.x) / st.mpp + w / 2, t = (z0 - st.z) / st.mpp + h / 2, b = (z1 - st.z) / st.mpp + h / 2;
          if (sx > l - 7 && sx < r + 7 && sy > t - 7 && sy < b + 7) { dx = l - 9; dy = (t + b) / 2; }
        }
        p.el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) translate(0, -50%)`;
      }
      if (p.tagEl) {                                            // its name as drawn: tappable
        const [x0, z0, x1, z1] = p.tag, l = (x0 - st.x) / st.mpp + w / 2 - 6, t = (z0 - st.z) / st.mpp + h / 2 - 6, tw = (x1 - x0) / st.mpp + 12, th = (z1 - z0) / st.mpp + 12;
        const tOn = !ui.tourOn && l < w && l + tw > 0 && t < h && t + th > 0 && tw > 14;
        p.tagEl.classList.toggle('hidden', !tOn);
        if (tOn) { p.tagEl.style.transform = `translate(${l.toFixed(1)}px, ${t.toFixed(1)}px)`; p.tagEl.style.width = tw.toFixed(1) + 'px'; p.tagEl.style.height = th.toFixed(1) + 'px'; }
      }
    }
    const free = ui.places.filter((p) => !p.tagEl && p.cat !== 'campsite' && !p.el.classList.contains('hidden'));       // the few places the drawing does not name get a label here
    if (free.length) ui.layoutLabels(free);
    for (const p of free) if (!ui.near(p, st.mpp, 0.9)) p.el.classList.add('nolabel');     // their names only close in, or with the place they belong to open (Kevin: labels "showing at a far away zoom")
  }
  const draw = () => { if (!queued) { queued = true; requestAnimationFrame(render); } };

  // ---------- moving about ----------
  let anim = null, zoomTo = 0;
  function animateTo(to, ms = 700) {
    const from = { ...st }, t0 = performance.now(); anim = t0;
    const step = (now) => {
      if (anim !== t0) return;
      const t = Math.min((now - t0) / ms, 1), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      st.x = from.x + (to.x - from.x) * e; st.z = from.z + (to.z - from.z) * e; st.mpp = Math.exp(Math.log(from.mpp) + (Math.log(to.mpp ?? from.mpp) - Math.log(from.mpp)) * e);
      render(); if (t < 1) requestAnimationFrame(step); else anim = null;
    };
    if (ms <= 1) { Object.assign(st, { x: to.x, z: to.z, mpp: to.mpp ?? st.mpp }); anim = null; render(); } else requestAnimationFrame(step);
  }
  const at = (cx, cy) => { const r = host.getBoundingClientRect(), [w, h] = size(); return [st.x + (cx - r.left - w / 2) * st.mpp, st.z + (cy - r.top - h / 2) * st.mpp]; };
  function zoomAbout(cx, cy, k) {
    const [mx, mz] = at(cx, cy), before = st.mpp; st.mpp = before * k; clamp(); const f = st.mpp / before;
    st.x = mx + (st.x - mx) * f; st.z = mz + (st.z - mz) * f; draw();
  }
  const ptr = new Map(); let moved = 0, pinch = 0, lastTap = 0;
  host.addEventListener('pointerdown', (e) => { anim = null; host.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; ui.touched();
    if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  host.addEventListener('pointermove', (e) => {
    const p = ptr.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (ptr.size === 1) { st.x -= dx * st.mpp; st.z -= dy * st.mpp; draw(); }
    else if (ptr.size === 2) {
      const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch > 0 && d > 0) zoomAbout((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, pinch / d);
      st.x -= dx * st.mpp / 2; st.z -= dy * st.mpp / 2; pinch = d; draw();
    }
  });
  const up = (e) => {
    if (!ptr.has(e.pointerId)) return; ptr.delete(e.pointerId); pinch = 0;
    if (moved < 6 && ptr.size === 0 && !ui.tourOn) {
      const now = performance.now();
      if (now - lastTap < 320) { zoomAbout(e.clientX, e.clientY, 0.5); lastTap = 0; return; }      // double tap: closer
      lastTap = now; tap(e.clientX, e.clientY);
    }
  };
  host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
  host.addEventListener('wheel', (e) => { e.preventDefault(); anim = null; ui.touched(); zoomAbout(e.clientX, e.clientY, Math.exp(Math.min(Math.max(e.deltaY, -240), 240) * 0.0016)); }, { passive: false });
  // a tap on a trail or a road: its name and length
  async function tap(cx, cy) {
    const [x, z] = at(cx, cy), reach = Math.max(6, 16 * st.mpp), routes = await ui.needRoutes();
    let best = null, bd = reach;
    for (const r of routes) for (let i = 1; i < r.line.length; i++) {
      const [x0, z0] = r.line[i - 1], [x1, z1] = r.line[i], ex = x1 - x0, ez = z1 - z0, t = Math.max(0, Math.min(1, ((x - x0) * ex + (z - z0) * ez) / (ex * ex + ez * ez || 1)));
      const d = Math.hypot(x - x0 - ex * t, z - z0 - ez * t) - (r.kind === 'trail' ? 2 : 0);      // a trail wins over the road beside it
      if (d < bd) { bd = d; best = r; }
    }
    if (best && best !== ui.selRoute) ui.selectRoute(best, false);
  }
  addEventListener('resize', draw);

  // ---------- what is drawn over the map: the campsite whose card is open, the trail picked, the tour's "you are here" ----------
  const shape = (tag, cls) => { const e = document.createElementNS(SVG, tag); e.setAttribute('class', cls); e.style.display = 'none'; svg.append(e); return e; };
  const siteLine = shape('polygon', 'site'), routeLine = shape('polyline', 'route'), dot = shape('circle', 'here');
  // a road or trail's highlight: its own ink cut from the drawing (img/flat/routes, made by _work/build_route_marks.py), so it
  // has the drawn shape and width; the plain line is only for a route with no cut-out
  // Each highlight is a picture element of its own: one element given a new address kept showing the LAST route's picture,
  // stretched over the new route's box, until the new one arrived (Kevin, Dec 17: "the previous selection flashing large
  // across the screen").
  let mark = null;
  let marksP = null; const marks = () => (marksP ||= fetch('data/route_marks.json' + V).then((r) => r.json()).catch(() => ({})));
  const view = {
    kind: '2d', state: st, render: draw,
    show(on, { lift = false } = {}) { shown = on; host.classList.toggle('lift', !!lift); host.classList.toggle('on', on); if (on) { render(); requestAnimationFrame(render); } },
    getFlat: () => ({ x: st.x, z: st.z, mpp: st.mpp }),
    setFlat(v) { st.x = v.x; st.z = v.z; st.mpp = v.mpp; draw(); },
    // (on a phone the place goes in the strip of map left clear above its card: ui.cardShift)
    focus(p, ms) { const mpp = Math.min(st.mpp, 0.9); animateTo({ x: p.x, z: p.z + ui.cardShift() * mpp, mpp }, ms); },
    fitRoute(r, ms) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of r.line) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      const [w, h] = size(); animateTo({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, mpp: Math.max((x1 - x0 + 120) / w, (z1 - z0 + 120) / (h * 0.6), 0.4) }, ms);
    },
    home() { animateTo({ x: 0, z: 40, mpp: homeMpp() }); },
    // the + and - buttons: closer or farther about the middle of the clear part of the screen; false when there is no farther to go
    zoomBy(k) { const [w, h] = size(), [t, , ch] = bars(), mpp = Math.min(Math.max((anim ? zoomTo : st.mpp) * k, MPP_MIN), fit() * 1.02), f = mpp / st.mpp, cz = (t + ch / 2 - h / 2) * st.mpp;
      zoomTo = mpp; animateTo({ x: st.x, z: st.z + cz * (1 - f), mpp }, 220); },
    zoomEnds: () => [st.mpp <= MPP_MIN * 1.01, st.mpp >= fit() * 0.99],
    flyTo(x, z, mpp, ms) { animateTo({ x, z, mpp }, ms); },
    outline(id) { const P = ui.areaOf(id); siteLine.style.display = P ? '' : 'none'; if (P) siteLine.setAttribute('points', P.map((q) => q.join(',')).join(' ')); },
    async showRoute(r) {
      routeLine.style.display = 'none'; if (mark) { mark.remove(); mark = null; } if (!r) return;
      const b = (await marks())[r.id]; if (ui.selRoute !== r) return;
      if (!b) { routeLine.style.display = ''; routeLine.setAttribute('points', r.line.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ')); return; }
      const k = BASE / E, im = new Image(); im.className = 'mark'; im.alt = ''; im.draggable = false;
      Object.assign(im.style, { left: (b[0] + HALF) * k + 'px', top: (b[1] + HALF) * k + 'px', width: (b[2] - b[0]) * k + 'px', height: (b[3] - b[1]) * k + 'px' });
      im.src = `img/flat/routes/${r.id}.webp${V}`; world.insertBefore(im, svg); mark = im;
    },
    here(xz) { view.hereAt = xz; dot.style.display = xz ? '' : 'none'; if (xz) { dot.setAttribute('cx', xz[0]); dot.setAttribute('cy', xz[1]); dot.setAttribute('r', 9 * st.mpp); } },
  };
  ui.on('select', (p) => { view.outline(p ? p.id : null); draw(); });     // (draw: the small places that belong to it show)
  ui.on('route', (r) => view.showRoute(r));
  ui.on('mode', draw);
  base.addEventListener('load', draw);
  return view;
}
