const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(new URL('../game.js', require('node:url').pathToFileURL(__filename)), 'utf8');
const key = 'pixel-farm-seasons-v1';

function boot(value, options = {}) {
  const elements = new Map();
  const storage = options.storage ?? new Map([[key, options.raw ?? JSON.stringify(value)]]);
  let writes = 0;
  function element() {
    return {
      attributes: {},
      setAttribute(name, value) { this.attributes[name] = value; },
      replaceChildren(...children) { this.children = children; }
    };
  }
  function get(id) {
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  }
  runInNewContext(source, {
    document: { getElementById: get, createElement: element },
    localStorage: {
      getItem: (k) => {
        if (options.failRead) throw new Error('blocked');
        return storage.get(k) ?? null;
      },
      setItem: (k, v) => {
        writes++;
        if (options.failWrite) throw new Error('quota');
        storage.set(k, v);
      }
    },
    confirm: () => options.confirmReset ?? false
  });
  return { get, storage, raw: () => storage.get(key), writes: () => writes, snapshot: () => JSON.parse(storage.get(key)) };
}

function sample(extra = {}) {
  const plots = Array.from({ length: 16 }, () => ({ planted: false, watered: false, growth: 0 }));
  plots[4] = { planted: true, watered: true, growth: 1 };
  return { day: 9, coins: 45, harvest: 3, plots, ...extra };
}

test('a save without a selected plot keeps progress and restores usable controls', () => {
  const saved = sample();
  const game = boot(saved);
  assert.deepEqual(game.snapshot(), { ...saved, selected: 0 });
  assert.equal(game.get('farm').children[0].attributes['aria-pressed'], 'true');
  game.get('plant').onclick();
  assert.equal(game.snapshot().coins, 43);
  assert.equal(game.snapshot().plots[0].planted, true);
  assert.deepEqual(game.snapshot().plots[4], saved.plots[4]);
});

test('invalid selections are repaired without resetting the farm', () => {
  for (const selected of [-1, 16, 1.5, '4', null]) {
    const saved = sample({ selected });
    assert.deepEqual(boot(saved).snapshot(), { ...saved, selected: 0 });
  }
});

test('a valid selected plot still survives reload', () => {
  const saved = sample({ selected: 4 });
  const game = boot(saved);
  assert.deepEqual(game.snapshot(), saved);
  assert.equal(game.get('farm').children[4].attributes['aria-pressed'], 'true');
  game.get('next').onclick();
  assert.equal(game.snapshot().plots[4].growth, 2);
  assert.equal(game.snapshot().day, 10);
});

test('selecting a plot and updating crops retains the same focusable controls', () => {
  const game = boot(sample({ selected: 0 }));
  const farm = game.get('farm');
  const buttons = [...farm.children];
  buttons[1].onclick();
  assert.equal(farm.children[1], buttons[1]);
  assert.equal(buttons[0].attributes['aria-pressed'], 'false');
  assert.equal(buttons[1].attributes['aria-pressed'], 'true');
  game.get('plant').onclick();
  game.get('water').onclick();
  game.get('next').onclick();
  assert.equal(farm.children[1], buttons[1]);
  assert.equal(buttons[1].textContent, '🌿');
  assert.match(buttons[1].attributes['aria-label'], /plantado/);
  assert.equal(game.snapshot().selected, 1);
});

test('damaged saves are not replaced by opening the page or ordinary actions', () => {
  const cases = [
    '{broken',
    'null',
    JSON.stringify(sample({ coins: 2.1 })),
    JSON.stringify(sample({ day: Number.MAX_SAFE_INTEGER + 1 })),
    JSON.stringify(sample({ harvest: -1 })),
    JSON.stringify(sample({ plots: [null, ...sample().plots.slice(1)] })),
    JSON.stringify(sample({ plots: [{ planted: false, growth: 2, watered: true }, ...sample().plots.slice(1)] }))
  ];
  for (const raw of cases) {
    const game = boot(null, { raw });
    assert.equal(game.raw(), raw);
    assert.equal(game.writes(), 0);
    game.get('plant').onclick();
    game.get('next').onclick();
    game.get('reset').onclick();
    assert.equal(game.raw(), raw);
    assert.equal(game.writes(), 0);
    assert.equal(game.get('save-warning').hidden, false);
  }
});

test('a damaged save is replaced only after confirmation of a new farm', () => {
  const game = boot(null, { raw: '{broken', confirmReset: true });
  assert.equal(game.raw(), '{broken');
  game.get('reset').onclick();
  assert.equal(game.snapshot().day, 1);
  assert.equal(game.snapshot().coins, 20);
  assert.equal(game.get('save-warning').hidden, true);
});

test('a failed save leaves stored and visible farm progress unchanged', () => {
  const saved = sample({ selected: 0 });
  const game = boot(saved, { failWrite: true });
  const original = game.raw();
  game.get('plant').onclick();
  assert.equal(game.raw(), original);
  assert.equal(game.get('coins').textContent, '🪙 45 moedas');
  assert.equal(game.get('farm').children[0].textContent, '🟫');
  assert.match(game.get('message').textContent, /salvar/i);
});

test('a stale tab cannot overwrite progress saved in another tab', () => {
  const storage = new Map([[key, JSON.stringify(sample({ selected: 0 }))]]);
  const first = boot(null, { storage });
  const stale = boot(null, { storage });
  first.get('plant').onclick();
  const current = first.raw();
  stale.get('next').onclick();
  assert.equal(stale.raw(), current);
  assert.match(stale.get('message').textContent, /recarregue/i);
});

test('safe integer caps cannot corrupt day, coins or harvest', () => {
  const game = boot(sample({ day: Number.MAX_SAFE_INTEGER, harvest: Number.MAX_SAFE_INTEGER, selected: 4, coins: Number.MAX_SAFE_INTEGER }));
  const original = game.raw();
  assert.match(game.get('farm-forecast').textContent, /Limite de dias/);
  game.get('next').onclick();
  assert.equal(game.raw(), original);
  const completed = sample({ selected: 4, coins: Number.MAX_SAFE_INTEGER, harvest: Number.MAX_SAFE_INTEGER });
  completed.plots[4] = { planted: true, watered: false, growth: 2 };
  const other = boot(completed);
  other.get('collect').onclick();
  assert.equal(other.snapshot().coins, Number.MAX_SAFE_INTEGER);
  assert.deepEqual(other.snapshot().plots[4], completed.plots[4]);
});

test('inaccessible storage never causes an implicit creation or reset', () => {
  const game = boot(sample(), { failRead: true, confirmReset: true });
  const previous = game.raw();
  assert.equal(game.get('save-warning').hidden, false);
  assert.equal(game.get('plant').disabled, true);
  game.get('reset').onclick();
  game.get('next').onclick();
  assert.equal(game.writes(), 0);
  assert.equal(game.raw(), previous);
});

test('crops mature across two watered days and harvest survives reload', () => {
  const storage = new Map();
  const game = boot(null, { storage });
  game.get('plant').onclick();
  game.get('water').onclick();
  game.get('next').onclick();
  game.get('water').onclick();
  game.get('next').onclick();
  assert.equal(game.get('farm').children[0].textContent, '🥕');
  game.get('collect').onclick();
  const reloaded = boot(null, { storage });
  assert.equal(reloaded.snapshot().coins, 24);
  assert.equal(reloaded.snapshot().harvest, 1);
  assert.equal(reloaded.snapshot().day, 3);
  assert.equal(reloaded.get('farm').children[0].textContent, '🟫');
});

test('plot labels and selected detail expose real crop stage and watering status', () => {
  const storage = new Map();
  const game = boot(null, { storage });
  const plot = game.get('farm').children[0];
  assert.equal(game.get('plot-status').textContent, 'Terreno 1: vazio');
  game.get('plant').onclick();
  assert.equal(plot.attributes['aria-label'], 'Terreno 1, plantado, 0 de 2 dias, precisa de água');
  game.get('water').onclick();
  assert.equal(plot.attributes['aria-label'], 'Terreno 1, plantado, 0 de 2 dias, regado');
  assert.match(plot.className, /\bwatered\b/);
  assert.equal(game.get('plot-status').textContent, 'Terreno 1: plantado, 0 de 2 dias, regado');
  const reloaded = boot(null, { storage });
  assert.equal(reloaded.get('plot-status').textContent, 'Terreno 1: plantado, 0 de 2 dias, regado');
  game.get('next').onclick();
  assert.equal(plot.attributes['aria-label'], 'Terreno 1, plantado, 1 de 2 dias, precisa de água');
  assert.doesNotMatch(plot.className, /\bwatered\b/);
  game.get('water').onclick();
  game.get('next').onclick();
  assert.equal(game.get('plot-status').textContent, 'Terreno 1: pronto para colher');
  assert.equal(plot.attributes['aria-label'], 'Terreno 1, pronto para colher');
  game.get('collect').onclick();
  assert.equal(game.get('plot-status').textContent, 'Terreno 1: vazio');
});

test('a failed watering does not present a falsely watered plot', () => {
  const saved = sample({ selected: 0 });
  saved.plots[0] = { planted: true, watered: false, growth: 0 };
  const game = boot(saved, { failWrite: true });
  const prior = game.raw();
  game.get('water').onclick();
  assert.equal(game.raw(), prior);
  assert.equal(game.get('plot-status').textContent, 'Terreno 1: plantado, 0 de 2 dias, precisa de água');
  assert.doesNotMatch(game.get('farm').children[0].className, /\bwatered\b/);
});

test('watering all plots applies once to eligible crops and preserves selection', () => {
  const saved = sample({ selected: 4 });
  saved.plots[0] = { planted: true, watered: false, growth: 0 };
  saved.plots[1] = { planted: true, watered: false, growth: 1 };
  saved.plots[2] = { planted: true, watered: false, growth: 2 };
  const game = boot(saved);
  game.get('water-all').onclick();
  const expected = JSON.parse(JSON.stringify(saved));
  expected.plots[0].watered = expected.plots[1].watered = true;
  assert.deepEqual(game.snapshot(), expected);
  assert.equal(game.writes(), 1);
  assert.match(game.get('message').textContent, /2 terrenos/);
  assert.match(game.get('farm').children[0].className, /watered/);
  game.get('water-all').onclick();
  assert.equal(game.writes(), 1);
  assert.match(game.get('message').textContent, /nenhum/i);
});

test('failed bulk watering does not change any crop or visible state', () => {
  const saved = sample({ selected: 0 });
  saved.plots[0] = { planted: true, watered: false, growth: 0 };
  const game = boot(saved, { failWrite: true });
  const prior = game.raw();
  game.get('water-all').onclick();
  assert.equal(game.raw(), prior);
  assert.doesNotMatch(game.get('farm').children[0].className, /watered/);
  assert.match(game.get('message').textContent, /salvar/i);
});

test('bulk watering is blocked for invalid or unreadable progress', () => {
  for (const options of [{ raw: '{broken' }, { failRead: true }]) {
    const game = boot(sample(), options);
    assert.equal(game.get('water-all').disabled, true);
    game.get('water-all').onclick();
    assert.equal(game.writes(), 0);
  }
});

test('stale bulk watering cannot replace another tab progress', () => {
  const saved = sample({ selected: 0 });
  saved.plots[0] = { planted: true, watered: false, growth: 0 };
  const storage = new Map([[key, JSON.stringify(saved)]]);
  const active = boot(null, { storage });
  const stale = boot(null, { storage });
  active.get('next').onclick();
  const current = active.raw();
  stale.get('water-all').onclick();
  assert.equal(stale.raw(), current);
  assert.equal(stale.writes(), 0);
  assert.match(stale.get('message').textContent, /recarregue/i);
});

test('bulk harvest collects only mature crops with one save and preserves selection', () => {
  const saved = sample({ selected: 4 });
  saved.plots[0] = saved.plots[1] = { planted: true, watered: false, growth: 2 };
  saved.plots[2] = { planted: true, watered: false, growth: 0 };
  const game = boot(saved);
  game.get('collect-all').onclick();
  const expected = JSON.parse(JSON.stringify(saved));
  expected.plots[0] = expected.plots[1] = { planted: false, watered: false, growth: 0 };
  expected.coins += 12;
  expected.harvest += 2;
  assert.deepEqual(game.snapshot(), expected);
  assert.equal(game.writes(), 1);
  assert.match(game.get('message').textContent, /2 terrenos/);
  game.get('collect-all').onclick();
  assert.equal(game.writes(), 1);
  assert.match(game.get('message').textContent, /nenhum/i);
});

test('bulk harvest overflow or storage failure leaves every crop and counter intact', () => {
  for (const [extra, options] of [
    [{ coins: Number.MAX_SAFE_INTEGER - 6 }, {}],
    [{ harvest: Number.MAX_SAFE_INTEGER - 1 }, {}],
    [{}, { failWrite: true }]
  ]) {
    const saved = sample({ selected: 0, ...extra });
    saved.plots[0] = saved.plots[1] = { planted: true, watered: false, growth: 2 };
    const game = boot(saved, options);
    const prior = game.raw();
    game.get('collect-all').onclick();
    assert.equal(game.raw(), prior);
    assert.equal(game.get('farm').children[0].textContent, '🥕');
    assert.equal(game.get('farm').children[1].textContent, '🥕');
    assert.equal(game.writes(), options.failWrite ? 1 : 0);
    assert.match(game.get('message').textContent, /limite|salvar/i);
  }
});

test('bulk harvest refuses invalid progress, unavailable storage and stale tabs', () => {
  for (const options of [{ raw: '{broken' }, { failRead: true }]) {
    const game = boot(sample(), options);
    assert.equal(game.get('collect-all').disabled, true);
    game.get('collect-all').onclick();
    assert.equal(game.writes(), 0);
  }
  const saved = sample({ selected: 0 });
  saved.plots[0] = { planted: true, watered: false, growth: 2 };
  const storage = new Map([[key, JSON.stringify(saved)]]);
  const active = boot(null, { storage });
  const stale = boot(null, { storage });
  active.get('collect').onclick();
  const current = active.raw();
  stale.get('collect-all').onclick();
  assert.equal(stale.raw(), current);
  assert.equal(stale.writes(), 0);
  assert.match(stale.get('message').textContent, /recarregue/i);
});

test('bulk planting uses only affordable empty plots in order with a single save', () => {
  const saved = sample({ selected: 4, coins: 5 });
  saved.plots[0] = { planted: true, watered: false, growth: 2 };
  const game = boot(saved);
  game.get('plant-all').onclick();
  const expected = JSON.parse(JSON.stringify(saved));
  expected.plots[1] = expected.plots[2] = { planted: true, watered: false, growth: 0 };
  expected.coins = 1;
  assert.deepEqual(game.snapshot(), expected);
  assert.equal(game.writes(), 1);
  assert.match(game.get('message').textContent, /2 terrenos/);
  game.get('plant-all').onclick();
  assert.equal(game.writes(), 1);
});

test('bulk planting preserves progress on failed writes and invalid saves', () => {
  for (const options of [{ failWrite: true }, { raw: '{broken' }, { failRead: true }]) {
    const game = boot(sample({ selected: 0 }), options);
    const prior = game.raw();
    game.get('plant-all').onclick();
    assert.equal(game.raw(), prior);
    assert.equal(game.get('farm').children[0].textContent, '🟫');
    assert.equal(game.writes(), options.failWrite ? 1 : 0);
  }
});

test('a stale bulk planting cannot replace another tab or plant into full fields', () => {
  const storage = new Map([[key, JSON.stringify(sample({ selected: 0 }))]]);
  const active = boot(null, { storage });
  const stale = boot(null, { storage });
  active.get('next').onclick();
  const prior = active.raw();
  stale.get('plant-all').onclick();
  assert.equal(stale.raw(), prior);
  assert.equal(stale.writes(), 0);
  const full = sample({ selected: 0 });
  full.plots = full.plots.map(() => ({ planted: true, watered: false, growth: 1 }));
  const filled = boot(full);
  filled.get('plant-all').onclick();
  assert.equal(filled.writes(), 0);
  assert.match(filled.get('message').textContent, /vazio/i);
});

test('farm overview forecasts tomorrow without saving or changing the selection', () => {
  const saved = sample({ selected: 4 });
  saved.plots[0] = { planted: true, watered: false, growth: 1 };
  saved.plots[1] = { planted: true, watered: true, growth: 0 };
  saved.plots[2] = { planted: true, watered: false, growth: 2 };
  const game = boot(saved);
  assert.match(game.get('farm-overview').textContent, /12 vazios · 1 precisa de água · 2 regados · 1 pronto/);
  assert.match(game.get('farm-forecast').textContent, /1 ficará pronto · 1 não crescerá/);
  assert.equal(game.writes(), 0);
  game.get('water-all').onclick();
  assert.match(game.get('farm-forecast').textContent, /2 ficarão prontos · 0 não crescerão/);
  game.get('next').onclick();
  assert.match(game.get('farm-overview').textContent, /12 vazios · 1 precisa de água · 0 regados · 3 prontos/);
  assert.equal(game.snapshot().selected, 4);
  assert.equal(game.writes(), 2);
});

test('overview does not imply progress on failed saves or inaccessible storage', () => {
  const saved = sample({ selected: 0 });
  const game = boot(saved, { failWrite: true });
  const before = game.get('farm-overview').textContent;
  const forecast = game.get('farm-forecast').textContent;
  game.get('plant-all').onclick();
  assert.equal(game.get('farm-overview').textContent, before);
  assert.equal(game.get('farm-forecast').textContent, forecast);
  for (const options of [{raw: '{broken'}, {failRead:true}]) {
    const blocked = boot(saved, options);
    assert.match(blocked.get('farm-overview').textContent, /indisponível/);
    assert.equal(blocked.get('farm-forecast').textContent, '');
    assert.equal(blocked.writes(), 0);
  }
});
