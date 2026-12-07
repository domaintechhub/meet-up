import { TRANSLATIONS } from '../src/lib/i18n.ts';

const enDict = TRANSLATIONS.en as Record<string, string>;
const swDict = TRANSLATIONS.sw as Record<string, string>;

const enKeys = Object.keys(enDict);
const missingKeys: string[] = [];
const emptyKeys: string[] = [];
const placeholderMismatches: string[] = [];

const extractPlaceholders = (text: string): string[] =>
  (text.match(/\{[a-zA-Z0-9_]+\}/g) ?? []).sort();

for (const key of enKeys) {
  if (!(key in swDict)) {
    missingKeys.push(key);
    continue;
  }
  const swVal = String(swDict[key] ?? '').trim();
  if (!swVal) {
    emptyKeys.push(key);
    continue;
  }
  const enVars = extractPlaceholders(enDict[key]).join(',');
  const swVars = extractPlaceholders(swVal).join(',');
  if (enVars !== swVars) {
    placeholderMismatches.push(`${key} (en=${enVars || 'none'}, sw=${swVars || 'none'})`);
  }
}

const translatedCount = enKeys.length - missingKeys.length - emptyKeys.length;
const coveragePct = enKeys.length === 0 ? 100 : (translatedCount / enKeys.length) * 100;

console.log(
  `[i18n] Swahili coverage: ${translatedCount}/${enKeys.length} (${coveragePct.toFixed(1)}%)`,
);

if (missingKeys.length > 0) {
  console.error(`[i18n] Missing Swahili keys: ${missingKeys.join(', ')}`);
}
if (emptyKeys.length > 0) {
  console.error(`[i18n] Empty Swahili values: ${emptyKeys.join(', ')}`);
}
if (placeholderMismatches.length > 0) {
  console.error(`[i18n] Placeholder mismatches: ${placeholderMismatches.join(', ')}`);
}

if (coveragePct < 95 || missingKeys.length > 0 || emptyKeys.length > 0 || placeholderMismatches.length > 0) {
  process.exit(1);
}
