import { drawFrom, formatTime, matches } from './catalog.js';

const byId = id => document.getElementById(id);
const ui = Object.fromEntries([
  'theme', 'version', 'category', 'availability', 'timer', 'pool', 'result-version',
  'item-sprite', 'item-name', 'item-id', 'item-meta', 'clock-panel', 'clock', 'found',
  'draw', 'copy', 'feedback', 'clear', 'history', 'empty-history', 'announcement',
].map(id => [id, byId(id)]));
const formats = new Intl.NumberFormat('en');
let catalog;
let pool = [];
let result;
let entries = [];
let interval;
let startedAt;
let copyAttempt = 0;
const iconSheet = new URL('../assets/items.webp', import.meta.url);

function applyTheme(light) {
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  ui.theme.setAttribute('aria-pressed', String(light));
}

try {
  applyTheme(localStorage.getItem('mig-theme') === 'light');
} catch {
  applyTheme(false);
}

ui.theme.addEventListener('click', () => {
  const light = ui.theme.getAttribute('aria-pressed') !== 'true';
  applyTheme(light);
  try {
    localStorage.setItem('mig-theme', light ? 'light' : 'dark');
  } catch {
    // The theme still works when storage is disabled.
  }
});

function announce(message) {
  ui.announcement.textContent = message;
}

function feedback(message) {
  ui.feedback.hidden = !message;
  ui.feedback.textContent = message;
}

function sprite(element, icon, scale) {
  element.textContent = icon < 0 ? '?' : '';
  element.style.backgroundImage = icon < 0 ? '' : `url("${iconSheet}")`;
  element.style.backgroundSize = `${512 * scale}px auto`;
  element.style.backgroundPosition = `${-(icon % 32) * 16 * scale}px ${-Math.floor(icon / 32) * 16 * scale}px`;
}

function renderHistory() {
  const rows = entries.map(({ item, version, time }) => {
    const row = document.createElement('li');
    const icon = document.createElement('span');
    icon.className = 'sprite';
    icon.setAttribute('aria-hidden', 'true');
    sprite(icon, item[3], 1);
    const name = document.createElement('strong');
    name.textContent = item[1];
    const details = document.createElement('span');
    details.textContent = time ? `Java ${version} · ${time}` : `Java ${version}`;
    row.append(icon, name, details);
    return row;
  });
  ui.history.replaceChildren(...rows);
  ui.history.hidden = !rows.length;
  ui['empty-history'].hidden = Boolean(rows.length);
  ui.clear.disabled = !rows.length;
}

function stopTimer() {
  clearInterval(interval);
  startedAt = undefined;
  ui.found.disabled = true;
}

function draw() {
  const item = drawFrom(pool, result?.item[0]);
  if (!item) return;
  const [id, name, flags, icon] = item;
  const version = catalog.versions[Number(ui.version.value)];
  stopTimer();
  copyAttempt++;
  feedback('');
  result = { item, version };
  entries = [result, ...entries].slice(0, 5);
  renderHistory();

  ui['result-version'].textContent = `Java ${version}`;
  ui['result-version'].hidden = false;
  ui['item-name'].textContent = name;
  ui['item-id'].textContent = `minecraft:${id}`;
  const type = flags & 1 ? 'Block' : 'Item';
  const availability = flags & 2 ? 'Obtainable in Survival' : 'Unavailable in Survival';
  ui['item-meta'].textContent = `${type} · ${availability}`;
  ui['item-meta'].hidden = false;
  sprite(ui['item-sprite'], icon, 4);
  ui.copy.disabled = false;
  ui['clock-panel'].hidden = !ui.timer.checked;

  if (ui.timer.checked) {
    startedAt = performance.now();
    ui.clock.textContent = '00:00';
    ui.found.disabled = false;
    interval = setInterval(() => {
      const current = formatTime(performance.now() - startedAt);
      if (ui.clock.textContent !== current) ui.clock.textContent = current;
    }, 250);
  }
  announce(`Drawn: ${name}. ${availability}.${ui.timer.checked ? ' Timer started.' : ''}`);
}

function updatePool() {
  pool = catalog.items.filter(item => matches(item, Number(ui.version.value), ui.category.value, ui.availability.value));
  const count = pool.length;
  ui.pool.textContent = `${formats.format(count)} ${count === 1 ? 'match' : 'matches'} in pool`;
  ui.draw.disabled = count === 0;
  return count;
}

function changeFilters() {
  const count = updatePool();
  announce(count ? ui.pool.textContent : 'No matches. Change a draw setting to continue.');
}

async function loadCatalog() {
  ui['item-name'].textContent = 'Loading catalog…';
  feedback('');
  ui.draw.disabled = true;
  try {
    const response = await fetch(new URL('../assets/catalog.json', import.meta.url));
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    catalog = await response.json();
    catalog.versions.forEach((version, index) => {
      const preview = version.includes('-');
      const latest = !preview && !catalog.versions.slice(0, index).some(value => !value.includes('-'));
      const label = version + (latest ? ' · Latest stable' : preview ? ' · Preview' : '');
      ui.version.add(new Option(label, index, latest, latest));
    });
    for (const element of [ui.version, ui.category, ui.availability, ui.timer]) element.disabled = false;
    updatePool();
    draw();
  } catch (error) {
    console.error('Unable to load Minecraft catalog', error);
    catalog = undefined;
    ui['item-name'].textContent = 'Catalog unavailable';
    feedback('Check your connection, then try to load the catalog again.');
    ui.draw.lastChild.textContent = ' Retry loading';
    ui.draw.disabled = false;
  }
}

for (const element of [ui.version, ui.category, ui.availability]) {
  element.addEventListener('change', changeFilters);
}

ui.timer.addEventListener('change', () => {
  if (ui.timer.checked) return;
  stopTimer();
  ui['clock-panel'].hidden = true;
});
ui.draw.addEventListener('click', () => {
  if (catalog) draw();
  else {
    ui.draw.lastChild.textContent = ' Draw an item';
    loadCatalog();
  }
});
ui.found.addEventListener('click', () => {
  if (startedAt === undefined) return;
  const time = formatTime(performance.now() - startedAt);
  stopTimer();
  result.time = time;
  ui.clock.textContent = time;
  renderHistory();
  announce(`${result.item[1]} found in ${time}.`);
  ui.draw.focus();
});
ui.clear.addEventListener('click', () => {
  entries = [];
  renderHistory();
  announce('Draw history cleared.');
  ui.draw.focus();
});
ui.copy.addEventListener('click', async () => {
  const attempt = ++copyAttempt;
  const id = `minecraft:${result.item[0]}`;
  let message;
  try {
    await navigator.clipboard.writeText(id);
    message = `Copied ${id}.`;
  } catch {
    message = 'Clipboard unavailable. Select the item ID above to copy it manually.';
  }
  if (attempt === copyAttempt) {
    feedback(message);
    announce(message);
  }
});

loadCatalog();
