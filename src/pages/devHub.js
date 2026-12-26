// The project hub (dev.html, only in development): the menu down the left (data/devHub.js), and on
// the right the page picked, in a frame, or the document picked, as a page to read. What's open is in
// the address (#<id>), so the browser's back button and a reload keep it. The search box filters
// the menu. Only the page that's open runs: picking another unloads it (the owner's Mac is slow).
import { HUB_DOC_FILES, HUB_PLACES, HUB_SECTIONS, hubDoc } from '../data/devHub.js';

// The documents, as text, loaded when one is opened: the guide and README, and docs/.
const DOC_TEXT = import.meta.glob(['/docs/*.md', '/AGENTS.md', '/README.md'], { query: '?raw', import: 'default' });
const docs = [...HUB_DOC_FILES.map((f) => `/${f}`), ...Object.keys(DOC_TEXT).filter((p) => p.startsWith('/docs/')).sort()]
  .filter((p) => DOC_TEXT[p]).map(hubDoc);

const menu = document.getElementById('menu');
const view = document.getElementById('view');
const items = new Map(); // id -> { item, link, kind: 'page' | 'doc' }

// The menu: a folding group for each section; the levels' places in a group of their own, a fold
// for each level (closed at first: there are many).
function group(parent, title, open) {
  const box = document.createElement('details');
  box.open = open;
  box.innerHTML = `<summary>${title}</summary>`;
  parent.append(box);
  return box;
}
function entry(parent, item, kind) {
  const link = document.createElement('a');
  link.href = `#${item.id}`;
  link.textContent = item.label;
  if (item.about) link.title = item.about;
  parent.append(link);
  items.set(item.id, { item, link, kind });
}
for (const section of HUB_SECTIONS) {
  const box = group(menu, section.title, true);
  for (const item of section.items) entry(box, item, 'page');
}
const places = group(menu, 'Level places', false);
for (const level of HUB_PLACES) {
  const box = group(places, level.title, false);
  for (const item of level.items) entry(box, item, 'page');
}
const docBox = group(menu, 'Documents', true);
for (const doc of docs) entry(docBox, doc, 'doc');

// The welcome: what the hub is, and each section's pages as cards.
function welcome() {
  const cards = HUB_SECTIONS.map((s) => `<h2>${s.title}</h2><div class="cards">${s.items.map((i) => `<a href="#${i.id}"><strong>${i.label}</strong><span>${i.about}</span></a>`).join('')}</div>`).join('');
  const docCards = `<h2>Documents</h2><div class="cards">${docs.map((d) => `<a href="#${d.id}"><strong>${d.label}</strong><span>${d.path.slice(1)}</span></a>`).join('')}</div>`;
  view.innerHTML = `<div class="read"><article><h1>Project hub</h1>
    <p>Every page made to look at the game while it's built, the characters, a shortcut into every place in every level, and the project's documents. Pick one on the left. Only the page you open runs.</p>
    ${cards}${docCards}</article></div>`;
}

// A page, in a frame, with its name, what it's for, and a way to open it in a tab of its own.
function showPage(item) {
  view.innerHTML = `<div class="page-bar"><h1></h1><p></p><button type="button">Reload</button><a target="_blank" rel="noopener">Open in its own tab</a></div><iframe allow="autoplay; fullscreen"></iframe>`;
  view.querySelector('h1').textContent = item.label;
  view.querySelector('p').textContent = item.about ?? '';
  view.querySelector('a').href = item.url;
  const frame = view.querySelector('iframe');
  frame.src = item.url;
  view.querySelector('button').onclick = () => { frame.src = item.url; };
}

// A document, as a page to read: its Markdown made a page by marked, loaded only now, so the menu
// and the pages work even if it can't be (a dev server started before it was installed needs a
// restart). Without it, the document's plain text.
async function showDoc(doc) {
  view.innerHTML = '<div class="read"><article>Loading...</article></div>';
  const article = view.querySelector('article');
  const text = await DOC_TEXT[doc.path]();
  try {
    const { marked } = await import('marked');
    article.innerHTML = marked.parse(text);
  } catch {
    article.innerHTML = '<p><strong>Shown as plain text:</strong> restart the dev server (Ctrl+C, then npm run dev) to see it as a page.</p><pre></pre>';
    article.querySelector('pre').textContent = text;
  }
}

function open() {
  const id = decodeURIComponent(location.hash.slice(1));
  const found = items.get(id);
  for (const { link } of items.values()) link.classList.toggle('on', link === found?.link);
  if (!found) return welcome();
  // Its folds opened, so it's seen in the menu.
  for (let box = found.link.parentElement; box && box !== menu; box = box.parentElement) if (box.tagName === 'DETAILS') box.open = true;
  if (found.kind === 'doc') showDoc(found.item); else showPage(found.item);
}
window.addEventListener('hashchange', open);
open();

// The search: only the entries whose name (or what they're for) has the words, their folds open.
document.getElementById('search').addEventListener('input', (e) => {
  const words = e.target.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  for (const { item, link } of items.values()) {
    const text = `${item.label} ${item.about ?? ''} ${item.path ?? ''}`.toLowerCase();
    link.classList.toggle('hidden', !words.every((w) => text.includes(w)));
  }
  for (const box of menu.querySelectorAll('details')) {
    const any = [...box.querySelectorAll('a')].some((a) => !a.classList.contains('hidden'));
    box.classList.toggle('hidden', !any);
    if (words.length) box.open = any;
  }
});
