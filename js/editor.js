const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const T = JSON.parse(document.getElementById('kk-strings').textContent);
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, key) => (key in values ? values[key] : all));

const COMMANDS = [
  'say', 'ask', 'confirm', 'face', 'move', 'move_to', 'force_move', 'force_move_to', 'jump', 'approach', 'force_approach',
  'fade_out', 'fade_in', 'wait', 'wait_until', 'wait_steps', 'give_item', 'pickup', 'add_money', 'remove_money', 'show_balance',
  'hide_balance', 'battle', 'encounter', 'warp', 'warp_to', 'heal_party', 'heal', 'set_recovery_point', 'open_storage',
  'cutscene', 'play_animation', 'play_music', 'stop_music', 'restore_music', 'play_sound', 'play_jingle', 'cry', 'cry_of',
  'set_mode', 'launch_mode', 'name_entry', 'ask_name', 'set_gender', 'give_monster', 'give_egg', 'hatch', 'hatch_ready',
  'advance_eggs', 'breed', 'ranch_deposit', 'ranch_withdraw', 'ranch_take_egg', 'mark_seen', 'mark_owned', 'add_statistic',
  'print',
];
const NO_ARGUMENTS = new Set(['heal_party', 'open_storage', 'set_recovery_point', 'hide_balance']);
const DECLARATION = new Set(['var', 'const', 'func', 'class_name', 'self', 'true', 'false', 'null', 'and', 'or', 'not', 'is']);
const FLOW = new Set(['if', 'elif', 'else', 'match', 'for', 'in', 'while', 'break', 'continue', 'pass', 'return', 'enum', 'start', 'together', 'sequence']);
const KEYWORDS = ['func', 'var', 'const', ...FLOW];
const VARIABLES = ['got_map', 'crossed_bridge', 'met_ranger', 'river_clean'];
const ACTOR_NAMES = ['player', 'fisher'];

const SAY_MAP = `"${T.sayTakeMap}"`;
const SCRIPT = ['func _interact():', '    face($player)', '    if game.got_map:', `        say("${T.sayLuck}")`, '    else:',
  `        say(${SAY_MAP})`, '        game.got_map = true', '    move(LEFT, 2)', '    wait(0.5)'].join('\n');
const COMMITTED = SCRIPT.replace(SAY_MAP, `"${T.sayTakeMapOld}"`).replace('move(LEFT, 2)', 'move(LEFT, 1)');

function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }

function highlight(line) {
  const out = [];
  const re = /("[^"]*"?|'[^']*'?)|(#.*$)|(\b\d+(?:\.\d+)?\b)|(\$\w*)|(@\w*)|([A-Za-z_]\w*)|(\s+)|([^\w\s"'#$@]+)/g;
  let m;
  while ((m = re.exec(line))) {
    const [all, string, comment, number, actor, annotation, word, space] = m;
    let cls = 'y';
    if (string) cls = 's';
    else if (comment) cls = 'c';
    else if (number) cls = 'n';
    else if (actor) cls = 'r';
    else if (annotation) cls = 'a';
    else if (space) cls = '';
    else if (word) {
      if (DECLARATION.has(word)) cls = 'k';
      else if (FLOW.has(word)) cls = 'f';
      else if (line[m.index + word.length] === '(') cls = 'fn';
      else cls = line[m.index - 1] === '.' ? 'm' : '';
    }
    out.push(cls ? `<span class="${cls}">${esc(all)}</span>` : esc(all));
  }
  return out.join('');
}

function suggestionsFor(line) {
  const code = line.replace(/"[^"]*"|'[^']*'/g, '');
  if (/["'#]/.test(code)) return null;
  const actor = code.match(/\$(\w*)$/);
  if (actor) return { word: actor[1], list: ACTOR_NAMES, kind: 'actor' };
  const variable = code.match(/\bgame\.(\w*)$/);
  if (variable) return { word: variable[1], list: VARIABLES, kind: 'variable' };
  const start = code.match(/^\s*([A-Za-z_]\w*)$/);
  return start && { word: start[1], list: [...COMMANDS, ...KEYWORDS], kind: '' };
}

function diffLines(a, b) {
  const n = a.length;
  const m = b.length;
  const t = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const ops = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { ops.push([' ', a[i], i, j]); i++; j++; }
    else if (i < n && (j === m || t[i + 1][j] >= t[i][j + 1])) { ops.push(['-', a[i], i, j]); i++; }
    else { ops.push(['+', b[j], i, j]); j++; }
  }
  return ops;
}

function renderDiff(el, base, text) {
  const ops = diffLines(base.split('\n'), text.split('\n'));
  const changed = ops.map((o, k) => (o[0] !== ' ' ? k : -1)).filter((k) => k >= 0);
  const head = '<span class="meta">$ git diff ranger.kps</span>';
  if (!changed.length) { el.innerHTML = `${head}\n<span class="dim">${esc(T.noChanges)}</span>`; return; }
  const from = Math.max(0, changed[0] - 1);
  const to = Math.min(ops.length - 1, changed[changed.length - 1] + 1);
  const part = ops.slice(from, to + 1);
  const oldCount = part.filter((o) => o[0] !== '+').length;
  const newCount = part.filter((o) => o[0] !== '-').length;
  const lines = [head, `<span class="meta">@@ -${part[0][2] + 1},${oldCount} +${part[0][3] + 1},${newCount} @@</span>`];
  for (const [op, line] of part) {
    const cls = op === '+' ? 'add' : op === '-' ? 'del' : '';
    lines.push(cls ? `<span class="${cls}">${op}${esc(line)}</span>` : ` ${esc(line)}`);
  }
  el.innerHTML = lines.join('\n');
}

function makeScript(root, onChange) {
  const area = root.querySelector('textarea');
  const pre = root.querySelector('[data-code]');
  const pop = root.querySelector('[data-pop]');
  const measure = document.createElement('span');
  measure.textContent = 'mmmmmmmmmm';
  measure.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:inherit';
  pre.appendChild(measure);
  let items = [];
  let pick = 0;
  let anchor = 0;

  function paint() {
    const lines = area.value.split('\n');
    const cur = area.value.slice(0, area.selectionStart).split('\n').length - 1;
    pre.innerHTML = lines.map((l, k) => `<span${k === cur && document.activeElement === area ? ' class="is-cur"' : ''}>${highlight(l) || ' '}</span>`).join('');
    pre.appendChild(measure);
  }
  function close() { items = []; pop.hidden = true; }
  function suggest() {
    const pos = area.selectionStart;
    const before = area.value.slice(0, pos);
    const line = before.slice(before.lastIndexOf('\n') + 1);
    const found = suggestionsFor(line);
    if (!found) return close();
    const { word, list, kind } = found;
    items = list.filter((c) => c.startsWith(word) && c !== word).slice(0, 6);
    if (!items.length) return close();
    pick = 0;
    anchor = pos - word.length;
    const row = before.split('\n').length - 1;
    const ch = measure.getBoundingClientRect().width / 10;
    const lh = parseFloat(getComputedStyle(area).lineHeight) || 20;
    const pad = parseFloat(getComputedStyle(area).paddingLeft) || 44;
    const labels = { actor: T.suggestActor, variable: T.suggestVariable };
    pop.innerHTML = items.map((c, k) => `<span role="option" aria-selected="${k === pick}" class="${k === pick ? 'is-on' : ''}"><i class="${kind ? 'is-value' : ''}"></i>${c}<small>${esc(labels[kind] || (KEYWORDS.includes(c) ? T.suggestKeyword : T.suggestCommand))}</small></span>`).join('');
    pop.hidden = false;
    const left = pad + (line.length - word.length) * ch - area.scrollLeft;
    pop.style.left = `${Math.max(0, Math.min(left, root.clientWidth - pop.offsetWidth - 4))}px`;
    let top = 6 + (row + 1) * lh - area.scrollTop;
    if (top + pop.offsetHeight > root.clientHeight) top = Math.max(0, top - lh - pop.offsetHeight);
    pop.style.top = `${top}px`;
  }
  function accept() {
    if (!items.length) return false;
    const word = items[pick];
    const pos = area.selectionStart;
    const called = COMMANDS.includes(word) && area.value[pos] !== '(';
    area.setRangeText(called ? `${word}()` : word, anchor, pos, 'end');
    if (called && !NO_ARGUMENTS.has(word)) area.selectionStart = area.selectionEnd = area.selectionEnd - 1;
    close();
    update();
    return true;
  }
  function update() { paint(); onChange(area.value); }
  area.addEventListener('input', () => { update(); suggest(); });
  area.addEventListener('beforeinput', (e) => {
    if (e.inputType !== 'insertLineBreak' && e.inputType !== 'insertParagraph') return;
    e.preventDefault();
    const line = area.value.slice(0, area.selectionStart).split('\n').pop();
    const indent = line.match(/^\s*/)[0] + (/:\s*$/.test(line) ? '    ' : '');
    area.setRangeText(`\n${indent}`, area.selectionStart, area.selectionEnd, 'end');
    close();
    update();
  });
  area.addEventListener('keydown', (e) => {
    if (pop.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      pick = (pick + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length;
      [...pop.children].forEach((c, k) => { c.className = k === pick ? 'is-on' : ''; c.setAttribute('aria-selected', String(k === pick)); });
    } else if (e.key === 'Tab' || e.key === 'Enter') { if (accept()) e.preventDefault(); }
    else if (e.key === 'Escape') { close(); e.preventDefault(); }
  });
  pop.addEventListener('pointerdown', (e) => {
    const k = [...pop.children].indexOf(e.target.closest('span[role="option"]'));
    if (k >= 0) { pick = k; e.preventDefault(); accept(); area.focus(); }
  });
  ['click', 'keyup', 'focus', 'blur'].forEach((t) => area.addEventListener(t, paint));
  area.addEventListener('blur', () => setTimeout(close, 100));
  area.addEventListener('scroll', () => { pre.scrollTop = area.scrollTop; pre.scrollLeft = area.scrollLeft; });
  area.value = SCRIPT;
  update();

  return {
    toEnd() { area.selectionStart = area.selectionEnd = area.value.length; },
    async type(text, wait) {
      for (const ch of text) {
        if (!(await wait(110))) return false;
        area.setRangeText(ch, area.selectionStart, area.selectionEnd, 'end');
        update();
        suggest();
      }
      return true;
    },
    accept() { const ok = accept(); return ok; },
    reset() { area.value = SCRIPT; close(); update(); },
    refresh() { update(); },
    replace(from, to) { area.value = area.value.replace(from, to); close(); update(); },
  };
}

const TILE = { grass: 0, grass2: 1, flowers: 2, dirt: 3, treeO: 4, treeG: 5, treeO2: 6, treeG2: 7, treeO3: 8, treeG3: 9, bush: 10,
  shroom: 11, sprout: 12, roofL: 13, roofM: 14, roofR: 15, eaveL: 16, eaveM: 17, eaveR: 18, window: 19, door: 20,
  railL: 21, railM: 22, railR: 23, sign: 24 };
const MW = 26;
const MH = 12;
const RIVER = [13, 14];
const ROAD = 6;

function buildLayers() {
  const grid = () => Array.from({ length: MH }, () => new Array(MW).fill(-1));
  const ground = grid();
  const path = grid();
  const river = grid();
  const bridge = grid();
  const trees = grid();
  const house = grid();
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const r = (x * 7 + y * 13) % 23;
    ground[y][x] = r === 0 ? TILE.flowers : r % 5 === 0 ? TILE.grass2 : TILE.grass;
  }
  for (let x = 0; x < MW; x++) if (!RIVER.includes(x)) path[ROAD][x] = TILE.dirt;
  path[5][7] = TILE.dirt;
  for (let y = 0; y < MH; y++) for (const x of RIVER) river[y][x] = 1;
  for (const x of RIVER) {
    bridge[ROAD][x] = TILE.dirt;
    bridge[ROAD - 1][x] = x === RIVER[0] ? TILE.railL : TILE.railR;
    bridge[ROAD + 1][x] = x === RIVER[0] ? TILE.railL : TILE.railR;
  }
  const blocked = (x, y) => x < 1 || x > MW - 2 || y < 0 || y > MH - 1 || RIVER.includes(x) || y === ROAD
    || (x === 7 && y === 5) || (x >= 5 && x <= 9 && y >= 1 && y <= 5) || trees[y][x] >= 0;
  for (let y = 1; y < MH; y++) for (let x = 1; x < MW - 1; x++) {
    const edge = y <= 2 || y >= MH - 2 || x >= 18 || x <= 1;
    const clearing = x >= 2 && x <= 11 && y >= 3 && y <= 9;
    const h = (x * 31 + y * 17) % 9;
    const kind = (x * 5 + y * 3) % 6;
    if ((edge && h < 5) || (!clearing && !edge && h < 2)) {
      if (kind < 4 && !blocked(x, y) && !blocked(x, y - 1)) {
        const orange = kind % 2 === 1;
        trees[y - 1][x] = orange ? TILE.treeO : TILE.treeG;
        trees[y][x] = orange ? TILE.treeO2 : TILE.treeG2;
      } else if (!blocked(x, y)) trees[y][x] = kind === 4 ? TILE.treeG3 : kind === 5 ? TILE.bush : TILE.treeO3;
    } else if (clearing && h === 0 && (x > 7 || y > 7) && !blocked(x, y)) trees[y][x] = (x + y) % 2 ? TILE.shroom : TILE.sprout;
  }
  [[TILE.roofL, TILE.roofM, TILE.roofR], [TILE.eaveL, TILE.eaveM, TILE.eaveR], [TILE.window, TILE.door, TILE.window]]
    .forEach((row, dy) => row.forEach((t, dx) => { house[2 + dy][6 + dx] = t; }));
  trees[5][9] = TILE.sign;
  return [
    { name: 'Ground', h: 0, z: 0, vis: true, col: false, cells: ground },
    { name: 'Path', h: 0, z: 1, vis: true, col: false, cells: path },
    { name: 'River', h: 0, z: 2, vis: true, col: false, cells: river, water: true },
    { name: 'Bridge', h: 1, z: 3, vis: true, col: false, cells: bridge },
    { name: 'Trees', h: 0, z: 4, vis: true, col: false, cells: trees },
    { name: 'House', h: 0, z: 5, vis: true, col: true, cells: house },
  ];
}

const ACTORS = [{ name: 'Ranger', x: 10, y: ROAD }, { name: 'Fisher', x: 12, y: 9 }];

function makeMap(root) {
  const view = root.querySelector('[data-view]');
  const canvas = view.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const tiles = new Image();
  const layers = buildLayers();
  const rows = root.querySelector('[data-layers]');
  const scale = 2;

  rows.innerHTML = layers.map((l, k) => `
    <div class="kk-layer" data-k="${k}">
      <button type="button" class="kk-eye" aria-pressed="${l.vis}" aria-label="${esc(fill(T.showLayer, { layer: l.name }))}"></button>
      <span class="kk-layer__name">${l.name}</span>
      <span class="gd-muted kk-h">h</span>
      <span class="kk-step"><button type="button" data-dh="-1" aria-label="${esc(fill(T.lowerLayer, { layer: l.name }))}">−</button><output>${l.h}</output><button type="button" data-dh="1" aria-label="${esc(fill(T.raiseLayer, { layer: l.name }))}">+</button></span>
      <span class="gd-muted kk-z">z ${l.z}</span>
      <button type="button" class="kk-switch" role="switch" aria-checked="${l.col}" aria-label="${esc(fill(T.layerCollision, { layer: l.name }))}"><span class="kk-switch__label">${esc(T.collision)}</span></button>
    </div>`).join('');

  function sync() {
    rows.querySelectorAll('.kk-layer').forEach((row) => {
      const l = layers[row.dataset.k];
      row.querySelector('.kk-eye').setAttribute('aria-pressed', String(l.vis));
      row.querySelector('output').textContent = l.h;
      row.querySelector('.kk-switch').setAttribute('aria-checked', String(l.col));
      row.classList.toggle('is-hidden', !l.vis);
    });
    draw();
  }

  function draw() {
    const w = view.clientWidth;
    const h = view.clientHeight;
    if (!w || !h || !tiles.naturalWidth) return;
    const cols = Math.min(MW, Math.floor(w / (16 * scale)));
    const rowsN = Math.min(MH, Math.floor(h / (16 * scale)));
    canvas.width = cols * 16;
    canvas.height = rowsN * 16;
    canvas.style.width = `${cols * 16 * scale}px`;
    canvas.style.height = `${rowsN * 16 * scale}px`;
    canvas.style.left = `${Math.floor((w - cols * 16 * scale) / 2)}px`;
    canvas.style.top = `${Math.floor((h - rowsN * 16 * scale) / 2)}px`;
    const camX = Math.max(0, Math.min(MW - cols, Math.round(RIVER[0] + 1 - cols / 2)));
    const camY = Math.max(0, Math.min(MH - rowsN, Math.round(ROAD + 0.5 - rowsN / 2)));
    ctx.fillStyle = '#3a3f44';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const cell = (x, y) => [(x - camX) * 16, (y - camY) * 16];
    for (const l of layers) {
      if (!l.vis) continue;
      for (let y = camY; y < camY + rowsN; y++) for (let x = camX; x < Math.min(MW, camX + cols); x++) {
        const t = l.cells[y][x];
        if (t < 0) continue;
        const [px, py] = cell(x, y);
        if (l.water) {
          ctx.fillStyle = '#4fa0d8';
          ctx.fillRect(px, py, 16, 16);
          ctx.fillStyle = '#7cc0ea';
          ctx.fillRect(px + ((x * 5 + y * 3) % 10), py + 4 + ((x + y) % 3) * 4, 4, 1);
          continue;
        }
        if ((t === TILE.treeO || t === TILE.treeG) && y + 1 >= camY + rowsN) continue;
        if ((t === TILE.treeO2 || t === TILE.treeG2) && y - 1 < camY) continue;
        if (l.h > 0) {
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.fillRect(px + l.h, py + 2 * l.h, 16, 16);
        }
        ctx.drawImage(tiles, t * 16, 0, 16, 16, px, py - (l.h > 0 ? l.h : 0), 16, 16);
      }
    }
    for (const a of ACTORS) {
      const [px, py] = cell(a.x, a.y);
      ctx.fillStyle = '#0e2a30';
      ctx.fillRect(px + 2, py + 2, 12, 12);
      ctx.fillStyle = '#ff6b4a';
      ctx.fillRect(px + 3, py + 3, 10, 10);
      ctx.fillStyle = '#f5efe3';
      ctx.fillRect(px + 6, py + 6, 4, 4);
    }
    for (const l of layers) {
      if (!l.vis || !l.col) continue;
      for (let y = camY; y < camY + rowsN; y++) for (let x = camX; x < Math.min(MW, camX + cols); x++) {
        if (l.cells[y][x] < 0) continue;
        if (l.water && layers[3].vis && layers[3].h === 0 && layers[3].cells[y][x] >= 0) continue;
        const [px, py] = cell(x, y);
        ctx.fillStyle = 'rgba(255,107,74,0.28)';
        ctx.fillRect(px, py, 16, 16);
        ctx.fillStyle = 'rgba(255,107,74,0.9)';
        ctx.fillRect(px, py, 16, 1);
        ctx.fillRect(px, py, 1, 16);
      }
    }
  }

  rows.addEventListener('click', (e) => {
    const row = e.target.closest('.kk-layer');
    if (!row) return;
    const l = layers[row.dataset.k];
    if (e.target.closest('.kk-eye')) l.vis = !l.vis;
    else if (e.target.closest('.kk-switch')) l.col = !l.col;
    else if (e.target.closest('[data-dh]')) l.h = Math.max(0, Math.min(4, l.h + Number(e.target.closest('[data-dh]').dataset.dh)));
    else return;
    sync();
  });
  new ResizeObserver(draw).observe(view);
  tiles.onload = sync;
  tiles.src = root.dataset.tiles;

  return {
    set(name, key, value) { const l = layers.find((x) => x.name === name); l[key] = value; sync(); },
    reset() { const fresh = buildLayers(); layers.forEach((l, k) => { l.vis = fresh[k].vis; l.col = fresh[k].col; l.h = fresh[k].h; }); sync(); },
  };
}

function tabs(root) {
  root.querySelectorAll('[role="tablist"]').forEach((list) => {
    const btns = [...list.querySelectorAll('[role="tab"]')];
    const show = (b, focus) => {
      btns.forEach((x) => {
        const on = x === b;
        x.setAttribute('aria-selected', String(on));
        x.tabIndex = on ? 0 : -1;
        document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) b.focus();
      root.dispatchEvent(new CustomEvent('kk-tab', { detail: b.getAttribute('aria-controls') }));
    };
    list.addEventListener('click', (e) => { const b = e.target.closest('[role="tab"]'); if (b) show(b); });
    list.addEventListener('keydown', (e) => {
      const k = btns.indexOf(document.activeElement);
      if (k < 0 || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      show(btns[(k + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length], true);
    }, true);
    list.kkShow = (id) => show(btns.find((b) => b.getAttribute('aria-controls') === id));
  });
}

function demo(root, steps, onStop) {
  const btn = root.querySelector('[data-demo]');
  let stopped = reduce.matches;
  let paused = false;
  let visible = false;
  if (stopped) { if (btn) btn.hidden = true; return; }
  const stop = (e) => {
    if (e && btn && btn.contains(e.target)) return;
    if (stopped) return;
    stopped = true;
    if (btn) btn.hidden = true;
    if (onStop) onStop();
  };
  ['pointerdown', 'keydown'].forEach((t) => root.addEventListener(t, stop, true));
  btn.addEventListener('click', () => {
    paused = !paused;
    btn.setAttribute('aria-pressed', String(paused));
    btn.textContent = paused ? T.play : T.pause;
  });
  new IntersectionObserver((en) => { visible = en[0].isIntersecting; }).observe(root);
  const wait = (ms) => new Promise((res) => {
    let left = ms;
    const t = setInterval(() => {
      if (stopped) { clearInterval(t); res(false); return; }
      if (paused || !visible) return;
      left -= 50;
      if (left <= 0) { clearInterval(t); res(true); }
    }, 50);
  });
  (async () => {
    while (!stopped) {
      for (const step of steps) {
        if (!(await wait(step[0]))) return;
        if ((await step[1](wait)) === false) return;
      }
    }
  })();
}

function heroEditor(root) {
  tabs(root);
  const diff = document.querySelector('[data-diff]');
  let busy = false;
  const show = (text) => { if (diff && !busy) renderDiff(diff, COMMITTED, text); };
  const script = makeScript(root.querySelector('[data-script]'), show);
  const map = makeMap(root);
  const dock = root.querySelector('[data-dock-tabs]');
  const typeFade = async (wait) => {
    busy = true;
    script.toEnd();
    if (!(await script.type('\n    fade_o', wait))) return false;
    if (!(await wait(800))) return false;
    script.accept();
    if (!(await script.type('1', wait))) return false;
    busy = false;
    script.refresh();
    return true;
  };
  demo(root, [
    [1200, () => { dock.kkShow('kk-map'); map.set('Bridge', 'vis', false); }],
    [1400, () => map.set('Bridge', 'vis', true)],
    [1400, () => map.set('River', 'col', true)],
    [1400, () => map.set('Bridge', 'h', 0)],
    [1400, () => map.set('Bridge', 'h', 1)],
    [1200, () => map.reset()],
    [900, () => dock.kkShow('kk-insp')],
    [600, typeFade],
    [1200, () => script.replace(SAY_MAP, `"${T.sayTakeMapNew}"`)],
    [2600, () => script.reset()],
  ], () => { if (busy) { busy = false; script.reset(); } });
}

const SPECIES = [
  { name: 'Pebblit', type: 'Rock', pack: 'core', rate: 190 },
  { name: 'Zephling', type: 'Flying', pack: 'core', rate: 120 },
  { name: 'Mossbun', type: 'Grass', pack: 'core', rate: 150 },
  { name: 'Quillet', type: 'Normal', pack: 'core', rate: 160 },
  { name: 'Sproutling', type: 'Grass', pack: 'my_game', rate: 45, evo: 'Thornback' },
  { name: 'Thornback', type: 'Grass', pack: 'my_game', rate: 45 },
  { name: 'Cindercub', type: 'Fire', pack: 'my_game', rate: 45 },
  { name: 'Ripplet', type: 'Water', pack: 'my_game', rate: 45 },
  { name: 'Burrowmole', type: 'Ground', pack: 'underground', rate: 120, evo: 'Drillmole' },
  { name: 'Drillmole', type: 'Ground', pack: 'underground', rate: 60 },
  { name: 'Quartzel', type: 'Rock', pack: 'underground', rate: 45 },
];

function packsAndDatabase(root) {
  const list = root.querySelector('[data-species]');
  const form = root.querySelector('[data-form]');
  const count = root.querySelector('[data-count]');
  const active = new Set(['core', 'my_game', 'underground']);
  let selected = 'Sproutling';
  function render() {
    const shown = SPECIES.filter((s) => active.has(s.pack)).sort((a, b) => a.name.localeCompare(b.name));
    if (!shown.some((s) => s.name === selected)) selected = shown[0] ? shown[0].name : '';
    list.innerHTML = shown.map((s) => `<button type="button" class="kk-sp${s.name === selected ? ' is-on' : ''}" aria-pressed="${s.name === selected}"><span>${s.name}</span><span class="gd-muted">${s.type}</span><span class="gd-dim kk-sp__pack"><span>[</span>${s.pack}]</span></button>`).join('');
    const s = SPECIES.find((x) => x.name === selected);
    count.textContent = fill(T.speciesCount, { count: shown.length });
    form.innerHTML = s ? `<span>${esc(T.fieldName)}</span><span class="gd-field">${s.name}</span><span>${esc(T.fieldType)}</span><span class="gd-field">${s.type}</span><span>${esc(T.fieldCaptureRate)}</span><span class="gd-field">${s.rate}</span><span>${esc(T.fieldEvolvesInto)}</span><span class="gd-field${s.evo ? '' : ' gd-field--ph'}">${esc(s.evo || T.none)}</span><span>${esc(T.fieldPack)}</span><span class="gd-field">${s.pack}</span>` : '';
  }
  root.querySelectorAll('[data-pack]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.pack;
    if (active.has(id)) active.delete(id); else active.add(id);
    b.setAttribute('aria-checked', String(active.has(id)));
    render();
  }));
  list.addEventListener('click', (e) => {
    const b = e.target.closest('.kk-sp');
    if (!b) return;
    selected = b.querySelector('span').textContent;
    render();
  });
  render();
  const toggle = (id, on) => { const b = root.querySelector(`[data-pack="${id}"]`); if (active.has(id) !== on) b.click(); };
  const pick = (name) => { selected = name; render(); };
  demo(root, [
    [1800, () => pick('Burrowmole')],
    [1800, () => toggle('underground', false)],
    [2000, () => pick('Cindercub')],
    [1800, () => toggle('underground', true)],
    [1200, () => pick('Quartzel')],
    [2200, () => pick('Sproutling')],
  ]);
}

document.querySelectorAll('[data-kk-editor]').forEach(heroEditor);
document.querySelectorAll('[data-kk-packs]').forEach(packsAndDatabase);
