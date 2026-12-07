const legalChunks = require('../content/legal_rag.json');
const normalize = (value) => String(value).toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim();
function score(text, chunk) {
  const normalized = ` ${normalize(text)} `;
  return chunk.keywords.reduce((sum, keyword) => sum + (normalized.includes(` ${normalize(keyword)} `) ? 3 : 0), 0);
}
function retrieveLegalContext(query, history = [], topK = 3) {
  const recent = history.filter(m => m?.role === 'user').slice(-4).map(m => m.text || m.content || '').join(' ');
  return legalChunks.map(chunk => ({ chunk, score: score(query, chunk) * 4 + score(recent, chunk) }))
    .filter(item => item.score > 0).sort((a, b) => b.score - a.score)
    .slice(0, Math.max(0, Math.min(10, topK))).map(item => item.chunk);
}
module.exports = { retrieveLegalContext };
