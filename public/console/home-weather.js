// A small weather chip for the home screen's top strip: the temperature in the city chosen in the Weather app (Open-Meteo, no key).
// "My location" is only used when the browser already allows it (no permission pop-up on the home screen). With no internet the chip stays hidden.
import { CITIES } from '../apps/weather.js';

const REFRESH_MS = 30 * 60 * 1000;

function savedChoice() {
  try { return JSON.parse(localStorage.getItem('couch.weather')) || {}; } catch { return {}; }
}

async function place() {
  const city = CITIES[savedChoice().city ?? 0] || CITIES[0];
  if (!city.here) return city;
  if (!navigator.geolocation || (await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null))?.state !== 'granted') return null;
  return new Promise((resolve) => navigator.geolocation.getCurrentPosition((p) => resolve({ ...city, lat: p.coords.latitude, lon: p.coords.longitude }), () => resolve(null), { timeout: 5000, maximumAge: REFRESH_MS }));
}

export function startHomeWeather(chip) {
  async function update() {
    try {
      const c = await place();
      if (!c) { chip.hidden = true; return; }
      const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&current=temperature_2m,weather_code`);
      if (!res.ok) throw new Error(String(res.status));
      const { current } = await res.json();
      const f = savedChoice().unit === 'F';
      const t = Math.round(f ? current.temperature_2m * 9 / 5 + 32 : current.temperature_2m);
      chip.textContent = `${c.here ? '' : `${c.name} `}${t}°${f ? 'F' : 'C'}`;
      chip.hidden = false;
    } catch { chip.hidden = true; } // offline: no chip
  }
  update();
  setInterval(update, REFRESH_MS);
}
