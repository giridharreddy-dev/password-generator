import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  AMBIGUOUS_PATTERN,
  CHARACTER_SETS,
  MAX_LENGTH,
  MIN_LENGTH,
  estimateEntropyBits,
  generatePassword,
  randomIndex,
  resolveCharacterGroups
} from '../password-core.mjs';

test('requested length and every enabled character type are preserved', () => {
  for (const length of [MIN_LENGTH, 20, 32, MAX_LENGTH]) {
    for (let i = 0; i < 25; i++) {
      const value = generatePassword({ length });
      assert.equal(value.length, length);
      assert.match(value, /[A-Z]/);
      assert.match(value, /[a-z]/);
      assert.match(value, /[0-9]/);
      assert.match(value, /[^A-Za-z0-9]/);
    }
  }
});

test('single character-set selection stays strictly inside that set', () => {
  assert.match(
    generatePassword({ length: 16, upper: true, lower: false, number: false, symbol: false }),
    /^[A-Z]{16}$/
  );
  assert.match(
    generatePassword({ length: 16, upper: false, lower: true, number: false, symbol: false }),
    /^[a-z]{16}$/
  );
  assert.match(
    generatePassword({ length: 16, upper: false, lower: false, number: true, symbol: false }),
    /^\d{16}$/
  );

  const symbolOnly = generatePassword({
    length: 24,
    upper: false,
    lower: false,
    number: false,
    symbol: true
  });
  assert.equal(symbolOnly.length, 24);
  for (const ch of symbolOnly) {
    assert.ok(CHARACTER_SETS.symbol.includes(ch), `Unexpected non-symbol character: ${ch}`);
  }
});

test('look-alike characters are excluded while preserving remaining sets', () => {
  for (let i = 0; i < 30; i++) {
    const value = generatePassword({ length: 128, excludeAmbiguous: true });
    assert.doesNotMatch(value, AMBIGUOUS_PATTERN);
    assert.match(value, /[A-Z]/);
    assert.match(value, /[a-z]/);
    assert.match(value, /[0-9]/);
    assert.match(value, /[^A-Za-z0-9]/);
  }
});

test('empty selection and invalid lengths fail clearly', () => {
  assert.throws(
    () => generatePassword({ upper: false, lower: false, number: false, symbol: false }),
    /Select at least one character set/
  );
  for (const length of [0, 7, 129, 10.5, NaN, Infinity, '20']) {
    assert.throws(() => generatePassword({ length }), /whole-number length/);
  }
});

test('randomIndex validates pool size and Web Crypto availability', () => {
  for (const invalidSize of [0, -1, 1.5, 65537, NaN, '10']) {
    assert.throws(() => randomIndex(invalidSize), /Invalid character-pool size/);
  }

  const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  Object.defineProperty(globalThis, 'crypto', {
    value: undefined,
    configurable: true,
    writable: true
  });

  try {
    assert.throws(() => randomIndex(10), /Web Crypto is unavailable/);
  } finally {
    if (originalDescriptor) {
      Object.defineProperty(globalThis, 'crypto', originalDescriptor);
    } else {
      delete globalThis.crypto;
    }
  }
});

test('randomIndex rejects biased values above limit and produces uniform buckets', () => {
  // For size = 3, 2^32 = 4294967296; limit = floor(4294967296 / 3) * 3 = 4294967295.
  // Value 4294967295 (0xffffffff) must be rejected so 0 is not over-represented.
  const scripted = [0xffffffff, 0xffffffff, 5];
  let cursor = 0;

  const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  Object.defineProperty(globalThis, 'crypto', {
    value: {
      getRandomValues(target) {
        target[0] = scripted[cursor++];
        return target;
      }
    },
    configurable: true,
    writable: true
  });

  try {
    const result = randomIndex(3);
    assert.equal(result, 5 % 3);
    assert.equal(cursor, 3);
  } finally {
    if (originalDescriptor) {
      Object.defineProperty(globalThis, 'crypto', originalDescriptor);
    } else {
      delete globalThis.crypto;
    }
  }

  const buckets = new Array(10).fill(0);
  const samples = 20_000;
  for (let i = 0; i < samples; i++) {
    buckets[randomIndex(10)]++;
  }
  const expected = samples / 10;
  for (const count of buckets) {
    assert.ok(
      Math.abs(count - expected) < expected * 0.15,
      `Bucket count ${count} deviated unexpectedly from ${expected}`
    );
  }
});

test('resolveCharacterGroups and estimateEntropyBits compute pool and bit estimates', () => {
  const full = resolveCharacterGroups();
  assert.equal(full.selectedCount, 4);
  assert.equal(
    full.pool.length,
    CHARACTER_SETS.upper.length +
      CHARACTER_SETS.lower.length +
      CHARACTER_SETS.number.length +
      CHARACTER_SETS.symbol.length
  );

  const reduced = resolveCharacterGroups({ excludeAmbiguous: true });
  assert.equal(reduced.pool.length, full.pool.length - 8);

  const entropy = estimateEntropyBits({
    length: 16,
    upper: false,
    lower: false,
    number: true,
    symbol: false
  });
  assert.equal(entropy.poolSize, 10);
  assert.equal(entropy.selectedCount, 1);
  assert.ok(Math.abs(entropy.bits - 16 * Math.log2(10)) < 1e-9);

  assert.throws(() => estimateEntropyBits({ length: 4 }), /whole-number length/);
});

test('index.html enforces strict CSP meta policy and accessible controls', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

  assert.match(html, /<meta\s+http-equiv="Content-Security-Policy"/i);
  assert.match(html, /default-src\s+'none'/);
  assert.match(html, /script-src\s+'self'/);
  assert.match(html, /connect-src\s+'none'/);
  assert.match(html, /<meta\s+name="referrer"\s+content="no-referrer"/i);
  assert.match(html, /id="autoClearClipboard"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /role="progressbar"/);

  const buttons = html.match(/<button\b[^>]*>/gi) ?? [];
  assert.ok(buttons.length >= 8, 'Expected all interactive buttons to be present');
  for (const tag of buttons) {
    assert.match(tag, /\btype="button"/i, `Missing type="button" on ${tag}`);
  }
});
