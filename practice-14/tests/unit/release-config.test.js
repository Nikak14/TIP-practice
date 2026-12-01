import assert from 'node:assert/strict';
import test from 'node:test';
import { readConfig } from '../../src/config.js';
const env = { DATABASE_URL: 'postgresql://test' };
test('readConfig читает API_HOST и отклоняет пробельное значение', () => {
  assert.equal(readConfig({ ...env, API_HOST: '0.0.0.0' }).host, '0.0.0.0');
  assert.throws(() => readConfig({ ...env, API_HOST: ' ' }), /API_HOST/);
  for (const host of ['', ' localhost', 'local host', 'localhost ', 'x'.repeat(256)]) {
    assert.throws(() => readConfig({ ...env, API_HOST: host }), /API_HOST/);
  }
  assert.equal(readConfig({ ...env, API_HOST: 'x'.repeat(255) }).host.length, 255);
});
test('readConfig применяет безопасные значения NODE_ENV, LOG_LEVEL и RELEASE_VERSION', () => {
  const c = readConfig(env);
  assert.equal(c.environment, 'development');
  assert.equal(c.logLevel, 'info');
  assert.equal(c.releaseVersion, '0.0.0-local');
  assert.equal(c.host, '127.0.0.1');
  assert.equal(c.bodyLimitBytes, 16384);
});
test('readConfig отклоняет неизвестные environment, log level и release version', () => {
  for (const field of ['NODE_ENV', 'LOG_LEVEL']) {
    assert.throws(() => readConfig({ ...env, [field]: 'invalid' }), new RegExp(field));
  }
  for (const version of ['', '1 0', 'v1/0', 'x'.repeat(65)]) {
    assert.throws(() => readConfig({ ...env, RELEASE_VERSION: version }), /RELEASE_VERSION/);
  }
  for (const version of ['1.0.0', 'v1.0.0-rc_1', 'x'.repeat(64)]) {
    assert.equal(readConfig({ ...env, RELEASE_VERSION: version }).releaseVersion, version);
  }
  for (const value of ['0', '-1', '1.5', 'abc', '1048577']) {
    assert.throws(
      () => readConfig({ ...env, JSON_BODY_LIMIT_BYTES: value }),
      /JSON_BODY_LIMIT_BYTES/,
    );
  }
});
test('readConfig запрещает ENABLE_DEBUG_RESET=true в production', () => {
  assert.throws(
    () => readConfig({ ...env, NODE_ENV: 'production', ENABLE_DEBUG_RESET: 'true' }),
    /production/,
  );
  assert.equal(readConfig({ ...env, NODE_ENV: 'production' }).enableDebugReset, false);
});
