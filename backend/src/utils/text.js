const normalizeText = (value = '') => String(value)
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim();

const matchesSearch = (value, term) => normalizeText(value).includes(normalizeText(term));

module.exports = { normalizeText, matchesSearch };
