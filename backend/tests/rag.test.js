const { test } = require('node:test');
const assert = require('node:assert/strict');
const { retrieveLegalContext } = require('../src/modules/rag');
test('retrieval respects word boundaries and prioritizes current subject', () => {
  assert.deepEqual(retrieveLegalContext('first birthday'), []);
  assert.equal(retrieveLegalContext('otp phishing', [{role:'user', text:'builder delay rera flat refund'}])[0].id, 'it-identity');
  assert.equal(retrieveLegalContext('वेतन')[0].id, 'labour-wages');
});
test('references have provenance and all requested law families', () => {
  const chunks = require('../src/content/legal_rag.json');
  for (const chunk of chunks) {
    assert.match(chunk.sourceUrl, /^https:\/\//);
    assert.ok(chunk.reviewedAt && chunk.citation && chunk.content);
  }
  for (const query of ['rera','bns','bnss','consumer','contract','labour codes','it act']) assert.ok(retrieveLegalContext(query).length, query);
});
