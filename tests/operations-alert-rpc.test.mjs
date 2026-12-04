import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac, randomUUID} from 'node:crypto';
import {makeAlertRpc} from '../supabase/functions/operations-alerts/rpc.mjs';
import {makeHandler} from '../supabase/functions/operations-alerts/handler.mjs';

const url = 'https://project.supabase.co', key = 'test-service-key';
test('void RPCs accept empty success or JSON null; guards require a body and errors stay private', async () => {
  for (const name of ['finish_operations_alert', 'record_operations_backup']) {
    for (const response of [new Response(null, {status: 204}), new Response(''), new Response('null')]) {
      const rpc = makeAlertRpc({url, key, request: async () => response});
      assert.deepEqual(await rpc(name, {}), {data: null, error: false});
    }
  }
  for (const name of ['claim_operations_monitor', 'evaluate_operations_alerts', 'begin_operations_alert']) {
    const rpc = makeAlertRpc({url, key, request: async () => new Response(null, {status: 204})});
    assert.deepEqual(await rpc(name, {}), {error: true});
  }
  for (const response of [new Response('PRIVATE', {status: 500}), new Response('PRIVATE'), new Response('true')]) {
    const rpc = makeAlertRpc({url, key, request: async () => response});
    assert.deepEqual(await rpc('finish_operations_alert', {}), {error: true});
  }
  let calls = 0;
  const rpc = makeAlertRpc({url, key, request: async () => {calls++; throw Error('PRIVATE');}});
  assert.deepEqual(await rpc('finish_operations_alert', {}), {error: true});
  assert.equal(calls, 1);
  assert.deepEqual(await rpc('unapproved_rpc', {}), {error: true});
  assert.equal(calls, 1);
  const missing = makeAlertRpc({url, request: async () => {throw Error('must not request');}});
  assert.deepEqual(await missing('claim_operations_monitor', {}), {error: true});
});

test('one accepted provider send plus empty finish response returns success without a review or resend', async () => {
  const secret = 'a'.repeat(64), id = randomUUID(), lease = randomUUID(), job = randomUUID();
  const issued = String(Math.floor(Date.now() / 1000));
  const calls = [];
  let sends = 0;
  const rpc = makeAlertRpc({url, key, request: async (target, init) => {
    const name = target.split('/').at(-1);
    calls.push([name, JSON.parse(init.body)]);
    assert.equal(init.redirect, 'error');
    assert.equal(init.headers.Authorization, `Bearer ${key}`);
    if (name === 'claim_operations_monitor') return Response.json(true);
    if (name === 'evaluate_operations_alerts') return Response.json({id: job, lease, items: [{code: 'backup_unknown', state: 'open', revision: 1}]});
    if (name === 'begin_operations_alert') return Response.json('allowed');
    if (name === 'finish_operations_alert') return new Response(null, {status: 204});
    throw Error('unexpected RPC');
  }});
  const handler = makeHandler({secret, enabled: true, rpc, prepareMail: async () => async message => {
    sends++;
    assert.equal(message.to, 'hello@samasama.sg');
    return 'provider-123';
  }});
  const response = await handler(new Request(`${url}/functions/v1/operations-alerts`, {
    method: 'POST', body: '{}', headers: {
      'x-monitor-id': id, 'x-monitor-issued': issued,
      'x-monitor-signature': createHmac('sha256', secret).update(`operations-monitor:${id}:${issued}`).digest('hex'),
    },
  }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {accepted: true});
  assert.equal(sends, 1);
  assert.deepEqual(calls.filter(([name]) => name === 'finish_operations_alert').map(([, args]) => args.p_outcome), ['sent']);
});

test('backup heartbeat empty success is acknowledged without preparing or sending mail', async () => {
  let writes = 0;
  const secret = 'b'.repeat(64);
  const rpc = makeAlertRpc({url, key, request: async () => {writes++; return new Response(null, {status: 204});}});
  const handler = makeHandler({exportSecret: secret, rpc, prepareMail: async () => {throw Error('must not send');}});
  const response = await handler(new Request(`${url}/functions/v1/operations-alerts/backup-status`, {
    method: 'POST', headers: {'X-Export-Secret': secret},
    body: JSON.stringify({outcome: 'failed', attempt_at: new Date().toISOString(), snapshot_id: null}),
  }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {recorded: true});
  assert.equal(writes, 1);
});
