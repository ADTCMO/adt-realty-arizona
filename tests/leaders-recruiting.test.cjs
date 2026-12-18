const test = require('node:test');
const assert = require('node:assert/strict');
const { loader } = require('./load-ts.cjs');
const route = loader()('app/api/leads/route.ts');

const defaults = {
  leadType: 'Leaders Recruiting', name: 'Test Recruit', email: 'recruit@example.test',
  phone: '4805550100', state: 'Arizona', licensed: 'Yes', consent: 'Agreed',
  referringLeader: 'Direct Website Visit', utmCampaign: 'leaders-test',
};

function req(overrides) {
  return new Request('https://www.adtrealtyaz.com/api/leads', {
    method: 'POST', body: new URLSearchParams({...defaults, ...overrides}),
  });
}
async function mocked(fn, replies = []) {
  const original = global.fetch;
  const key = process.env.LOFTY_API_KEY;
  const calls = [];
  process.env.LOFTY_API_KEY = 'mock-key';
  global.fetch = async (url, options) => {
    calls.push({url, method: options.method || 'GET', body: options.body && JSON.parse(options.body)});
    assert.ok(replies.length, 'All CRM requests must be mocked');
    return Response.json(replies.shift());
  };
  try { await fn(calls); assert.equal(replies.length, 0); }
  finally {
    global.fetch = original;
    if (key === undefined) delete process.env.LOFTY_API_KEY;
    else process.env.LOFTY_API_KEY = key;
  }
}

test('Leaders submissions create a Mike-owned Lofty contact, note and follow-up', () =>
  mocked(async calls => {
    const result = await route.POST(req({assignedUserId:'untrusted',source:'untrusted'}));
    assert.equal(result.status, 200);
    assert.equal(calls[1].body.assignedUserId, '844769665620463');
    assert.equal(calls[1].body.ownershipId, '844769665620463');
    assert.equal(calls[1].body.source, 'adtrealtyaz.com/leaders');
    assert.ok(calls[1].body.tagsAdd.includes('Leaders Recruiting'));
    assert.match(calls[2].body.content, /UTM campaign: leaders-test/);
    assert.doesNotMatch(calls[2].body.content, /untrusted/);
    assert.match(calls[3].body.content, /Leaders Recruiting/);
  }, [{leads:[]}, {id:'100'}, {ok:true}, {ok:true}]));

test('an existing exact email receives a new inquiry without a duplicate or source overwrite', () =>
  mocked(async calls => {
    const result = await route.POST(req());
    assert.equal(result.status, 200);
    assert.equal(calls[1].method, 'PUT');
    assert.equal(calls[1].body.assignedUserId, '844769665620463');
    assert.equal(calls[1].body.source, undefined);
    assert.equal(calls[2].body.leadId, '100');
  }, [{leads:[{id:'100'}]}, {ok:true}, {ok:true}, {ok:true}]));

test('incomplete or agent-attributed recruiting submissions do not contact Lofty', () =>
  mocked(async calls => {
    for (const fields of [{consent:''}, {state:''}, {licensed:'maybe'}, {phone:''}, {agentSlug:'another-agent'}])
      assert.equal((await route.POST(req(fields))).status, 400);
    assert.equal((await route.POST(req({website:'bot'}))).status, 200);
    assert.equal(calls.length, 0);
  }));
