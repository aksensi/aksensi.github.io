const themeButton = document.querySelector('.theme-toggle');
function syncTheme() {
  const dark = document.documentElement.dataset.theme === 'dark';
  themeButton.setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'} theme`);
  document.querySelector('meta[name="theme-color"]').content = dark ? '#101714' : '#f4f6f1';
}
syncTheme();
themeButton.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('ak-theme', theme); } catch {}
  syncTheme();
});
document.getElementById('year').textContent = new Date().getFullYear();

const gallery = document.querySelector('.life-gallery');
if (gallery) {
  const track = gallery.querySelector('.life-track');
  const group = track.querySelector('.life-group');
  const photos = [...group.children];
  for (let index = photos.length - 1; index > 0; index--) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [photos[index], photos[randomIndex]] = [photos[randomIndex], photos[index]];
  }
  group.replaceChildren(...photos);
  const duplicate = group.cloneNode(true);
  duplicate.setAttribute('aria-hidden', 'true');
  duplicate.querySelectorAll('button').forEach(button => button.tabIndex = -1);
  track.append(duplicate, duplicate.cloneNode(true));
  const viewport = gallery.querySelector('.life-window');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let touching = false;
  let dragging = false;
  let dragStart = 0;
  let scrollStart = 0;
  let suppressClick = false;
  let lastScroll = 0;
  let lastFrame = 0;
  let autoPosition = null;
  let autoScrolling = false;
  const span = () => group.getBoundingClientRect().width;
  gallery.classList.add('is-ready');
  viewport.scrollLeft = span();
  function normalize() {
    const width = span();
    if (!width) return;
    if (viewport.scrollLeft < width) viewport.scrollLeft += width;
    else if (viewport.scrollLeft >= width * 2) viewport.scrollLeft -= width;
  }
  viewport.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    touching = true;
    autoPosition = null;
    dragging = false;
    suppressClick = false;
    dragStart = event.clientX;
    scrollStart = viewport.scrollLeft;
    viewport.classList.add('is-interacting');
  });
  viewport.addEventListener('pointermove', event => {
    if (!touching || event.pointerType !== 'mouse') return;
    if (Math.abs(event.clientX - dragStart) > 6) {
      dragging = true;
      suppressClick = true;
      viewport.setPointerCapture(event.pointerId);
      viewport.scrollLeft = scrollStart + dragStart - event.clientX;
    }
  });
  function release() {
    touching = false;
    dragging = false;
    viewport.classList.remove('is-interacting');
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('blur', release);
  viewport.addEventListener('dragstart', event => event.preventDefault());
  viewport.addEventListener('scroll', () => {
    if (!autoScrolling) { lastScroll = performance.now(); autoPosition = null; }
  }, { passive: true });
  viewport.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    viewport.scrollLeft += event.key === 'ArrowRight' ? 280 : -280;
    lastScroll = performance.now();
  });
  function animate(time) {
    const elapsed = Math.min(time - (lastFrame || time), 50);
    lastFrame = time;
    const stopped = touching || document.hidden || reducedMotion.matches ||
      gallery.classList.contains('is-paused') || gallery.classList.contains('is-viewing');
    if (!stopped && time - lastScroll > 180) {
      autoScrolling = true;
      normalize();
      if (autoPosition === null || Math.abs(autoPosition - viewport.scrollLeft) > 2) autoPosition = viewport.scrollLeft;
      autoPosition += span() * elapsed / 67000;
      viewport.scrollLeft = autoPosition;
      requestAnimationFrame(() => { autoScrolling = false; });
    }
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
  const pause = document.querySelector('#gallery-pause');
  pause.addEventListener('click', () => {
    const paused = gallery.classList.toggle('is-paused');
    pause.setAttribute('aria-pressed', String(paused));
    pause.textContent = paused ? 'Play gallery' : 'Pause gallery';
  });
  const viewer = document.querySelector('.life-viewer');
  let photoTrigger;
  track.addEventListener('click', event => {
    if (suppressClick) { suppressClick = false; return; }
    const button = event.target.closest('.life-photo');
    if (!button) return;
    photoTrigger = button;
    const photo = viewer.querySelector('img');
    photo.src = button.dataset.photo;
    photo.alt = button.querySelector('img').alt;
    gallery.classList.add('is-viewing');
    viewer.showModal();
  });
  viewer.querySelector('.life-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('close', () => {
    gallery.classList.remove('is-viewing');
    photoTrigger?.focus({ preventScroll: true });
  });
  document.addEventListener('visibilitychange', () => {
    gallery.classList.toggle('is-viewing', document.hidden || viewer.open);
  });
}
