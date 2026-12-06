// The home screen's background: the focused item's picture (public/assets/home/<id>.jpg) fills the screen. Two layers: the new
// picture fades in over the old one, then the old one is switched off. An app without a picture (see assets/home/index.json) gets a wash of its own color.
const FADE_MS = 600;
const manifest = fetch('/assets/home/index.json').then((r) => r.json()).catch(() => []); // the ids that have a picture

export function createHomeBg(root) {
  const layers = [...root.querySelectorAll('.bg-layer')];
  const loaded = new Map(); // id -> true (decoded) | false (missing)
  let front = 0, shown = null, token = 0, timer = 0;

  const load = (id) => new Promise((resolve) => {
    if (loaded.has(id)) return resolve(loaded.get(id));
    manifest.then((have) => {
      if (!have.includes(id)) { loaded.set(id, false); return resolve(false); }
      const img = new Image();
      img.onload = () => { loaded.set(id, true); resolve(true); };
      img.onerror = () => { loaded.set(id, false); resolve(false); };
      img.src = `/assets/home/${id}.jpg`;
    });
  });

  return {
    // id: the picture to show; color: the wash used when there is none
    async show(id, color) {
      if (id === shown) return;
      shown = id;
      const mine = ++token;
      const ok = id ? await load(id) : false;
      if (mine !== token) return; // the focus moved on while it loaded
      const next = layers[1 - front], prev = layers[front];
      clearTimeout(timer);
      next.classList.toggle('instant', prev.dataset.id == null);
      next.style.backgroundImage = ok ? `url(/assets/home/${id}.jpg)` : `radial-gradient(70% 90% at 78% 30%, color-mix(in srgb, ${color || '#2F80ED'} 55%, #0B0D14), #0B0D14)`;
      next.dataset.id = ok ? id : '';
      next.style.zIndex = 2; prev.style.zIndex = 1;
      next.classList.add('on');
      front = 1 - front;
      timer = setTimeout(() => { prev.classList.add('instant'); prev.classList.remove('on'); void prev.offsetWidth; prev.classList.remove('instant'); }, FADE_MS + 50);
    },
    preload(ids) { ids.forEach((id) => load(id)); },
  };
}
