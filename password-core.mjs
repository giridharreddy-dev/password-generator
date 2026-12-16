export const MIN_LENGTH = 8;
export const MAX_LENGTH = 128;
export const AMBIGUOUS_PATTERN = /[iIlL1oO0]/g;

export const CHARACTER_SETS = Object.freeze({
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lower: 'abcdefghijklmnopqrstuvwxyz',
  number: '0123456789',
  symbol: '!@#$%^&*()_+-=[]{}|;:,.<>?'
});

/**
 * Generates a cryptographically uniform integer in [0, size) using rejection sampling
 * to eliminate modulo bias.
 */
export function randomIndex(size) {
  if (!Number.isInteger(size) || size < 1 || size > 65536) {
    throw new Error('Invalid character-pool size.');
  }
  if (typeof globalThis.crypto?.getRandomValues !== 'function') {
    throw new Error('Web Crypto is unavailable in this browser.');
  }

  const limit = Math.floor(0x100000000 / size) * size;
  const value = new Uint32Array(1);

  do {
    globalThis.crypto.getRandomValues(value);
  } while (value[0] >= limit);

  return value[0] % size;
}

/**
 * Resolves enabled character groups and deduplicated pool for password options.
 */
export function resolveCharacterGroups({
  upper = true,
  lower = true,
  number = true,
  symbol = true,
  excludeAmbiguous = false
} = {}) {
  const selected = { upper, lower, number, symbol };
  const groups = Object.entries(CHARACTER_SETS)
    .filter(([key]) => Boolean(selected[key]))
    .map(([, value]) => (excludeAmbiguous ? value.replace(AMBIGUOUS_PATTERN, '') : value))
    .filter(Boolean);

  if (!groups.length) {
    throw new Error('Select at least one character set.');
  }

  const pool = [...new Set(groups.join(''))];
  return { groups, pool, selectedCount: groups.length };
}

/**
 * Estimates nominal pool entropy in bits for the given generator options.
 */
export function estimateEntropyBits({
  length = 20,
  upper = true,
  lower = true,
  number = true,
  symbol = true,
  excludeAmbiguous = false
} = {}) {
  if (!Number.isInteger(length) || length < MIN_LENGTH || length > MAX_LENGTH) {
    throw new Error(`Choose a whole-number length from ${MIN_LENGTH} to ${MAX_LENGTH}.`);
  }

  const { pool, selectedCount } = resolveCharacterGroups({
    upper,
    lower,
    number,
    symbol,
    excludeAmbiguous
  });

  return {
    bits: length * Math.log2(pool.length),
    poolSize: pool.length,
    selectedCount
  };
}

/**
 * Generates a cryptographically random password guaranteeing at least one character
 * from each enabled set and shuffling with Fisher-Yates.
 */
export function generatePassword({
  length = 20,
  upper = true,
  lower = true,
  number = true,
  symbol = true,
  excludeAmbiguous = false
} = {}) {
  if (!Number.isInteger(length) || length < MIN_LENGTH || length > MAX_LENGTH) {
    throw new Error(`Choose a whole-number length from ${MIN_LENGTH} to ${MAX_LENGTH}.`);
  }

  const { groups, pool } = resolveCharacterGroups({
    upper,
    lower,
    number,
    symbol,
    excludeAmbiguous
  });

  if (groups.length > length) {
    throw new Error('Password length must be at least the number of selected character sets.');
  }

  const result = groups.map((group) => group[randomIndex(group.length)]);
  while (result.length < length) {
    result.push(pool[randomIndex(pool.length)]);
  }

  for (let index = result.length - 1; index > 0; index--) {
    const other = randomIndex(index + 1);
    [result[index], result[other]] = [result[other], result[index]];
  }

  return result.join('');
}
