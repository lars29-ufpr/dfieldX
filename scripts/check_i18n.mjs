import fs from 'node:fs';
import { SUPPORTED_LOCALES, TRANSLATIONS } from '../js/i18n.js';

const baseLocale = 'pt-BR';
const baseDict = TRANSLATIONS[baseLocale];
if (!baseDict) {
  console.error(`Base locale ${baseLocale} ausente.`);
  process.exit(1);
}

const baseKeys = Object.keys(baseDict);
const placeholderRegex = /\{[^}]+\}/g;
let failed = false;

for (const { code } of SUPPORTED_LOCALES) {
  const dict = TRANSLATIONS[code];
  if (!dict) {
    console.error(`[FAIL] Locale ausente: ${code}`);
    failed = true;
    continue;
  }
  const keys = Object.keys(dict);
  const missing = baseKeys.filter((k) => !(k in dict));
  const extra = keys.filter((k) => !(k in baseDict));
  if (missing.length || extra.length) {
    console.error(`[FAIL] ${code}: faltam=${missing.length}, sobram=${extra.length}`);
    if (missing.length) console.error('  faltam:', missing);
    if (extra.length) console.error('  sobram:', extra);
    failed = true;
  }
  for (const k of baseKeys) {
    const basePh = (String(baseDict[k]).match(placeholderRegex) || []).sort();
    const curPh = (String(dict[k] ?? '').match(placeholderRegex) || []).sort();
    if (JSON.stringify(basePh) !== JSON.stringify(curPh)) {
      console.error(`[WARN] ${code}.${k}: placeholders divergem (${basePh.join(',')} vs ${curPh.join(',')})`);
    }
  }
}

const sources = [
  fs.readFileSync('index.html', 'utf8'),
  fs.readFileSync('js/app.js', 'utf8'),
].join('\n');

const usedKeys = new Set();
for (const m of sources.matchAll(/data-i18n="([^"]+)"|data-i18n='([^']+)'|i18n\.t\("([^"]+)"|i18n\.t\('([^']+)'/g)) {
  const key = m[1] || m[2] || m[3] || m[4];
  if (key) usedKeys.add(key);
}

const missingInTranslations = [...usedKeys].filter((k) => !(k in baseDict));
if (missingInTranslations.length) {
  console.error('[FAIL] Chaves usadas no HTML/JS ausentes em TRANSLATIONS:', missingInTranslations);
  failed = true;
}

if (failed) process.exit(1);
console.log(`OK: ${SUPPORTED_LOCALES.length} locales, ${baseKeys.length} chaves, ${usedKeys.size} chaves usadas verificadas.`);
