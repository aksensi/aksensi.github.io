const $ = (selector) => document.querySelector(selector);
const themeButton = $('.theme-toggle');
function syncThemeLabel() {
  const dark = document.documentElement.dataset.theme === 'dark';
  themeButton.setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'} theme`);
  document.querySelector('meta[name="theme-color"]').content = dark ? '#101714' : '#f4f6f1';
}
syncThemeLabel();
themeButton.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('ak-theme', theme); } catch {}
  syncThemeLabel();
});

const skills = $('#skills');
for (const [category, title, items] of window.portfolioContent.skills) {
  const card = document.createElement('article');
  card.className = 'skill-card';
  card.dataset.category = category;
  const heading = document.createElement('h3');
  heading.textContent = title;
  const tags = document.createElement('div');
  tags.className = 'tags';
  items.forEach(item => { const tag = document.createElement('span'); tag.textContent = item; tags.append(tag); });
  card.append(heading, tags);
  skills.append(card);
}
document.querySelectorAll('.filter').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('.filter').forEach(other => { const active = other === button; other.classList.toggle('active', active); other.setAttribute('aria-pressed', String(active)); });
  let count = 0;
  document.querySelectorAll('.skill-card').forEach(card => { card.hidden = button.dataset.filter !== 'all' && card.dataset.category !== button.dataset.filter; if (!card.hidden) count++; });
  $('#skill-status').textContent = `${count} skill groups shown for ${button.textContent}.`;
}));

const dialog = $('#case-dialog');
let dialogTrigger;
function addText(tag, text, className = '') { const node = document.createElement(tag); node.textContent = text; node.className = className; return node; }
document.querySelectorAll('.case-button').forEach(button => button.addEventListener('click', () => {
  const item = window.portfolioContent.cases[button.dataset.case];
  const target = $('#case-content');
  target.replaceChildren();
  const title = addText('h2', item.title); title.id = 'case-title';
  target.append(addText('p', item.context, 'case-context'), title, addText('p', item.subtitle, 'case-subtitle'));
  const metrics = document.createElement('div'); metrics.className = 'case-metrics';
  item.metrics.forEach(([value, label]) => { const metric = document.createElement('div'); metric.append(addText('strong', value), addText('span', label)); metrics.append(metric); });
  target.append(metrics);
  for (const [heading, text] of [['The challenge', item.problem], ['What I built', item.approach], ['Governance and delivery', item.governance], ['The outcome', item.outcome]]) target.append(addText('h3', heading), addText('p', text));
  const tags = document.createElement('div'); tags.className = 'tags'; item.stack.forEach(text => tags.append(addText('span', text))); target.append(tags);
  dialogTrigger = button;
  dialog.showModal(); dialog.scrollTop = 0;
  document.body.classList.add('dialog-open');
}));
$('#close-dialog').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) { const r = dialog.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close(); } });
dialog.addEventListener('close', () => { document.body.classList.remove('dialog-open'); dialogTrigger?.focus(); });

$('#copy-email').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText('akshayvijaykhanna@gmail.com'); $('#copy-status').textContent = 'Email copied. Let’s connect.'; }
  catch { $('#copy-status').textContent = 'You can copy the email address below, or choose Say hello to open your email app.'; }
});
$('#year').textContent = new Date().getFullYear();
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); } }), { threshold: 0.08 });
  document.querySelectorAll('.work-card, .timeline-entry, .about-copy').forEach(node => { node.classList.add('reveal'); observer.observe(node); });
  const navObserver = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) document.querySelectorAll('.section-sidebar nav a').forEach(a => { const active = a.hash === `#${entry.target.id}`; if (active) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); }); }), { rootMargin: '-20% 0px -50% 0px' });
  document.querySelectorAll('#about, #experience, #expertise, #recommendations, #education, #projects').forEach(section => navObserver.observe(section));
}

// A shared project catalog keeps category filters, search, and publication links in sync.
const projectGrid = $('#project-grid');
const projectSearch = $('#project-search');
let projectCategory = 'all';
  let showAllProjects = window.location.hash.startsWith('#project-');
  const projectMore = $('#project-more');
const categoryLabels = { ai: 'AI and NLP', vision: 'Vision and imaging', ml: 'Applied ML', data: 'Data and analytics' };
const projectDialog = $('#project-dialog');
let projectTrigger;
function openProject(project, trigger) {
  projectTrigger = trigger;
  $('#project-dialog-title').textContent = project.title;
  $('#project-dialog-kind').textContent = project.kind;
  $('#project-dialog-summary').textContent = project.description;
  const tags = $('#project-dialog-skills');
  tags.replaceChildren(...project.stack.map(skill => addText('span', skill)));
  const publication = window.portfolioContent.publications.find(item => item.project === project.id);
  const link = $('#project-dialog-publication');
  link.hidden = !publication;
  if (publication) {
    link.href = publication.url;
    link.textContent = publication.url.includes('doi.org') ? 'Read publication' : 'Find on IEEE author profile';
  } else link.removeAttribute('href');
  projectDialog.showModal();
  projectDialog.scrollTop = 0;
  document.body.classList.add('dialog-open');
}
$('#project-close').addEventListener('click', () => projectDialog.close());
projectDialog.addEventListener('click', event => {
  if (event.target !== projectDialog) return;
  const bounds = projectDialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) projectDialog.close();
});
projectDialog.addEventListener('close', () => {
  document.body.classList.remove('dialog-open');
  projectTrigger?.focus({ preventScroll: true });
});
const projectNodes = window.portfolioContent.projects.map(project => {
  const card = document.createElement('article');
  card.className = 'project-card project-tile'; card.id = `project-${project.id}`;
  card.append(addText('p', project.kind, 'project-kind'), addText('h3', project.title));
  const tags = document.createElement('div'); tags.className = 'tags';
  project.stack.forEach(item => tags.append(addText('span', item)));
  card.append(tags);
  const open = document.createElement('button');
  open.type = 'button';
  open.className = 'project-open text-link';
  open.textContent = 'View summary +';
  open.setAttribute('aria-label', `View ${project.title} summary`);
  open.setAttribute('aria-haspopup', 'dialog');
  open.addEventListener('click', () => openProject(project, open));
  card.append(open);
  projectGrid.append(card);
  return { project, card, search: [project.title, project.description, project.kind, categoryLabels[project.category], ...project.stack].join(' ').toLowerCase() };
});
  function filterProjects() {
  const words = projectSearch.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  let visible = 0;
  let matching = 0;
    const limited = !showAllProjects && projectCategory === 'all' && words.length === 0;
  projectNodes.forEach(({ project, card, search }) => {
    const matches = (projectCategory === 'all' || project.category === projectCategory) && words.every(word => search.includes(word));
    if (matches) matching++;
    const shown = matches && (!limited || matching <= 6);
    card.hidden = !shown; if (shown) visible++;
  });
  $('#project-status').textContent = `${visible} of ${projectNodes.length} projects shown`;
  $('#project-empty').hidden = visible > 0;
    projectMore.parentElement.hidden = projectCategory !== 'all' || words.length > 0;
    projectMore.textContent = showAllProjects ? 'Show fewer projects' : `Show all ${projectNodes.length} projects`;
    projectMore.setAttribute('aria-expanded', String(showAllProjects));
}
  projectMore.addEventListener('click', () => { showAllProjects = !showAllProjects; filterProjects(); if (!showAllProjects) $('#projects').scrollIntoView({ block: 'start' }); });
  projectSearch.addEventListener('input', filterProjects);
document.querySelectorAll('.project-filter').forEach(button => button.addEventListener('click', () => {
  projectCategory = button.dataset.projectFilter;
  document.querySelectorAll('.project-filter').forEach(other => { const active = other === button; other.classList.toggle('active', active); other.setAttribute('aria-pressed', String(active)); });
  filterProjects();
}));
filterProjects();
for (const publication of window.portfolioContent.publications) {
  const row = document.createElement('article'); row.className = 'publication-row';
  const body = document.createElement('div');
  body.append(addText('h3', publication.title), addText('p', `${publication.venue} · ${publication.year}`));
  const link = document.createElement('a'); link.href = `#project-${publication.project}`; link.className = 'text-link'; link.textContent = 'Project overview';
  link.addEventListener('click', () => { projectCategory = 'all'; showAllProjects = true; projectSearch.value = ''; document.querySelectorAll('.project-filter').forEach(button => { const active = button.dataset.projectFilter === 'all'; button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active)); }); filterProjects(); });
  row.append(body, link); $('#publication-list').append(row);
}

const educationDialog = $('#education-dialog');
let educationTrigger;
document.querySelectorAll('.education-open').forEach(button => button.addEventListener('click', () => {
  educationTrigger = button;
  const tile = button.closest('.education-tile');
  $('#education-dialog-title').textContent = tile.querySelector('h3').textContent;
  $('#education-dialog-degree').textContent = [...tile.querySelectorAll('p:not(.project-kind)')].map(node => node.textContent).join('. ');
  $('#education-dialog-courses').replaceChildren($('#courses-' + button.dataset.degree).content.cloneNode(true));
  educationDialog.showModal();
  educationDialog.scrollTop = 0;
  document.body.classList.add('dialog-open');
}));
$('#education-close').addEventListener('click', () => educationDialog.close());
educationDialog.addEventListener('click', event => {
  if (event.target !== educationDialog) return;
  const bounds = educationDialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) educationDialog.close();
});
educationDialog.addEventListener('close', () => {
  document.body.classList.remove('dialog-open');
  educationTrigger?.focus({ preventScroll: true });
});
