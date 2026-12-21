// The weather forecast for camp, shared by the one line of words (ui.js) and the 3D weather (weather.js).
// The browser asks Open-Meteo (free, no key) for the forecast at camp's coordinates only: nothing about the visitor is
// sent. Kept for 15 minutes on the device, so the 2D map and the 3D map share one request.
const LAT = 34.1716, LON = -116.9018;
export const WX_URL = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}`
  + '&current=temperature_2m,weather_code,is_day,cloud_cover,precipitation,snowfall,wind_speed_10m,wind_direction_10m,visibility,snow_depth'
  + '&hourly=temperature_2m,weather_code,cloud_cover,precipitation,snowfall,wind_speed_10m,wind_direction_10m,visibility,snow_depth'
  + '&past_days=2&forecast_days=7&timeformat=unixtime&wind_speed_unit=ms&temperature_unit=fahrenheit';
export const WX_KEY = 'tahquitz-weather-v2', WX_MAX_AGE = 15 * 60e3;

let pending = null;
// the forecast (or null when it cannot be reached): { current: {...}, hourly: {...} }
export function loadForecast() {
  if (pending) return pending;
  pending = (async () => {
    try {
      const c = JSON.parse(localStorage.getItem(WX_KEY) || 'null');
      if (c && Date.now() - c.t < WX_MAX_AGE) return { data: c.d, fetched: c.t };
    } catch { /* no storage: fetch */ }
    try {
      const r = await fetch(WX_URL, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status);
      const data = await r.json(), fetched = Date.now();
      try { localStorage.setItem(WX_KEY, JSON.stringify({ t: fetched, d: data })); } catch { /* full or private */ }
      return { data, fetched };
    } catch (e) { console.info('weather: forecast not reachable', String(e)); return { data: null, fetched: 0 }; }
  })();
  setTimeout(() => { pending = null; }, WX_MAX_AGE);              // ask again after a quarter of an hour
  return pending;
}

// the sky in a few plain words, from the forecast's weather code (WMO), for the one line of words
export function skyWords(c) {
  if (c == null) return '';
  if (c === 0) return 'clear'; if (c === 1) return 'mostly clear'; if (c === 2) return 'partly cloudy'; if (c === 3) return 'overcast';
  if (c <= 48) return 'fog'; if (c <= 55) return 'drizzle'; if (c <= 57) return 'freezing drizzle';
  if (c === 61) return 'light rain'; if (c === 63) return 'rain'; if (c === 65) return 'heavy rain'; if (c <= 67) return 'freezing rain';
  if (c === 71) return 'light snow'; if (c === 73) return 'snow'; if (c === 75) return 'heavy snow'; if (c === 77) return 'snow grains';
  if (c === 80) return 'light showers'; if (c === 81) return 'showers'; if (c === 82) return 'heavy showers';
  if (c <= 86) return 'snow showers';
  return 'thunderstorm';
}

// A small picture of the sky for the one line of words (Kevin, 2026-12-21: "Drizzle cloud, Tstorm, sunny, etc"), from the same
// weather code; `night` swaps the sun for a moon. Returns SVG markup (drawn here, no files to fetch), or '' with no code.
export function skyIcon(c, night) {
  if (c == null) return '';
  const SUN = '#f2a900', MOON = '#7482b3', CLOUD = '#a3acb6', DARK = '#6f7985', RAIN = '#2f7fd6', SNOW = '#4fa3e3', BOLT = '#f59f00';
  const rays = (cx, cy, r0, r1) => Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4, x = Math.cos(a), y = Math.sin(a);
    return `<line x1="${(cx + x * r0).toFixed(1)}" y1="${(cy + y * r0).toFixed(1)}" x2="${(cx + x * r1).toFixed(1)}" y2="${(cy + y * r1).toFixed(1)}"/>`; }).join('');
  const sun = (cx, cy, k) => `<circle cx="${cx}" cy="${cy}" r="${4.4 * k}" fill="${SUN}"/><g stroke="${SUN}" stroke-width="${1.8 * k}" stroke-linecap="round">${rays(cx, cy, 6.6 * k, 9.2 * k)}</g>`;
  const moon = (cx, cy, k) => `<path transform="translate(${cx} ${cy}) scale(${k})" d="M2.6 -7.6A8 8 0 1 0 7.6 4.4 6.6 6.6 0 0 1 2.6 -7.6Z" fill="${MOON}"/>`;
  const orb = (cx, cy, k) => (night ? moon(cx, cy, k) : sun(cx, cy, k));
  const cloud = (dy, col) => `<path transform="translate(0 ${dy})" d="M7 19a4.5 4.5 0 0 1-.7-8.95A6 6 0 0 1 17.8 9.4 4.9 4.9 0 0 1 17.6 19Z" fill="${col}"/>`;
  const drops = (n, len, col = RAIN) => `<g stroke="${col}" stroke-width="1.9" stroke-linecap="round">${Array.from({ length: n }, (_, i) => { const x = 12 + (i - (n - 1) / 2) * (n > 3 ? 3.6 : 4.4);
    return `<line x1="${x + 0.6}" y1="18.2" x2="${x - 0.6 * len / 2}" y2="${18.2 + len}"/>`; }).join('')}</g>`;
  const flake = (x, y, r = 1.9) => [0, 60, 120].map((a) => { const dx = Math.cos(a * Math.PI / 180) * r, dy = Math.sin(a * Math.PI / 180) * r;
    return `<line x1="${(x - dx).toFixed(2)}" y1="${(y - dy).toFixed(2)}" x2="${(x + dx).toFixed(2)}" y2="${(y + dy).toFixed(2)}"/>`; }).join('');
  const flakes = (n) => `<g stroke="${SNOW}" stroke-width="1.25" stroke-linecap="round">${Array.from({ length: n }, (_, i) => flake(12 + (i - (n - 1) / 2) * (n > 3 ? 4.3 : 5), n > 2 && i % 2 ? 21.6 : 19.6)).join('')}</g>`;
  const bolt = `<path d="M13.6 12.2l-4.9 6.3h3.3l-1.6 5.3 5.6-7.4h-3.5z" fill="${BOLT}" stroke="#fff" stroke-width=".5" stroke-linejoin="round"/>`;
  const fog = `<g stroke="${CLOUD}" stroke-width="2" stroke-linecap="round"><line x1="4" y1="17.5" x2="20" y2="17.5"/><line x1="6.5" y1="21.2" x2="17.5" y2="21.2"/></g>`;
  let g;
  if (c === 0) g = orb(12, 12, 1);
  else if (c === 1) g = orb(10.5, 10.5, 0.92) + `<g transform="translate(9.6 9.2) scale(.56)">${cloud(0, CLOUD)}</g>`;
  else if (c === 2) g = orb(9, 8.2, 0.8) + `<g transform="translate(4.6 5.2) scale(.8)">${cloud(0, CLOUD)}</g>`;
  else if (c === 3) g = `<g transform="translate(5.5 -3.5) scale(.72)">${cloud(0, DARK)}</g>` + cloud(1, CLOUD);
  else if (c <= 48) g = cloud(-5.5, CLOUD) + fog;
  else if (c <= 55) g = cloud(-4, CLOUD) + drops(3, 1.4);
  else if (c <= 57) g = cloud(-4, CLOUD) + drops(2, 1.4) + `<g stroke="${SNOW}" stroke-width="1.25" stroke-linecap="round">${flake(17, 20)}</g>`;
  else if (c === 61) g = cloud(-4, CLOUD) + drops(2, 3.4);
  else if (c === 63) g = cloud(-4, CLOUD) + drops(3, 3.6);
  else if (c === 65) g = cloud(-4, DARK) + drops(4, 4.2);
  else if (c <= 67) g = cloud(-4, CLOUD) + drops(2, 3.4) + `<g stroke="${SNOW}" stroke-width="1.25" stroke-linecap="round">${flake(17.4, 20.2)}</g>`;
  else if (c <= 77) g = cloud(-4, c === 75 ? DARK : CLOUD) + flakes(c === 71 || c === 77 ? 2 : c === 73 ? 3 : 4);
  else if (c <= 82) g = orb(7.4, 6.6, 0.7) + `<g transform="translate(4.4 1.6) scale(.8)">${cloud(0, c === 82 ? DARK : CLOUD)}</g>` + drops(c === 80 ? 2 : c === 81 ? 3 : 4, 3.4);
  else if (c <= 86) g = orb(7.4, 6.6, 0.7) + `<g transform="translate(4.4 1.6) scale(.8)">${cloud(0, CLOUD)}</g>` + flakes(c === 85 ? 2 : 3);
  else g = cloud(-4.5, DARK) + bolt + `<g stroke="${RAIN}" stroke-width="1.9" stroke-linecap="round"><line x1="6.8" y1="17.4" x2="5.8" y2="20.6"/><line x1="18.2" y1="17.4" x2="17.2" y2="20.6"/></g>`;
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${g}</svg>`;
}
