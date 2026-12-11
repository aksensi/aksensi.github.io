import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import vm from 'node:vm';
const root = new URL('../', import.meta.url);
for (const name of ['index.html', 'outside.html', '404.html']) {
  const html = await readFile(new URL(name, root), 'utf8');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, `${name}: duplicate IDs`);
  assert(!/award|engineering excellence|LOTS/i.test(html), `${name}: excluded content present`);
  for (const [, url] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https?:|mailto:|data:|\.\/$)/.test(url)) continue;
    if (url.startsWith('#')) assert(ids.includes(url.slice(1)), `${name}: missing anchor ${url}`);
    else await access(new URL(url, root));
  }
}
const context = { window: {} }; vm.createContext(context);
const content = await readFile(new URL('content.js', root), 'utf8');
assert(!/award|engineering excellence|LOTS/i.test(content));
vm.runInContext(content, context);
assert.equal(Object.keys(context.window.portfolioContent.cases).length, 3);
assert.equal(context.window.portfolioContent.skills.length, 9);
const { projects, publications, cases } = context.window.portfolioContent;
assert.equal(projects.length, 22);
assert.equal(publications.length, 4);
assert.equal(new Set(projects.map(project => project.id)).size, projects.length, 'Duplicate project IDs');
assert.equal(new Set(projects.map(project => project.title.toLowerCase())).size, projects.length, 'Duplicate projects');
for (const publication of publications) assert(projects.some(project => project.id === publication.project), 'Publication points to a missing project');
const index = await readFile(new URL('index.html', root), 'utf8');
for (const [, key] of index.matchAll(/data-case="([^"]+)"/g)) assert(cases[key], `Missing case study ${key}`);
const reachableCases = new Set([...index.matchAll(/data-case="([^"]+)"/g)].map(match => match[1]));
assert(Object.keys(cases).every(key => reachableCases.has(key)), 'Professional case studies must be reachable from the page');
assert.equal((index.match(/id="about"/g) || []).length, 1, 'About must appear once');
assert(index.indexOf('id="about"') < index.indexOf('id="experience"'), 'About must be the landing section');
assert(!/impact-strip|building useful AI|class="current-role"|class="hero-actions"/.test(index), 'Removed hero content remains');
for (const file of ['app.js', 'content.js', 'outside.js']) new vm.Script(await readFile(new URL(file, root), 'utf8'));
console.log('Passed: local links, anchors, unique IDs, excluded content, case-study data, and JavaScript syntax.');
