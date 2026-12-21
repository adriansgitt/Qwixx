(() => {
  'use strict';

  const STORAGE_KEY = 'qwixx-scorecard-v1';
  const CELLS = 11;            // Zahlen pro Reihe
  const MIN_FOR_LAST = 5;      // Kreuze nötig, bevor die letzte Zahl angekreuzt werden darf
  const MAX_PENALTIES = 4;
  const PENALTY_POINTS = 5;
  const ROWS_TO_END = 2;       // geschlossene Reihen bis Spielende

  const asc = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const ROWS = [
    { key: 'red',    name: 'Rot',  nums: asc },
    { key: 'yellow', name: 'Gelb', nums: asc },
    { key: 'green',  name: 'Grün', nums: [...asc].reverse() },
    { key: 'blue',   name: 'Blau', nums: [...asc].reverse() },
  ];

  const LOCK_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17 9V7a5 5 0 0 0-9.9-1h2.1A3 3 0 0 1 15 7v2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2h-1zm-5 4a2 2 0 0 1 1 3.7V19h-2v-2.3A2 2 0 0 1 12 13z"/></svg>';

  // ---------- Zustand ----------

  const freshState = () => ({
    rows: ROWS.map(() => ({ marks: Array(CELLS).fill(false), locked: false, closedByOther: false })),
    penalties: 0,
  });

  const clone = (s) => JSON.parse(JSON.stringify(s));

  const isValidState = (s) =>
    !!s && Array.isArray(s.rows) && s.rows.length === ROWS.length &&
    s.rows.every((r) => Array.isArray(r.marks) && r.marks.length === CELLS) &&
    Number.isInteger(s.penalties) && s.penalties >= 0 && s.penalties <= MAX_PENALTIES;

  let state = freshState();
  let history = [];

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && isValidState(saved.state)) {
      state = saved.state;
      history = Array.isArray(saved.history) ? saved.history.filter(isValidState) : [];
    }
  } catch { /* defekte Daten ignorieren */ }

  const save = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ state, history: history.slice(-300) }));
    } catch { /* z. B. privater Modus */ }
  };

  const commit = (mutate) => {
    history.push(clone(state));
    mutate(state);
    save();
    render();
  };

  // ---------- Regeln ----------

  const triangle = (n) => (n * (n + 1)) / 2;

  const rowInfo = (r) => ({
    last: r.marks.lastIndexOf(true),
    count: r.marks.filter(Boolean).length + (r.locked ? 1 : 0),
    closed: r.locked || r.closedByOther,
  });

  const gameStatus = (s) => {
    if (s.penalties >= MAX_PENALTIES) return { over: true, reason: '4 Fehlwürfe' };
    const closed = s.rows.filter((r) => r.locked || r.closedByOther).length;
    if (closed >= ROWS_TO_END) return { over: true, reason: 'zwei Reihen sind geschlossen' };
    return { over: false };
  };

  const scores = (s) => {
    const rows = s.rows.map((r) => triangle(rowInfo(r).count));
    const penalty = s.penalties * PENALTY_POINTS;
    return { rows, penalty, total: rows.reduce((a, b) => a + b, 0) - penalty };
  };

  // ---------- Aktionen ----------

  function onCell(ri, ci) {
    const def = ROWS[ri];
    const r = state.rows[ri];
    const info = rowInfo(r);
    const num = def.nums[ci];

    if (gameStatus(state).over) return toast('Das Spiel ist beendet.');
    if (r.marks[ci]) return toast('Bereits angekreuzt. Vertippt? Nutze „Rückgängig“.');
    if (info.closed) return toast(`Die ${def.name.toLowerCase()}e Reihe ist geschlossen.`);
    if (ci < info.last) return toast('Nur Zahlen rechts vom letzten Kreuz sind erlaubt.');
    if (ci === CELLS - 1 && info.count < MIN_FOR_LAST) {
      return toast(`Die ${num} darfst du erst ab ${MIN_FOR_LAST} Kreuzen in dieser Reihe ankreuzen (aktuell ${info.count}).`);
    }

    commit((s) => {
      s.rows[ri].marks[ci] = true;
      if (ci === CELLS - 1) s.rows[ri].locked = true;
    });

    if (ci === CELLS - 1) toast(`${def.name} geschlossen! Das Schloss zählt als zusätzliches Kreuz.`);
  }

  function onLock(ri) {
    const def = ROWS[ri];
    const r = state.rows[ri];

    if (r.locked) return toast(`Du hast ${def.name} geschlossen.`);
    if (r.closedByOther) return toast(`${def.name} wurde bereits von einem Mitspieler geschlossen.`);
    if (gameStatus(state).over) return toast('Das Spiel ist beendet.');

    const ok = confirm(
      `Hat ein Mitspieler die Reihe ${def.name} geschlossen?\n\n` +
      'Du kannst darin danach nichts mehr ankreuzen. Deine bisherigen Kreuze zählen weiter.'
    );
    if (ok) commit((s) => { s.rows[ri].closedByOther = true; });
  }

  function onPenalty(pi) {
    if (pi < state.penalties) return toast('Fehlwurf bereits eingetragen. Vertippt? Nutze „Rückgängig“.');
    if (gameStatus(state).over) return toast('Das Spiel ist beendet.');
    commit((s) => { s.penalties += 1; });
  }

  function undo() {
    if (!history.length) return;
    state = history.pop();
    save();
    render();
  }

  function newGame() {
    if (!confirm('Neues Spiel starten? Der aktuelle Zettel wird geleert.')) return;
    state = freshState();
    history = [];
    save();
    render();
  }

  // ---------- Aufbau der Oberfläche ----------

  const $ = (id) => document.getElementById(id);
  const rowsEl = $('rows');
  const rowEls = [];
  const cellEls = [];
  const lockEls = [];
  const penEls = [];

  ROWS.forEach((def, ri) => {
    const row = document.createElement('div');
    row.className = `row ${def.key}`;

    const track = document.createElement('div');
    track.className = 'track';
    const cells = def.nums.map((num, ci) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cell';
      b.textContent = num;
      b.addEventListener('click', () => onCell(ri, ci));
      track.appendChild(b);
      return b;
    });

    const link = document.createElement('span');
    link.className = 'link';

    const lock = document.createElement('button');
    lock.type = 'button';
    lock.className = 'lock';
    lock.innerHTML = LOCK_SVG;
    lock.addEventListener('click', () => onLock(ri));

    row.append(track, link, lock);
    rowsEl.appendChild(row);
    rowEls.push(row);
    cellEls.push(cells);
    lockEls.push(lock);
  });

  for (let n = 1; n <= 12; n++) {
    const col = document.createElement('div');
    col.className = 'col';
    col.innerHTML = `<span>${n}x</span><span>${triangle(n)}</span>`;
    $('scale').appendChild(col);
  }

  for (let i = 0; i < MAX_PENALTIES; i++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pen';
    b.addEventListener('click', () => onPenalty(i));
    $('penalties').appendChild(b);
    penEls.push(b);
  }

  $('btn-undo').addEventListener('click', undo);
  $('btn-new').addEventListener('click', newGame);
  $('btn-rules').addEventListener('click', () => $('rules').showModal());

  let toastTimer;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
  }

  // ---------- Darstellung ----------

  function render() {
    const status = gameStatus(state);
    const sc = scores(state);

    state.rows.forEach((r, ri) => {
      const def = ROWS[ri];
      const info = rowInfo(r);
      rowEls[ri].classList.toggle('closed-other', r.closedByOther);

      cellEls[ri].forEach((b, ci) => {
        const marked = r.marks[ci];
        const dead = !marked && (ci < info.last || info.closed);
        b.classList.toggle('marked', marked);
        b.classList.toggle('dead', dead);
        b.setAttribute('aria-pressed', String(marked));
        b.setAttribute('aria-label', `${def.name} ${def.nums[ci]}${marked ? ', angekreuzt' : dead ? ', nicht mehr möglich' : ''}`);
      });

      const lock = lockEls[ri];
      lock.classList.toggle('done', r.locked);
      lock.classList.toggle('other', r.closedByOther);
      lock.setAttribute('aria-label',
        r.locked ? `${def.name}: von dir geschlossen`
          : r.closedByOther ? `${def.name}: von Mitspieler geschlossen`
          : `${def.name}: als von Mitspieler geschlossen markieren`);

      $(`score-${def.key}`).textContent = sc.rows[ri];
    });

    penEls.forEach((b, i) => {
      b.classList.toggle('marked', i < state.penalties);
      b.setAttribute('aria-label', `Fehlwurf ${i + 1}${i < state.penalties ? ', eingetragen' : ''}`);
    });

    $('score-penalty').textContent = sc.penalty;
    $('score-total').textContent = sc.total;

    $('card').classList.toggle('over', status.over);
    const banner = $('banner');
    banner.hidden = !status.over;
    if (status.over) banner.textContent = `Spiel beendet – ${status.reason}. Endstand: ${sc.total} Punkte`;

    $('btn-undo').disabled = history.length === 0;
  }

  render();
})();
