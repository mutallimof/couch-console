// Tests for the light/dark/auto theme resolution in public/shared/theme.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveTheme, nextChoice, normalizeChoice, THEME_NAMES } from '../public/shared/theme.js';

test('one look, two moods: Toybox Day and Movie Night, and the device setting is ignored', () => {
  assert.equal(resolveTheme('light'), 'light');
  assert.equal(resolveTheme('dark'), 'dark');
  assert.deepEqual(THEME_NAMES, { light: 'Toybox Day', dark: 'Movie Night' });
});

test('unknown or old saved values (including "auto") fall back to Toybox Day', () => {
  assert.equal(normalizeChoice('purple'), 'light');
  assert.equal(normalizeChoice('auto'), 'light');
  assert.equal(normalizeChoice(null), 'light');
  assert.equal(resolveTheme(undefined), 'light');
});

test('the Settings button switches Day <-> Movie Night', () => {
  assert.equal(nextChoice('light'), 'dark');
  assert.equal(nextChoice('dark'), 'light');
  assert.equal(nextChoice('auto'), 'dark');
});
