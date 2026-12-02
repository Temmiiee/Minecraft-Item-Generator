import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { drawFrom, formatTime, matches } from '../src/catalog.js';

const { versions, items } = JSON.parse(readFileSync(new URL('../public/assets/catalog.json', import.meta.url)));
const lookup = id => items.find(([itemId]) => itemId === id);
const version = id => versions.indexOf(id);

test('the catalog contains only unique item IDs', () => {
  assert.equal(new Set(items.map(([id]) => id)).size, items.length);
  for (const id of ['air', 'water', 'end_portal']) assert.equal(lookup(id), undefined);
});

test('release filters exclude future and preview items', () => {
  assert.ok(matches(lookup('poplar_planks'), version('26.3'), 'block', 'survival'));
  assert.ok(!matches(lookup('poplar_planks'), version('26.2'), 'all', 'all'));
  const previewOnly = items.filter(item => matches(item, version('26.4-pre-3'), 'all', 'all')
    && !matches(item, version('26.3'), 'all', 'all'));
  assert.ok(previewOnly.length > 0);
});

test('availability labels use the same classification as the filters', () => {
  assert.ok(matches(lookup('diamond'), version('1.20'), 'item', 'survival'));
  assert.ok(!matches(lookup('diamond'), version('1.20'), 'block', 'all'));
  for (const id of ['command_block', 'pig_spawn_egg', 'suspicious_sand']) {
    assert.ok(matches(lookup(id), version('26.3'), 'all', 'restricted'));
    assert.ok(!matches(lookup(id), version('26.3'), 'all', 'survival'));
  }
  assert.ok(matches(lookup('bundle'), version('26.3'), 'item', 'survival'));
});

test('draws skip only the previous eligible item when alternatives exist', () => {
  const pool = [['a'], ['b'], ['c']];
  assert.equal(drawFrom(pool, 'b', () => 0)[0], 'a');
  assert.equal(drawFrom(pool, 'b', () => 0.99)[0], 'c');
  assert.equal(drawFrom([['a']], 'a', () => 0)[0], 'a');
  assert.equal(drawFrom([], 'a', () => 0), undefined);
});

test('the timer displays elapsed minutes and seconds', () => {
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(61_999), '01:01');
});
