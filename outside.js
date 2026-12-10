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
  track.append(duplicate);
  gallery.classList.add('is-ready');
  const pause = document.querySelector('#gallery-pause');
  pause.addEventListener('click', () => {
    const paused = gallery.classList.toggle('is-paused');
    pause.setAttribute('aria-pressed', String(paused));
    pause.textContent = paused ? 'Play gallery' : 'Pause gallery';
  });
  const viewer = document.querySelector('.life-viewer');
  let photoTrigger;
  track.addEventListener('click', event => {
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
