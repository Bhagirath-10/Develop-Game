// The tests take the names of their parts from the environment (SOLID_PARTS=brawl,town).  A name that no part has was
// passed over in silence: SOLID_PARTS=wall ran nothing and the test "passed".  Now it fails at once and says the names.
//   knownParts('SOLID_PARTS', ['town', 'brawl'])          a comma list, each of these or nothing set
//   knownParts('COMBAT_ONLY', ['desktop', 'phone'], true)   one name only (the test compares the whole value)
export function unknownParts(value, names, one = false) { return value ? (one ? [value] : value.split(',')).filter((p) => !names.includes(p)) : []; }
export function knownParts(env, names, one = false) {
  const bad = unknownParts(process.env[env], names, one); if (!bad.length) return;
  console.log(`FAIL ${env}=${process.env[env]}: no part is called "${bad.join('", "')}"${one && bad[0].includes(',') ? ' (one name only)' : ''}. There are: ${names.join(', ')}`); process.exit(1);
}
