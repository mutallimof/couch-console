// ONE look, two lighting moods, shared by the TV (console) and the phone (remote).
//   'light' = Toybox Day (the default, warm daylight)   'dark' = Movie Night (the same warm UI, just dimmed).
// Movie Night is a lighting tint, not a second design: same shapes, same palette hues, lower light.
// The TV owns the choice ("per console", saved in its browser); phones follow the value the TV sends them.
// (The values stay 'light' and 'dark' on the wire, so older phones and saved settings keep working.)
export const THEME_CHOICES = ['light', 'dark'];
export const THEME_NAMES = { light: 'Toybox Day', dark: 'Movie Night' };

// Anything unknown (including the old 'auto') becomes Toybox Day: the console no longer follows the laptop's own setting.
export function normalizeChoice(v) {
  return THEME_CHOICES.includes(v) ? v : 'light';
}

// (kept with its old shape so callers don't change; the device setting is ignored on purpose)
export function resolveTheme(choice) {
  return normalizeChoice(choice);
}

// Next value for the Settings button (Day -> Movie Night -> Day)
export function nextChoice(choice) {
  return THEME_CHOICES[(THEME_CHOICES.indexOf(normalizeChoice(choice)) + 1) % THEME_CHOICES.length];
}

const META = { light: '#FFF6E9', dark: '#2B2118' };

// Put 'light' or 'dark' on <html data-theme> (all CSS keys off that) and tint the browser bar.
export function applyTheme(theme) {
  const t = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[t]);
  return t;
}
