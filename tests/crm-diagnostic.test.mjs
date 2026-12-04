import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';

test('CRM diagnostic requires same-origin admin access, rate limits, and returns only safe results', async () => {
  const source = await readFile(new URL('../src/app/api/admin/crm-diagnostic/route.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS}}).outputText;
  let authorized = false, limited = false, calls = 0, failure = '';
  const dependencies = {
    '@/lib/adminAuth': {verifyAdminAccess: async () => {if (!authorized) throw Error('private'); return {email:'admin@example.test'};}},
    '@/lib/campaigns/security': {limitRequest: async () => {if (limited) throw Error('private');}},
    '@/lib/order-integrations/crm': {orderFieldTypes:{Name:['text']},prepareCrm: async () => {calls++; if (failure) throw Error(failure);}},
  };
  const testModule = {exports:{}};
  vm.runInThisContext('(function(require,module,exports){'+code+'\n})')(name=>dependencies[name], testModule, testModule.exports);
  const run = origin => testModule.exports.POST(new Request('https://example.test/api/admin/crm-diagnostic', {method:'POST',headers:origin?{origin}:{}}));
  assert.equal((await run('https://other.test')).status,403);
  assert.equal((await run('https://example.test')).status,403);
  assert.equal(calls,0);
  authorized = true;
  limited = true;
  assert.equal((await run('https://example.test')).status,429);
  assert.equal(calls,0);
  limited = false;
  assert.equal((await (await run('https://example.test')).json()).result,'CRM_CONNECTION_OK');
  for (const code of ['CRM_AUTHORIZATION','CRM_CONFIGURATION','CRM_FIELD_CONFIGURATION']) {
    failure = code;
    assert.equal((await (await run('https://example.test')).json()).result,code);
  }
  failure = 'CRM_FIELD_CONFIGURATION:Name';
  assert.equal((await (await run('https://example.test')).json()).result,'CRM_FIELD_INVALID:Name');
  failure = 'CRM_FIELDS_ZOHO_INVALID_MODULE';
  assert.equal((await (await run('https://example.test')).json()).result,'CRM_FIELDS_ZOHO_INVALID_MODULE');
  failure = 'CRM_FIELDS_HTTP_403';
  assert.equal((await (await run('https://example.test')).json()).result,'CRM_FIELDS_HTTP_403');
  failure = 'CRM_FIELD_CONFIGURATION:untrusted';
  assert.equal((await (await run('https://example.test')).json()).result,'CRM_CONNECTION_FAILED');
  failure = 'sensitive provider error';
  assert.deepEqual(await (await run('https://example.test')).json(),{result:'CRM_CONNECTION_FAILED'});
});
