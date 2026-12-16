// Time and sky at camp: the one place that knows what time it is at Camp Tahquitz, where the sun, moon and stars are, and
// what colour the light and the sky are. Everything that is lit reads the shared uniforms in `env.U`.
//
// Map frame: x east, y up, z south. Directions here are unit vectors in that frame.
// Sun: NOAA solar position equations. Moon: Schlyter's low-precision series (about 0.1 deg), topocentric.
// Stars: the J2000 equatorial frame turned by local sidereal time for camp's latitude (precession ignored, ~0.4 deg).
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const TZ = 'America/Los_Angeles';
const sind = (a) => Math.sin(a * D2R), cosd = (a) => Math.cos(a * D2R);
const rev = (a) => a - 360 * Math.floor(a / 360);

// ---------- camp time ----------
const fmtParts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
export function campParts(ms) {
  const p = {}; for (const { type, value } of fmtParts.formatToParts(new Date(ms))) p[type] = +value || value;
  return { y: p.year, mo: p.month, d: p.day, h: p.hour % 24, mi: p.minute, s: p.second };
}
function tzOffset(ms) { const p = campParts(ms); return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000; }
// camp wall-clock time -> UTC milliseconds (handles daylight saving)
export function fromCamp(y, mo, d, h = 0, mi = 0) {
  const guess = Date.UTC(y, mo - 1, d, h, mi); let t = guess - tzOffset(guess); t = guess - tzOffset(t); return t;
}
export function formatCamp(ms) {
  return new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(ms));
}

// ---------- the sky's machinery ----------
const jdOf = (ms) => ms / 86400000 + 2440587.5;
function gmstDeg(jd) { const T = (jd - 2451545) / 36525; return rev(280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * T * T - T * T * T / 38710000); }
// equatorial (RA, Dec in degrees) -> map-frame direction for local sidereal time `lst` (deg) and latitude `lat` (deg)
function eqToMap(raDeg, decDeg, lst, lat) {
  const X = cosd(decDeg) * cosd(raDeg), Y = cosd(decDeg) * sind(raDeg), Z = sind(decDeg);
  return eqVecToMap(X, Y, Z, lst, lat);
}
function eqVecToMap(X, Y, Z, lst, lat) {
  const sL = sind(lst), cL = cosd(lst), sP = sind(lat), cP = cosd(lat);
  const c = X * cL + Y * sL, s = X * sL - Y * cL;
  const E = -s, N = cP * Z - sP * c, U = sP * Z + cP * c;
  return [E, U, -N];
}
// the matrix (rows, map = M * eq) for the stars' shader
function starMatrix(lst, lat) {
  const sL = sind(lst), cL = cosd(lst), sP = sind(lat), cP = cosd(lat);
  return [[-sL, cL, 0], [cP * cL, cP * sL, sP], [sP * cL, sP * sL, -cP]];     // rows: x (east), y (up), z (south)
}
export function sunEq(ms) {
  const jd = jdOf(ms), T = (jd - 2451545) / 36525;
  const L0 = rev(280.46646 + T * (36000.76983 + T * 0.0003032)), M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const C = sind(M) * (1.914602 - T * (0.004817 + 0.000014 * T)) + sind(2 * M) * (0.019993 - 0.000101 * T) + sind(3 * M) * 0.000289;
  const om = 125.04 - 1934.136 * T, lam = L0 + C - 0.00569 - 0.00478 * sind(om);
  const eps = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * cosd(om);
  return { ra: rev(Math.atan2(cosd(eps) * sind(lam), cosd(lam)) * R2D), dec: Math.asin(sind(eps) * sind(lam)) * R2D, lon: lam };
}
export function moonEq(ms) {
  const d = jdOf(ms) - 2451543.5;
  const N = rev(125.1228 - 0.0529538083 * d), i = 5.1454, w = rev(318.0634 + 0.1643573223 * d), a = 60.2666, e = 0.0549, M = rev(115.3654 + 13.0649929509 * d);
  let E = M + R2D * e * sind(M) * (1 + e * cosd(M));
  for (let k = 0; k < 5; k++) E = E - (E - R2D * e * sind(E) - M) / (1 - e * cosd(E));
  const xv = a * (cosd(E) - e), yv = a * Math.sqrt(1 - e * e) * sind(E), v = Math.atan2(yv, xv) * R2D, r = Math.hypot(xv, yv);
  const xh = r * (cosd(N) * cosd(v + w) - sind(N) * sind(v + w) * cosd(i)), yh = r * (sind(N) * cosd(v + w) + cosd(N) * sind(v + w) * cosd(i)), zh = r * sind(v + w) * sind(i);
  let lon = Math.atan2(yh, xh) * R2D, lat = Math.atan2(zh, Math.hypot(xh, yh)) * R2D;
  const Ms = rev(356.047 + 0.9856002585 * d), Ls = rev(282.9404 + 4.70935e-5 * d + Ms), Lm = rev(N + w + M), D = Lm - Ls, F = Lm - N;
  lon += -1.274 * sind(M - 2 * D) + 0.658 * sind(2 * D) - 0.186 * sind(Ms) - 0.059 * sind(2 * M - 2 * D) - 0.057 * sind(M - 2 * D + Ms) + 0.053 * sind(M + 2 * D)
    + 0.046 * sind(2 * D - Ms) + 0.041 * sind(M - Ms) - 0.035 * sind(D) - 0.031 * sind(M + Ms) - 0.015 * sind(2 * F - 2 * D) + 0.011 * sind(M - 4 * D);
  lat += -0.173 * sind(F - 2 * D) - 0.055 * sind(M - F - 2 * D) - 0.046 * sind(M + F - 2 * D) + 0.033 * sind(F + 2 * D) + 0.017 * sind(2 * M + F);
  const dist = r - 0.58 * cosd(M - 2 * D) - 0.46 * cosd(2 * D);                      // Earth radii
  const ecl = 23.4393 - 3.563e-7 * d;
  const xe = cosd(lon) * cosd(lat), ye = sind(lon) * cosd(lat) * cosd(ecl) - sind(lat) * sind(ecl), ze = sind(lon) * cosd(lat) * sind(ecl) + sind(lat) * cosd(ecl);
  return { ra: rev(Math.atan2(ye, xe) * R2D), dec: Math.atan2(ze, Math.hypot(xe, ye)) * R2D, lon, dist };
}
// standard refraction near the horizon (degrees added to the true altitude)
const refract = (alt) => (alt > -1.5 ? 1.02 / Math.tan((alt + 10.3 / (alt + 5.11)) * D2R) / 60 : 0);
export function skyAt(ms, lat, lon) {
  const lst = rev(gmstDeg(jdOf(ms)) + lon);
  const s = sunEq(ms), m = moonEq(ms);
  const sv = eqToMap(s.ra, s.dec, lst, lat), mv0 = eqToMap(m.ra, m.dec, lst, lat);
  let sunAlt = Math.asin(sv[1]) * R2D; const sunAz = rev(Math.atan2(sv[0], -sv[2]) * R2D);
  let moonAlt = Math.asin(mv0[1]) * R2D; const moonAz = rev(Math.atan2(mv0[0], -mv0[2]) * R2D);
  moonAlt -= Math.asin(Math.cos(moonAlt * D2R) / m.dist) * R2D;                       // parallax: seen from the surface, not the centre
  const sunAltR = sunAlt + refract(sunAlt), moonAltR = moonAlt + refract(moonAlt);
  const dir = (alt, az) => [sind(az) * cosd(alt), sind(alt), -cosd(az) * cosd(alt)];
  const elong = Math.acos(Math.max(-1, Math.min(1, sv[0] * mv0[0] + sv[1] * mv0[1] + sv[2] * mv0[2])));
  return { lst, sunAlt: sunAltR, sunAz, sunDir: dir(sunAltR, sunAz), moonAlt: moonAltR, moonAz, moonDir: dir(moonAltR, moonAz), moonIllum: (1 - Math.cos(elong)) / 2, starM: starMatrix(lst, lat),
    galN: eqToMap(192.8595, 27.1283, lst, lat) };
}
// sunrise, solar noon and sunset (UTC ms) on the camp date containing `ms`, for a flat horizon (sun's upper limb, refraction)
export function sunTimes(ms, lat, lon) {
  const p = campParts(ms), t0 = fromCamp(p.y, p.mo, p.d, 0, 0), sky = (t) => skyAt(t, lat, lon), alt = (t) => sky(t).sunAlt;
  // solar noon: the sun crosses due south (azimuth 180)
  const south = (t) => { const z = sky(t).sunAz; return z - 180; };
  let a = t0 + 6 * 3600000, b = t0 + 18 * 3600000;
  for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (south(m) < 0) a = m; else b = m; }
  const noon = (a + b) / 2, best = alt(noon), target = -0.27;      // altitudes here include refraction: the upper limb touches the horizon
  const cross = (u, v) => { for (let k = 0; k < 40; k++) { const m = (u + v) / 2; if ((alt(m) - target) * (alt(u) - target) <= 0) v = m; else u = m; } return (u + v) / 2; };
  return { noon, rise: alt(t0) < target && best > target ? cross(t0, noon) : null, set: best > target ? cross(noon, t0 + 86400000) : null };
}
// ---------- colours ----------
// keyframes by the sun's altitude (deg): sky at the zenith, at the horizon, the glow on the sun's side, ambient light, sun light
const KEYS = [
  [-90, [0.010, 0.016, 0.045], [0.035, 0.050, 0.090], [0.00, 0.00, 0.00], [0.15, 0.18, 0.28], 0.0],
  [-18, [0.010, 0.016, 0.045], [0.035, 0.050, 0.090], [0.00, 0.00, 0.00], [0.15, 0.18, 0.28], 0.0],
  [-12, [0.020, 0.032, 0.080], [0.070, 0.085, 0.140], [0.04, 0.03, 0.05], [0.16, 0.19, 0.29], 0.0],
  [-6, [0.060, 0.090, 0.210], [0.300, 0.230, 0.260], [0.30, 0.13, 0.10], [0.20, 0.21, 0.30], 0.0],
  [-2, [0.140, 0.220, 0.430], [0.780, 0.450, 0.330], [0.55, 0.22, 0.10], [0.26, 0.25, 0.30], 0.0],
  [1, [0.200, 0.320, 0.580], [0.960, 0.620, 0.380], [0.55, 0.28, 0.10], [0.30, 0.28, 0.29], 0.45],
  [5, [0.240, 0.420, 0.740], [0.960, 0.790, 0.600], [0.35, 0.20, 0.08], [0.34, 0.33, 0.33], 0.85],
  [12, [0.260, 0.480, 0.810], [0.880, 0.890, 0.860], [0.15, 0.10, 0.05], [0.37, 0.37, 0.37], 1.0],
  [30, [0.270, 0.500, 0.840], [0.840, 0.910, 0.950], [0.04, 0.03, 0.02], [0.38, 0.38, 0.38], 1.0],
  [90, [0.270, 0.500, 0.840], [0.840, 0.910, 0.950], [0.02, 0.02, 0.01], [0.38, 0.38, 0.38], 1.0],
];
function lerpKey(alt) {
  let k = 0; while (k < KEYS.length - 2 && KEYS[k + 1][0] <= alt) k++;
  const a = KEYS[k], b = KEYS[k + 1], t = Math.max(0, Math.min(1, (alt - a[0]) / (b[0] - a[0]))), s = t * t * (3 - 2 * t);
  const mix = (u, v) => u.map((x, i) => x + (v[i] - x) * s);
  return { zen: mix(a[1], b[1]), hor: mix(a[2], b[2]), glow: mix(a[3], b[3]), amb: mix(a[4], b[4]), sun: a[5] + (b[5] - a[5]) * s };
}
// sunlight colour through the air: whiter high, golden then deep orange near the horizon
function sunColour(alt) {
  const m = 1 / Math.max(Math.sin(Math.max(alt, 0.5) * D2R), 0.0087);                 // air mass
  return [Math.exp(-0.012 * m), Math.exp(-0.035 * m), Math.exp(-0.085 * m)].map((v) => Math.min(1, v * 1.05));
}

// GLSL shared by everything lit by the sky. Declares the uniforms; skyColor(dir) is the sky's colour looking along `dir`;
// lightOn(n, sunVis) is the light falling on a surface with normal `n` (ambient + sun * sunVis + moon), in the same units as
// the old ground shading (flat ground at midday = 1.0).
export const SKY_GLSL = `
uniform vec3 uSunDir, uSunCol, uMoonDir, uMoonCol, uAmb, uSkyZen, uSkyHor, uSkyGlow, uLit, uFogCol; uniform float uNight, uSunUp, uCloud, uFogD, uWet, uSnowCov, uFlash;
uniform vec4 uWind;
uniform float uFall, uBare, uBloom, uFlowers, uDry, uDormant, uIce, uFlow, uFresh;     // the season (seasons.js)
vec3 skyColor(vec3 d){
  d = normalize(d); float h = max(d.y, 0.0);
  vec3 c = mix(uSkyHor, uSkyZen, pow(h, 0.45));
  vec2 a = normalize(d.xz + 1e-5), b = normalize(uSunDir.xz + 1e-5);
  float side = max(dot(a, b), 0.0);
  c += uSkyGlow * pow(side, 3.0) * (1.0 - smoothstep(0.0, 0.45, h));                     // the glow on the sun's side of the sky
  float sd = max(dot(d, uSunDir), 0.0); c += uSunCol * uSunUp * (pow(sd, 10.0) * 0.10 + pow(sd, 90.0) * 0.25);
  c = mix(c, uSkyHor * 0.7, smoothstep(0.0, -0.35, d.y));
  c += vec3(0.55, 0.6, 0.75) * uFlash * uCloud;                                         // lightning lighting up the cloud
  return c;
}
vec3 lightOn(vec3 n, float sunVis){
  return uAmb + uSunCol * max(dot(n, uSunDir), 0.0) * sunVis + uMoonCol * max(dot(n, uMoonDir), 0.0) + vec3(0.75, 0.8, 1.0) * uFlash;
}
// fog and haze between the eye and a point dist metres away
vec3 fogged(vec3 c, float dist){
  return mix(c, uFogCol, 1.0 - exp(-uFogD * dist));
}
`;

export function makeEnv(THREE, lat, lon) {
  const v3 = () => new THREE.Vector3();
  const U = { uSunDir: { value: new THREE.Vector3(-0.5, 0.75, -0.45).normalize() }, uSunCol: { value: v3() }, uMoonDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonCol: { value: v3() },
    uAmb: { value: v3() }, uSkyZen: { value: v3() }, uSkyHor: { value: v3() }, uSkyGlow: { value: v3() }, uNight: { value: 0 }, uSunUp: { value: 1 },
    uLit: { value: new THREE.Vector3(1, 1, 1) }, uFogCol: { value: v3() }, uCloud: { value: 0 }, uFogD: { value: 0 }, uWet: { value: 0 }, uSnowCov: { value: 0 }, uFlash: { value: 0 },
    uWind: { value: new THREE.Vector4(0, 0, 0, 0) }, uMoonIllum: { value: 0.5 }, uStarM: { value: new THREE.Matrix3() }, uGalN: { value: v3() }, uStarVis: { value: 0 } };
  const env = { U, lat, lon, sky: null, ms: Date.now(), live: true, offset: 0, sunVisHere: 1, light: 1,
    // the weather now showing (weather.js eases these toward what the forecast says)
    wx: { cloud: 0.15, fog: 0, fogVis: 60000, wet: 0, snowCov: 0, rain: 0, snow: 0, storm: 0, windMs: 2, windDir: 225 } };
  // the time shown: real time at camp, or a chosen time that keeps running from where it was set
  env.now = () => (env.live ? Date.now() : Date.now() + env.offset);
  env.setTime = (ms) => { env.live = false; env.offset = ms - Date.now(); env.update(true); };
  env.setLive = () => { env.live = true; env.offset = 0; env.update(true); };
  let last = 0;
  // skylineAt(azimuthDeg) -> skyline elevation (deg) where the camera is; lets the lights dim when the sun goes behind the ridges
  env.skylineAt = () => -2;
  env.update = (force = false) => {
    const t = env.now(); if (!force && Math.abs(t - last) < 500) return false; last = t; env.ms = t;
    const s = skyAt(t, lat, lon); env.sky = s;
    const k = lerpKey(s.sunAlt), sc = sunColour(s.sunAlt), w = env.wx;
    // cloud: the sky greys over, the sun's direct light is cut (overcast light is soft and comes from everywhere)
    const cl = Math.max(0, Math.min(1, w.cloud)), oc = Math.pow(cl, 1.6), grey = (c, f) => { const g = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15; return c.map((x) => x + (g * f - x) * oc * 0.85); };
    k.zen = grey(k.zen, 0.95); k.hor = grey(k.hor, 0.92); k.glow = k.glow.map((x) => x * (1 - oc * 0.8));
    k.amb = k.amb.map((x) => x * (1 + 0.45 * oc * k.sun));
    // behind the ridges where the camera is: the sun's light fades over half a degree of the real skyline
    const ridge = env.skylineAt(s.sunAz), vis = Math.max(0, Math.min(1, (s.sunAlt - ridge + 0.25) / 0.5));
    env.sunVisHere = vis;
    // the sun's strength is normalised so flat ground stays as bright as the old fixed sun while the sun is up (a map, not a
    // light meter); it fades at sunrise and sunset and when the ridges cover it
    const flatNorm = Math.min(0.707 / Math.max(Math.sin(Math.max(s.sunAlt, 0.1) * D2R), 0.05), 2.2);
    const sunK = 0.88 * k.sun * flatNorm * (1 - 0.82 * oc);
    U.uSunDir.value.set(...s.sunDir); U.uSunCol.value.set(sc[0] * sunK, sc[1] * sunK, sc[2] * sunK);
    U.uSunUp.value = Math.max(0, Math.min(1, (s.sunAlt + 1) / 3));
    // moonlight: bluish-white, from the phase and the moon's height; only while the sky is dark enough to matter
    const mUp = Math.max(0, Math.min(1, (s.moonAlt + 1) / 6)), dark = 1 - Math.max(0, Math.min(1, (s.sunAlt + 8) / 10));
    const mk = 0.16 * Math.pow(s.moonIllum, 1.5) * mUp * dark;
    U.uMoonDir.value.set(...s.moonDir); U.uMoonCol.value.set(0.75 * mk, 0.85 * mk, 1.0 * mk); U.uMoonIllum.value = s.moonIllum;
    U.uAmb.value.set(...k.amb); U.uSkyZen.value.set(...k.zen); U.uSkyHor.value.set(...k.hor); U.uSkyGlow.value.set(...k.glow);
    U.uNight.value = Math.max(0, Math.min(1, (-s.sunAlt + 2) / 10));
    U.uStarVis.value = Math.max(0, Math.min(1, (-s.sunAlt - 4) / 10)) * (1 - cl * 0.95);
    U.uMoonCol.value.multiplyScalar(1 - 0.8 * oc);
    U.uCloud.value = cl; U.uWet.value = w.wet; U.uSnowCov.value = w.snowCov;
    // fog: density from the visibility; its colour is the sky's horizon colour in the light of the moment
    U.uFogD.value = 3.0 / Math.max(w.fogVis, 60) * (w.fog > 0 ? 1 : 0) + 0.000012;
    const fl = Math.min(1, k.amb[1] / 0.38 * 0.7 + 0.3 * k.sun);
    U.uFogCol.value.set(k.hor[0] * 0.55 + 0.45 * fl * 0.82, k.hor[1] * 0.55 + 0.45 * fl * 0.84, k.hor[2] * 0.55 + 0.45 * fl * 0.86).multiplyScalar(w.fog > 0 ? 1 : 1);
    const wr = (w.windDir + 180) * D2R; U.uWind.value.set(Math.sin(wr) * w.windMs, -Math.cos(wr) * w.windMs, w.windMs, w.storm);
    const m = s.starM; U.uStarM.value.set(m[0][0], m[0][1], m[0][2], m[1][0], m[1][1], m[1][2], m[2][0], m[2][1], m[2][2]);
    U.uGalN.value.set(...s.galN);
    // overall light (for things that are not lit by the shared lights): 1 by day, ~0.2 at night
    env.light = Math.max(k.amb[1] + sunK * sc[1] * vis * Math.max(Math.sin(s.sunAlt * D2R), 0), 0.2);
    return true;
  };
  return env;
}
