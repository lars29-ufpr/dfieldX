// js/presets-i18n.js — Mapeamento de categorias e nomes dos 22 presets 1D

export const CATEGORY_KEY_BY_PT = Object.freeze({
  'Biomatemática': 'cat.biomathematics',
  'Física': 'cat.physics',
  'Química': 'cat.chemistry',
  'Matemática': 'cat.mathematics',
});

export function resolvePresetDisplay(preset, i18n) {
  const [id, namePt, categoryPt] = preset;
  const catKey = CATEGORY_KEY_BY_PT[categoryPt];
  const presetKey = `preset.${id}`;
  return {
    name: i18n?.t ? i18n.t(presetKey) : namePt,
    category: catKey && i18n?.t ? i18n.t(catKey) : categoryPt,
  };
}
