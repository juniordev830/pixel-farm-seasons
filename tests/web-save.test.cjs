const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(new URL('../game.js', require('node:url').pathToFileURL(__filename)), 'utf8');
const key = 'pixel-farm-seasons-v1';

function boot(value) {
  const elements = new Map();
  const storage = new Map([[key, JSON.stringify(value)]]);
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
    localStorage: { getItem: (k) => storage.get(k), setItem: (k, v) => storage.set(k, v) }
  });
  return { get, snapshot: () => JSON.parse(storage.get(key)) };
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
