const { test } = require('node:test');
const assert = require('node:assert/strict');
const { callGroqJson } = require('../src/modules/groq');
test('Groq retries truncated output with a larger budget and preserves context', async t => {
  const old = process.env.GROQ_API_KEY, model = process.env.GROQ_MODEL;
  process.env.GROQ_API_KEY = 'test'; process.env.GROQ_MODEL = 'openai/gpt-oss-120b';
  t.after(() => { if(old === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY=old; if(model === undefined) delete process.env.GROQ_MODEL; else process.env.GROQ_MODEL=model; });
  const requests=[];
  t.mock.method(global, 'fetch', async (_, options) => {
    requests.push(JSON.parse(options.body));
    return {ok:true,json:async()=>({choices:[requests.length===1 ? {finish_reason:'length',message:{content:'{'}} : {finish_reason:'stop',message:{content:'{"title":"More details","summary":"Describe the dispute"}'}}]})};
  });
  const messages=[{role:'user',content:'college dispute'}];
  assert.equal((await callGroqJson(messages)).title, 'More details');
  assert.deepEqual(requests[1].messages,messages);
  assert.ok(requests[1].max_completion_tokens > requests[0].max_completion_tokens);
  assert.equal(requests[0].reasoning_effort,'low');
  let count=0;
  t.mock.method(global,'fetch',async()=>{count++;return {ok:false,status:429};});
  assert.equal(await callGroqJson(messages),null);
  assert.equal(count,1);
});

test('fallback credentials are bounded, preserve requests and avoid retrying bad requests', async t => {
  const names = ['GROQ_API_KEY', 'GROQ_FALLBACK_API_KEY'];
  const saved = names.map(name => process.env[name]);
  t.after(() => names.forEach((name, i) => { if (saved[i] === undefined) delete process.env[name]; else process.env[name] = saved[i]; }));
  process.env.GROQ_API_KEY = 'primary-test';
  process.env.GROQ_FALLBACK_API_KEY = 'secondary-test';
  const messages = [{role:'user', content:'Test question'}];
  for (const status of [401, 403, 429, 503]) {
    const calls = [];
    const mock = t.mock.method(global, 'fetch', async (_, options) => {
      calls.push(options);
      return calls.length === 1 ? {ok:false,status} : {ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{content:'{"title":"Success"}'}}]})};
    });
    assert.equal((await callGroqJson(messages)).title, 'Success');
    assert.deepEqual(calls.map(c => c.headers.Authorization), ['Bearer primary-test','Bearer secondary-test']);
    assert.deepEqual(JSON.parse(calls[1].body).messages, messages);
    mock.mock.restore();
  }
  let count = 0;
  const mock = t.mock.method(global, 'fetch', async () => { count++; return {ok:false,status:429}; });
  assert.equal(await callGroqJson(messages), null);
  assert.equal(count, 2);
  mock.mock.restore();
  count = 0;
  t.mock.method(global, 'fetch', async () => { count++; return {ok:false,status:400}; });
  assert.equal(await callGroqJson(messages), null);
  assert.equal(count, 1);
});
