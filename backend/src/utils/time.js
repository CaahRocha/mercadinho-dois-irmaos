// America/Sao_Paulo está em UTC-3 (sem horário de verão desde 2019).
// Os timestamps CURRENT_TIMESTAMP do SQLite são UTC; converter com -3h
// evita que venda depois das 21h caia no dia seguinte.
const SAO_PAULO_OFFSET_SQL = "'-3 hours'";
const dateInSaoPaulo = (column) => `DATE(${column}, ${SAO_PAULO_OFFSET_SQL})`;

const todayInSaoPaulo = (date = new Date()) => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'
}).format(date);

const timestampForFile = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  }).formatToParts(date).reduce((acc, p) => ({ ...acc, [p.type]: p.value }), {});
  return `${parts.year}-${parts.month}-${parts.day}_${parts.hour}-${parts.minute}-${parts.second}`;
};

module.exports = { dateInSaoPaulo, todayInSaoPaulo, timestampForFile };
