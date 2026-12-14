import { readFileSync } from 'node:fs';
import { analyzeUrlWarnings } from '../rules-ts/url-warning-adapter.ts';

// Only parse URL text; do not navigate, fetch pages or emit raw URLs.
const addresses = JSON.parse(readFileSync(0, 'utf8'));
if (!Array.isArray(addresses) || addresses.some(url => typeof url !== 'string')) {
  throw new Error('Expected an array of URL strings');
}
const rank = { LOW: 1, MEDIUM: 2, HIGH: 3 };
const rows = addresses.map(address => {
  const result = analyzeUrlWarnings(address);
  if (result.status === 'invalid_input') return { valid: false, level: 0, codes: [] };
  let level = 0;
  const codes = result.signals.map(signal => signal.code);
  for (const warning of result.warnings) {
    if (!(warning.severity in rank)) throw new Error('Unknown severity');
    level = Math.max(level, rank[warning.severity]);
  }
  return { valid: true, level, codes };
});
process.stdout.write(JSON.stringify(rows));
