// The weather forecast for camp, shared by the one line of words (ui.js) and the 3D weather (weather.js).
// The browser asks Open-Meteo (free, no key) for the forecast at camp's coordinates only: nothing about the visitor is
// sent. Kept for 15 minutes on the device, so the 2D map and the 3D map share one request.
const LAT = 34.1716, LON = -116.9018;
export const WX_URL = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}`
  + '&current=temperature_2m,weather_code,cloud_cover,precipitation,snowfall,wind_speed_10m,wind_direction_10m,visibility,snow_depth'
  + '&hourly=temperature_2m,weather_code,cloud_cover,precipitation,snowfall,wind_speed_10m,wind_direction_10m,visibility,snow_depth'
  + '&past_days=2&forecast_days=7&timeformat=unixtime&wind_speed_unit=ms&temperature_unit=fahrenheit';
export const WX_KEY = 'tahquitz-weather-v1', WX_MAX_AGE = 15 * 60e3;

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
