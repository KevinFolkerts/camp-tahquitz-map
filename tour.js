// Play: a day at camp. A living slide show of one summer day, from wake-up at Campsite 7 to lights out (Kevin, 2026-12-14):
// fixed camera positions and moves; Next moves forward through time and across camp to the next big moment; once there the
// scene plays at normal speed until Next, Back or Exit. Between stops the clock winds forward in view.
// Choose your own day (Kevin, 2026-12-16): after breakfast the visitor makes three picks of a merit badge class, each taking
// them to that badge's area, and after lunch three picks of an afternoon activity; three different areas each half-day, and
// nothing picked for them. A pick's three choices take the place of Next, under a plain "Choose" line.
// The day is a fair Friday in the summer session: July 2, 2027 (no moon in the evening sky, so the last stop has the Milky
// Way). The weather is always fair. At the end the tour hands back to the live map.
// Kevin's changes of 2026-12-14 (second round):
//   - once the camera has arrived the visitor can look about: a drag turns it up to 75 degrees left or right and 25 up or down
//   - the way into lower camp is a flight over the Highway 38 footbridge, with the bridge in view on the way (not a walk across it)
//   - at the horses the camera rides: it is the eyes of the last rider on the trail ride
//   - on a phone the caption is a slim sheet, and the scene is framed in the part of the screen left clear above it
// On the flat map (or a device with no 3D) the stops are words and a dot on the map, with no pictures (Kevin, 2026-12-16: the
// stills from the 3D scene "shouldnt be there").
import { fromCamp } from './env.js?v=202612171100';
import { hhmm } from './ui.js?v=202612171100';

const V = '?v=202612171100';
const $ = (id) => document.getElementById(id);
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
export const TOUR_DAY = [2027, 7, 2];
const RENT = 'https://camptahquitz.com/rentals/', REGISTER = 'https://scoutingevent.com/032-Tahquitz2027';

// The stops. time: camp time the scene opens at. place: where the dot goes on the flat map. lower: across Highway 38.
// ride: the camera sits in that trail rider's saddle (program.js). The words are a first draft for Kevin to edit.
export const STOPS = {
  wake: { title: 'Good morning, Campsite 7', time: '06:15:00', place: 'site-7', text: 'First light at Jepson, Campsite 7. Tents unzip, Scouts crawl out, and the day starts with a stretch.' },
  flags: { title: 'Flags at the Trading Post', time: '06:59:45', place: 'trading-post', text: 'Seven o’clock. Every troop lines up by campsite below the flagpole, salutes, and watches the colors go up.' },
  breakfast: { title: 'Breakfast under the pines', time: '07:20:00', place: 'commissary', text: 'The line runs along the road to the Commissary porch. Trays come out to the picnic tables under the canopies.' },
  // the morning: three merit badge classes (classes run 8:00 to 12:30)
  tower: { title: 'Climbing at the Tower', time: '08:30:00', place: 'tower', area: 'tower', text: 'Climbing merit badge on the 45-foot tower, which tops out above the forest canopy. Climb, belay, and ride the rope back down.' },
  trades: { title: 'Woodwork at Trades', time: '08:30:00', place: 'trades', area: 'trades', text: 'Woodwork merit badge. The saws, the planes, and the hammer and anvil next door, where Scouts also learn metalwork and home repairs.' },
  stem: { title: 'Robotics at the STEM Lab', time: '08:30:00', place: 'kiwanis-lodge', area: 'stem', lower: true, text: 'Robotics merit badge in K-Lodge, home of the STEM Lab: build it, program it, and set it loose. Programming and Game Design meet here too.' },
  'outdoor-skills': { title: 'Pioneering at Outdoor Skills', time: '10:00:00', place: 'outdoor-skills', area: 'outdoor-skills', text: 'Pioneering merit badge: lashings, knots, and spars, at the historic log cabin by the Upper Meadow. First Aid and Orienteering are taught here too.' },
  'craft-lodge': { title: 'Leatherwork at the Craft Lodge', time: '10:00:00', place: 'craft-lodge', area: 'craft-lodge', text: 'Leatherwork merit badge: cut, stamp, and lace your own project in one of the camp’s 1880s pioneer cabins.' },
  'nature-lodge': { title: 'Nature at the Nature Lodge', time: '10:00:00', place: 'nature-lodge', area: 'nature-lodge', text: 'Nature merit badge at the old "Mansion" on the hill: snakes, lizards, birds, rocks, and the ponderosa forest all around it.' },
  rifle: { title: 'Rifle Shooting', time: '11:30:00', place: 'rifle', area: 'rifle', lower: true, text: 'Rifle Shooting merit badge: .22 rifles with Olympic sights, prone on the mats, fifty feet to the targets.' },
  archery: { title: 'Archery', time: '11:30:00', place: 'archery', area: 'archery', lower: true, text: 'Archery merit badge: recurve bows on the 30, 40, and 50 foot lines. Nock, draw, anchor, release.' },
  shotgun: { title: 'Shotgun Shooting', time: '11:30:00', place: 'shotgun', area: 'shotgun', lower: true, text: 'Shotgun Shooting merit badge: trap with 20 gauge shotguns. Call for the clay, swing, and break it.' },
  // the afternoon: three activities (afternoon program 1:30 to 5:00)
  pool: { title: 'Open swim at the Alpine Pool', time: '13:45:00', place: 'pool', text: 'Open swim at the edge of the Upper Meadow. Every troop gets a swim session every day.' },
  lake: { title: 'Boating on the lake', time: '13:45:00', place: 'lake', lower: true, text: 'Over the footbridge and down to the water: canoes, rowboats, kayaks, and paddle boards.' },
  horses: { title: 'A trail ride from the Wrangler', time: '13:45:00', place: 'wrangler', area: 'wrangler', lower: true, ride: 3, text: 'You are in the saddle for this one: last in line on a trail ride at the edge of the Cienega Grande.' },
  'shotgun-pm': { title: 'Troop shoot at Shotgun', time: '15:00:00', place: 'shotgun', area: 'shotgun', cam: 'shotgun', lower: true, text: 'The afternoon troop shoot: the whole troop takes turns at the trap house. Pull!' },
  'rifle-pm': { title: 'Troop shoot at Rifle', time: '15:00:00', place: 'rifle', area: 'rifle', cam: 'rifle', lower: true, text: 'The afternoon troop shoot at the Rifle Range: leaders and Scouts side by side on the line.' },
  'archery-pm': { title: 'Troop shoot at Archery', time: '15:00:00', place: 'archery', area: 'archery', cam: 'archery', lower: true, text: 'The afternoon troop shoot at Archery: who in the troop can put three in the gold?' },
  'tower-pm': { title: 'Climb the Tower', time: '16:15:00', place: 'tower', area: 'tower', cam: 'tower', text: 'Open climbing in the afternoon. Forty-five feet up, and the whole camp below you.' },
  'high-cope': { title: 'High C.O.P.E.', time: '16:15:00', place: 'high-cope', area: 'high-cope', text: 'Twenty-five feet up: walk the cable, swing on the ropes, and finish on the zipline.' },
  'low-cope': { title: 'Low C.O.P.E.', time: '16:15:00', place: 'low-cope', area: 'low-cope', text: 'Teamwork on the low elements: the problems only the whole patrol can solve together.' },
  sunset: { title: 'Sunset at Campsite 7', time: '19:25:00', place: 'site-7', text: 'Back at Jepson, the stand-out site with the best sunset in camp. The fire ring is lit and the chairs come out.' },
  campfire: { title: 'Campfire at the Bowl', time: '20:40:00', place: 'bowl', text: 'Friday’s closing campfire. 350 seats, two fires, songs, and skits from the staff.' },
  lightsout: { title: 'Lights out', time: '22:00:00', place: 'site-7', text: 'Ten o’clock. One by one the tents go dark, and the Milky Way has the sky to itself.' },
  end: { title: 'That was July. This is camp right now.', text: 'Summer camp runs June 20 to July 24, 2027. The cabins, the lodge, and the campsites rent year-round.' },
};
// the picks: each one's three choices are three different areas, and so are the three picks of each half-day
const PICKS = [
  { ask: 'Choose your first merit badge', opts: ['tower', 'trades', 'stem'] },
  { ask: 'Choose your second merit badge', opts: ['outdoor-skills', 'craft-lodge', 'nature-lodge'] },
  { ask: 'Choose your third merit badge', opts: ['rifle', 'archery', 'shotgun'] },
  { ask: 'After lunch: choose an activity', opts: ['pool', 'lake', 'horses'] },
  { ask: 'Choose an afternoon troop shoot', opts: ['shotgun-pm', 'rifle-pm', 'archery-pm'] },
  { ask: 'Choose your last activity of the afternoon', opts: ['tower-pm', 'high-cope', 'low-cope'] },
];
// a choice's button: what it is, and where
const LABEL = { tower: ['Climbing', 'at the Tower'], trades: ['Woodwork', 'at Trades'], stem: ['Robotics', 'in the STEM Lab'],
  'outdoor-skills': ['Pioneering', 'at Outdoor Skills'], 'craft-lodge': ['Leatherwork', 'at the Craft Lodge'], 'nature-lodge': ['Nature', 'at the Nature Lodge'],
  rifle: ['Rifle Shooting', 'at the Rifle Range'], archery: ['Archery', 'at the Archery Range'], shotgun: ['Shotgun Shooting', 'at the Shotgun Range'],
  pool: ['Open swim', 'at the Alpine Pool'], lake: ['Boating', 'on the lake'], horses: ['Trail ride', 'from the Wrangler'],
  'shotgun-pm': ['Shotgun', 'trap shooting'], 'rifle-pm': ['Rifle', '.22 rifles'], 'archery-pm': ['Archery', 'recurve bows'],
  'tower-pm': ['The Tower', '45-foot climb'], 'high-cope': ['High C.O.P.E.', 'cables and zipline'], 'low-cope': ['Low C.O.P.E.', 'teamwork games'] };
const FIRST_PICK = 3;                                            // the stop the first pick leads to: after wake, flags, breakfast
const stopMs = (id) => { const [h, m, s] = STOPS[id].time.split(':').map(Number); return fromCamp(TOUR_DAY[0], TOUR_DAY[1], TOUR_DAY[2], h, m) + (s || 0) * 1000; };
// how far the visitor may turn the camera from where a stop sets it (Kevin: 75 degrees left and right, 25 up and down)
const LOOK = { yaw: 75 * Math.PI / 180, pitch: 25 * Math.PI / 180, speed: 1.4 };

export function makeTour(ui) {
  const tour = { on: false, at: 0, picks: PICKS.map(() => null), mode: '2d', turn: { yaw: 0, pitch: 0 } };
  // the day's order with the picks made so far; a pick not yet made is a fork: [a, b]
  const seq = () => ['wake', 'flags', 'breakfast', ...PICKS.map((p, k) => tour.picks[k] || p.opts), 'sunset', 'campfire', 'lightsout', 'end'];
  const placeOf = (id) => ui.places.find((p) => p.id === STOPS[id].place);

  // ================= the 3D tour: the camera and the clock =================
  let api = null, cam = null, trans = null, prog = null, life = null, day = null, restT = 0, shownFov = 55;
  const THREE = () => api.THREE, turn = tour.turn;
  const clampN = (v, a) => Math.max(-a, Math.min(a, v));
  // a camera: standing at `from`, looking at `to` (map metres, y above the ground there unless the fourth item says it is absolute)
  const look = (from, to, fov = 55, sway = 0.03) => {
    const f = new (THREE().Vector3)(from[0], from[3] ? from[1] : api.heightAt(from[0], from[2]) + from[1], from[2]), t = new (THREE().Vector3)(to[0], to[3] ? to[1] : api.heightAt(to[0], to[2]) + to[1], to[2]);
    const d = t.clone().sub(f).normalize(); return { x: f.x, y: f.y, z: f.z, yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(d.y), fov, sway };
  };
  // where the camera stands at each stop. Fixed places, picked for a clear view; a slow sway keeps the picture alive.
  function fixedPose(id) {
    const P = (pid) => ui.places.find((p) => p.id === pid), cd = day, S7 = cd && cd.sites.find((s) => s.id === 'site-7');
    const T = (cd && cd.cams) || {};                              // picked for a clear view by _work/build_scenes.py
    const tk = STOPS[id].cam || id;                               // (an afternoon stop at a morning stop's area uses its camera)
    if (T[tk]) return look(T[tk][0], T[tk][1], T[tk][2], id === 'sunset' || id === 'lightsout' ? 0.015 : 0.03);
    if (id === 'wake' && S7) { const r = S7.ring; return look([r[0] + 9, 2.1, r[1] + 11], [r[0] - 2, 1.0, r[1] - 3], 58); }
    if (id === 'sunset' && S7) { const r = S7.ring, a = 298 * Math.PI / 180, wx = Math.sin(a), wz = -Math.cos(a); return look([r[0] - wx * 7.5 - wz * 1.5, 1.55, r[1] - wz * 7.5 + wx * 1.5], [r[0] + wx * 30, 4.5, r[1] + wz * 30], 52, 0.015); }
    if (id === 'lightsout' && S7) { const r = S7.ring; return look([r[0] + 12, 1.7, r[1] + 9], [r[0] - 6, 5.5, r[1] - 8], 66, 0.02); }
    if (id === 'flags' && cd) { const { pole, fdir, right } = cd.flag; return look([pole[0] - fdir[0] * 27 + right[0] * 9, 4.6, pole[1] - fdir[1] * 27 + right[1] * 9], [pole[0], 4.2, pole[1]], 50, 0.02); }
    if (id === 'breakfast' && cd) { const c = cd.dining.canopies[1], n = [Math.sin(c.yaw), Math.cos(c.yaw)]; return look([c.x + n[0] * 13 + n[1] * 7, 2.6, c.z + n[1] * 13 - n[0] * 7], [c.x - n[0] * 1, 1.3, c.z - n[1] * 1], 56); }
    if (id === 'pool' && life) return { ...life.views.pool(), sway: 0.03 };
    if (id === 'campfire' && life) return { ...life.views.campfire(), sway: 0.02 };
    if (id === 'lake') return look([345, 10, 196], [388, 0.5, 148], 50, 0.03);
    if (STOPS[id].area && prog && prog.views[STOPS[id].area]) return { ...prog.views[STOPS[id].area](), sway: 0.03 };
    const p = P(STOPS[id].place) || { x: 0, z: 0 }; return look([p.x + 30, 18, p.z + 40], [p.x, 1, p.z], 50);
  }
  // A stop the camera rides at: its fixed view until the riders are there, then the rider's own eyes (`follow` gives where
  // they are now; the saddle's rocking is eased so the picture does not jitter).
  function poseOf(id) {
    const base = fixedPose(id), k = STOPS[id].ride; if (k === undefined || !prog || !prog.saddle) return base;
    let sm = null, last = 0;
    return { ...base, sway: 0, fov: 64, riding: k, follow: () => {
      const s = prog.saddle(k); if (!s) { sm = null; return null; }
      const now = performance.now(), a = sm ? 1 - Math.exp(-Math.min(now - last, 200) / 140) : 1; last = now;
      if (!sm) sm = { x: s.x, y: s.y, z: s.z }; else { sm.x += (s.x - sm.x) * a; sm.y += (s.y - sm.y) * a; sm.z += (s.z - sm.z) * a; }
      return { x: sm.x, y: sm.y, z: sm.z, yaw: s.yaw, pitch: -0.14 };
    } };
  }
  const nowOf = (p) => { if (!p || !p.follow) return p; const f = p.follow(); return f ? { ...p, ...f } : p; };
  const quat = (p) => new (THREE().Quaternion)().setFromEuler(new (THREE().Euler)(p.pitch, p.yaw, 0, 'YXZ'));
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  // ----- the picture's frame. On a phone the caption is a sheet over the bottom of the screen. The picture is slid (an
  // off-centre view, nothing is squashed) so that what the camera looks at sits in the part left clear above the sheet:
  // in the middle of it on a wide screen; on a tall one a little below the middle, where the sheet then covers bare
  // foreground and the trees and sky fill the top. An upright screen also sees a little wider, since a view made for a
  // wide screen is very narrow on a tall one. -----
  let fix = { cover: -1, w: 0, h: 0 };
  function frameFix() {
    const c = api.camera, el = api.canvas, w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight, r = $('tour-box').getBoundingClientRect();
    const cover = document.body.classList.contains('still') || !tour.on || r.width < w * 0.7 ? 0 : Math.round(Math.max(0, Math.min(h * 0.6, h - r.top)));
    if (cover === fix.cover && w === fix.w && h === fix.h) return;
    const tall = Math.min(1, Math.max(0, (1.2 - w / Math.max(1, h - cover)) / 0.7)), up = Math.round(h / 2 - (0.5 + 0.12 * tall) * (h - cover));       // px the picture is slid up (down, if negative)
    fix = { cover, w, h }; if (cover > 1 && Math.abs(up) > 1) c.setViewOffset(w, h, 0, up, w, h); else if (c.view && c.view.enabled) c.clearViewOffset();
  }
  const fovFor = (f) => { const a = fix.w / Math.max(1, fix.h - fix.cover); return !fix.w || a >= 1.2 ? f : Math.min(78, f + (1.2 - Math.max(a, 0.45)) * 23); };
  function setCam(p, q) {
    const c = api.camera, f = fovFor(p.fov); shownFov = p.fov;
    c.position.set(p.x, p.y, p.z); c.quaternion.copy(q || quat(p));
    if (Math.abs(c.fov - f) > 0.01 || c.near !== 0.3) { c.fov = f; c.near = 0.3; c.far = 12000; c.updateProjectionMatrix(); }
  }
  function freeCam() { if (api && api.camera.view && api.camera.view.enabled) api.camera.clearViewOffset(); fix = { cover: -1, w: 0, h: 0 }; }

  // ----- looking about: a drag on the picture turns the camera, within LOOK of where the stop set it -----
  let drag = null, bound = false, looked = false;                // looked: the visitor has turned the camera once, so the hint has done its work
  const hint = (on) => { const e = $('tour-hint'); if (!e) return; if (on) { let seen = looked; try { seen = seen || !!localStorage.getItem('tahquitz-look'); } catch { /* private */ } if (seen || document.body.classList.contains('still')) return; e.hidden = false; clearTimeout(hint.t); hint.t = setTimeout(() => { e.hidden = true; }, 8000); } else if (!e.hidden) { e.hidden = true; clearTimeout(hint.t); } };
  function bindLook() {
    if (bound) return; bound = true; const el = api.canvas;
    el.addEventListener('pointerdown', (e) => { if (!tour.on || tour.mode !== '3d' || trans || !cam || drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { el.setPointerCapture(e.pointerId); } catch { /* gone */ } });
    el.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (trans || !tour.on) { drag = null; return; }
      const k = LOOK.speed * (api.camera.fov * Math.PI / 180) / (el.clientHeight || innerHeight);      // the picture follows the finger, a little faster
      turn.yaw = clampN(turn.yaw + (e.clientX - drag.x) * k, LOOK.yaw); turn.pitch = clampN(turn.pitch + (e.clientY - drag.y) * k, LOOK.pitch);
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 2) { hint(false); looked = true; try { localStorage.setItem('tahquitz-look', '1'); } catch { /* private */ } }
      drag.x = e.clientX; drag.y = e.clientY;
    });
    const end = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }

  // a glide from one camera to another: up and over, never under the ground
  function glide(a, b, k) {
    const e = ease(k), d = Math.hypot(b.x - a.x, b.z - a.z), arc = Math.sin(Math.PI * k) * Math.min(90, d * 0.22);
    const x = a.x + (b.x - a.x) * e, z = a.z + (b.z - a.z) * e; let y = a.y + (b.y - a.y) * e + arc;
    if (Math.abs(x) < api.HALF && Math.abs(z) < api.HALF) y = Math.max(y, api.heightAt(x, z) + 1.6 + 16 * Math.sin(Math.PI * k) * Math.min(1, d / 120));
    setCam({ x, y, z, fov: a.fov + (b.fov - a.fov) * e }, quat(a).slerp(quat(b), e));
  }
  // ----- into lower camp: a flight over the footbridge on Highway 38 (Kevin: "just have the camera fly to lower camp over
  // the bridge and get a view of it as they go"). One smooth path: up from the stop, in over upper camp with the bridge
  // ahead and below (A), across it (B), and on down to the next stop. It slows over the bridge and keeps the bridge in the
  // middle of the picture until it is past. -----
  function bridgeFlight(from, to) {
    const fb = api.footBridges && api.footBridges[0]; if (!fb) return null;
    const T3 = THREE(), c = Math.cos(fb.dir), s = Math.sin(fb.dir), L = fb.span / 2;      // dir runs from the upper-camp end toward lower camp (data/footbridge.json: a to b)
    const P = (along, side, up) => [fb.x + c * along - s * side, fb.y + up, fb.z + s * along + c * side, true];
    const mid = new T3.Vector3(fb.x, fb.y + 0.6, fb.z);
    const A = look(P(-(L + 34), 9, 27), P(0, 0, 0.6), 54, 0), B = look(P(L + 6, 3, 17), P(L + 90, 0, 4), 60, 0);
    const v = (p) => new T3.Vector3(p.x, p.y, p.z);
    const lift = (a, b) => { const m = v(a).lerp(v(b), 0.5), d = Math.hypot(b.x - a.x, b.z - a.z); m.y = Math.max(a.y, b.y) + Math.min(60, d * 0.14); return m; };
    const curve = new T3.CatmullRomCurve3([v(from), lift(from, A), v(A), v(B), lift(B, to), v(to)], false, 'centripetal');
    const N = 400, cum = [0]; let prev = curve.getPoint(0); for (let i = 1; i <= N; i++) { const q = curve.getPoint(i / N); cum.push(cum[i - 1] + q.distanceTo(prev)); prev = q; }
    const sAt = (t) => cum[Math.round(t * N)] / cum[N];
    // time to distance along the path: a smooth curve that never runs backward, through A at 38% of the time and B at 70%
    const K = [0, 0.38, 0.70, 1], Sv = [0, sAt(2 / 5), sAt(3 / 5), 1], h = [K[1] - K[0], K[2] - K[1], K[3] - K[2]], dl = [0, 1, 2].map((i) => (Sv[i + 1] - Sv[i]) / h[i]);
    const slope = (i) => { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; return (w1 + w2) / (w1 / dl[i - 1] + w2 / dl[i]); }, m = [0, slope(1), slope(2), 0];
    const sOf = (k) => { const i = k < K[1] ? 0 : k < K[2] ? 1 : 2, t = (k - K[i]) / h[i], t2 = t * t, t3 = t2 * t;
      return Math.min(1, Math.max(0, (2 * t3 - 3 * t2 + 1) * Sv[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * Sv[i + 1] + (t3 - t2) * h[i] * m[i + 1])); };
    return { curve, A, B, K, sOf, mid, from };
  }
  function flyBridge(tr, to, k) {
    const { curve, A, B, K, sOf, mid, from } = tr.bridge, p = curve.getPointAt(sOf(k));
    if (Math.abs(p.x) < api.HALF && Math.abs(p.z) < api.HALF) p.y = Math.max(p.y, api.heightAt(p.x, p.z) + 3);
    const d = mid.clone().sub(p).normalize(), atBridge = quat({ yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(d.y) });      // looking at the bridge from wherever the camera is
    let q, fov;
    if (k < K[1]) { const u = ease(Math.min(1, k / (K[1] * 0.7))); q = quat(from).slerp(atBridge, u); fov = from.fov + (A.fov - from.fov) * u; }
    else if (k < K[2]) { const u = ease((k - K[1]) / (K[2] - K[1])); q = atBridge.slerp(quat(B), u); fov = A.fov + (B.fov - A.fov) * u; }
    else { const u = ease((k - K[2]) / (1 - K[2])); q = quat(B).slerp(quat(to), u); fov = B.fov + (to.fov - B.fov) * u; }
    setCam({ x: p.x, y: p.y, z: p.z, fov }, q);
  }
  function applyTime(ms) { api.env.setTime(ms); api.env.update(true); api.weather.retarget(); api.applySky(); }
  function force(id) {                                           // keep the stop's own class going in full while the tour is there
    if (prog) { prog.force = id && STOPS[id].area ? STOPS[id].area : null; if (!id || STOPS[id].ride === undefined) prog.pov = null; }
    if (life) life.force.pool = id === 'pool';
  }
  // in the saddle: once the camera is at the rider's eyes that rider is not drawn (it would be looking out of their head)
  function seat(p) { if (!prog || !prog.rider) return; const s = p && p.riding !== undefined && prog.saddle(p.riding); prog.pov = s && Math.hypot(api.camera.position.x - s.x, api.camera.position.z - s.z) < 2.2 ? prog.rider(p.riding) : null; }
  const current = () => { const eu = new (THREE().Euler)().setFromQuaternion(api.camera.quaternion, 'YXZ'); return { x: api.camera.position.x, y: api.camera.position.y, z: api.camera.position.z, yaw: eu.y, pitch: eu.x, fov: shownFov }; };
  // (live: the camera is on the rider it follows. A move that set off before the riders were there ends at the stop's fixed
  // view, and the camera then moves over into the saddle; it never jumps there.)
  function arrived(now, fixed) { cam.live = !fixed && !!(cam.follow && cam.follow()); trans = null; restT = now; turn.yaw = turn.pitch = 0; document.body.classList.remove('tour-winding'); hint(true); }
  // each frame while the tour holds the camera
  function frame(now) {
    frameFix();
    if (Math.floor(now / 500) !== frame.sec) { frame.sec = Math.floor(now / 500); $('tour-time').textContent = hhmm(api.env.now()); }      // the clock in the caption, winding with the day between stops
    if (trans) {
      const k = tour.hold != null ? tour.hold : Math.min((now - trans.t0) / trans.ms, 1), to = trans.fixed ? trans.to : nowOf(trans.to);      // (tour.hold: a test script stops a move part-way to photograph it)
      if (!trans.sameTime) applyTime(trans.fromMs + (trans.toMs - trans.fromMs) * ease(k));
      if (trans.bridge) flyBridge(trans, to, k); else glide(trans.from, to, k);
      seat(to);
      if (k >= 1) { const crossed = !!trans.bridge, fixed = trans.fixed; cam = trans.to; arrived(now, fixed); if (crossed) show(); }
      return;
    }
    if (!cam) return;
    if (cam.follow && !cam.live && cam.follow()) {                // the riders have just come in: move over into the saddle
      trans = { from: current(), to: cam, t0: now, ms: 2800, sameTime: true }; turn.yaw = turn.pitch = 0; return;
    }
    const base = nowOf(cam), t = (now - restT) / 1000, sw = base.sway || 0;         // at rest: a slow sway, a breath of zoom, and wherever the visitor has turned it
    setCam({ ...base, fov: base.fov * (1 - 0.012 * Math.sin(t / 9)) }, quat({ yaw: base.yaw + turn.yaw + sw * Math.sin(t / 7), pitch: clampN(base.pitch + turn.pitch + sw * 0.25 * Math.sin(t / 11), 1.45) }));
    seat(base);
  }
  function go3d(id, prev, instant) {
    const to = poseOf(id), toMs = stopMs(id);
    force(id); drag = null; hint(false);
    if (instant || !cam) { api.env.setSeason('auto'); api.weather.setMode('clear'); applyTime(toMs); api.weather.snap(); cam = to; frameFix(); setCam(cam); arrived(performance.now(), true); return; }
    const from = current();                                       // from wherever the camera is now, even part-way through a move or turned by the visitor
    const crossing = !!STOPS[id].lower && prev && !STOPS[prev].lower && prev !== 'end' ? bridgeFlight(from, to) : null;
    trans = { from, to, fromMs: api.env.now(), toMs, t0: performance.now(), ms: crossing ? 12500 : 5200, bridge: crossing, fixed: !!crossing || !(to.follow && to.follow()) };       // (a flight over the bridge always ends at the stop's fixed view)
    turn.yaw = turn.pitch = 0;
    document.body.classList.add('tour-winding');
    if (crossing) { $('tour-title').textContent = 'Over Highway 38'; $('tour-text').textContent = 'The only private bridge over a California State Highway. It links upper camp and lower camp.'; $('tour-picks').hidden = true; $('tour-foot').classList.remove('fork'); }
  }

  // ================= the words and buttons (the same in 2D and 3D) =================
  function show() {
    const S = seq(), id = S[tour.at], stop = STOPS[id], next = S[tour.at + 1];
    $('tour-step').textContent = id === 'end' ? '' : `Stop ${tour.at + 1} of ${S.length - 1}`;
    $('tour-time').textContent = id === 'end' ? '' : tour.mode === '3d' ? hhmm(api.env.now()) : hhmm(stopMs(id));
    $('tour-title').textContent = stop.title; $('tour-text').textContent = stop.text;
    $('tour-back').disabled = tour.at === 0;
    // the way on: Next, or a pick (a plain "Choose" line and three choices), or (at the end) the ways out
    const fork = Array.isArray(next), picks = $('tour-picks'), end = $('tour-end');
    picks.hidden = !fork; picks.replaceChildren(); end.hidden = id !== 'end'; end.replaceChildren(); $('tour-foot').classList.toggle('fork', fork);
    $('tour-next').hidden = fork || id === 'end';
    if (fork) {
      const k = PICKS.findIndex((p) => p.opts === next), half = k < 3 ? 'Morning' : 'Afternoon';
      const ask = mk('div', 'ask'); ask.append(mk('span', 'way', `Choose your own adventure · ${half} ${(k % 3) + 1} of 3`), mk('strong', null, PICKS[k].ask));
      const row = mk('div', 'opts');
      for (const opt of next) {
        const b = mk('button'); b.append(mk('b', null, LABEL[opt][0]), mk('small', null, LABEL[opt][1]));
        b.addEventListener('click', () => { tour.picks[k] = opt; goTo(tour.at + 1); });
        row.append(b);
      }
      picks.append(ask, row);
    }
    if (id === 'end') {
      const a = (href, text) => { const e = mk('a', null, text); e.href = href; e.target = '_blank'; e.rel = 'noopener'; return e; };
      end.append(a(REGISTER, 'Register for summer camp'), a(RENT, 'Check rental dates'));
      const again = mk('button', 'more', 'Choose a different day'); again.addEventListener('click', () => { tour.picks = PICKS.map(() => null); goTo(FIRST_PICK - 1); }); end.append(again);
      const done = mk('button', 'more', 'Back to the map'); done.addEventListener('click', stop_); end.append(done);
    }
    if (tour.mode === '2d') {
      $('tour-stillbox').hidden = true;
      const p = id !== 'end' && placeOf(id);
      // the place sits a little above the middle of the map, clear of the words at the bottom
      if (p) { ui.view2d.flyTo(p.x, p.z + 0.08 * innerHeight, 1.0, 900); ui.view2d.here([p.x, p.z]); } else { ui.view2d.here(null); ui.view2d.home(); }
    }
  }
  function goTo(i, instant) {
    const S = seq(), prev = S[tour.at]; if (i < 0 || i >= S.length || Array.isArray(S[i])) return;
    tour.at = i; const id = S[i];
    if (tour.mode === '3d') {
      if (id === 'end') { handBack(); cam = null; trans = null; force(null); api.setTourCam(null); freeCam(); hint(false); ui.view3d.home(); show(); return; }
      if (!api.mode || api.mode() !== 'tour') api.setTourCam(frame);
      go3d(id, Array.isArray(prev) ? null : prev, instant);
      if (!trans) show(); else if (!trans.bridge) show();
    } else show();
  }
  // back to the live map: the real time, the real weather
  function handBack() { if (api) api.setWhen('now'); }
  function stop_() {
    if (!tour.on) return;
    tour.on = false; ui.tourOn = false; document.body.classList.remove('touring', 'tour-winding'); $('tour').hidden = true; $('tour-stillbox').hidden = true; hint(false);
    if (tour.mode === '3d') {
      const id = seq()[tour.at], p = !Array.isArray(id) && id !== 'end' && placeOf(id);
      force(null); if (id !== 'end') { handBack(); api.setTourCam(null); freeCam(); if (p) { api.place(new (THREE().Vector3)(p.x, p.y, p.z), 420, 0.95, 0); } }
      cam = null; trans = null; drag = null;
    } else { ui.view2d.here(null); }
    ui.showNow(); ui.view.show(true); if (ui.view2d) ui.view2d.render();
  }
  $('tour-next').addEventListener('click', () => goTo(tour.at + 1));
  // Back: to the stop before; from a picked stop that is back to the pick itself
  const back = () => { if (trans || tour.at === 0) return; const k = tour.at - FIRST_PICK; if (k >= 0 && k < PICKS.length) tour.picks[k] = null; goTo(tour.at - 1); };
  $('tour-back').addEventListener('click', back);
  $('tour-exit').addEventListener('click', stop_);
  window.addEventListener('keydown', (e) => { if (!tour.on) return; if (e.key === 'Escape') stop_(); else if (e.key === 'ArrowRight' && !$('tour-next').hidden) goTo(tour.at + 1); else if (e.key === 'ArrowLeft') back(); });

  // start: in 3D when the 3D map is the one showing, otherwise on the flat map (words and a dot)
  tour.start = async (at = 0) => {
    if (tour.on) return;
    tour.mode = ui.mode === '3d' && ui.view3d ? '3d' : '2d';
    if (ui.selected) ui.select(null); else if (ui.selRoute) ui.selectRoute(null);
    tour.on = true; ui.tourOn = true; tour.picks = PICKS.map(() => null); document.body.classList.add('touring'); $('tour').hidden = false;
    if (tour.mode === '3d') {
      api = ui.view3d.api;
      [prog, life, day] = await Promise.all([api.programP, Promise.resolve(api.campLife), api.campDayP]);
      api.env.setSeason('auto'); api.weather.setMode('clear'); bindLook();
    } else ui.view2d.render();
    // a stop named in the link (?tour=sunset) opens there, with the first of each pick before it taken
    const names = typeof at === 'string' ? at : null;
    if (names && STOPS[names]) {
      const order = ['wake', 'flags', 'breakfast', ...PICKS.map((p) => p.opts), 'sunset', 'campfire', 'lightsout', 'end'], pos = order.findIndex((o) => o === names || (Array.isArray(o) && o.includes(names)));
      PICKS.forEach((p, k) => { tour.picks[k] = p.opts.includes(names) ? names : FIRST_PICK + k < pos ? p.opts[0] : null; }); at = seq().indexOf(names);
    }
    tour.at = 0; goTo(Math.max(0, +at || 0), true); show();
  };
  tour.stop = stop_; tour.goTo = goTo; tour.seq = seq; tour.poseOf = poseOf; tour.LOOK = LOOK;
  // for the test scripts: where the tour's camera stands (true while a move between stops is under way)
  tour.moving = () => !!trans;
  return tour;
}
