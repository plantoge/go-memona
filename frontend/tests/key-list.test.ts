import test from 'node:test';
import assert from 'node:assert/strict';
import { keyIsActive, keyStatus, visibleKeys } from '../src/lib/key-list.ts';

test('list hides revoked keys without removing audit or rotation data', () => {
  const keys = [
    { id: 'current', revoked: false },
    { id: 'revoked', revoked: true },
    { id: 'expired', revoked: false, expires_at: '2000-01-01T00:00:00Z' },
  ];
  assert.deepEqual(visibleKeys(keys).map(key => key.id), ['current', 'expired']);
  assert.equal(keys.length, 3);
  assert.equal(keys[1].revoked, true);
  assert.deepEqual(visibleKeys([]), []);
  assert.deepEqual(visibleKeys([keys[1]]), []);
});

test('status reflects validity, not online activity; expiration boundary is inactive', () => {
  const now = Date.parse('2026-12-10T12:00:00Z');
  assert.equal(keyIsActive({ revoked: false }, now), true);
  assert.equal(keyIsActive({ revoked: true }, now), false);
  assert.equal(keyIsActive({ revoked: false, expires_at: '2026-12-10T12:00:01Z' }, now), true);
  assert.equal(keyIsActive({ revoked: false, expires_at: '2026-12-10T12:00:00Z' }, now), false);
  assert.equal(keyIsActive({ revoked: false, expires_at: '2000-01-01T00:00:00Z' }, now), false);
  assert.equal(keyIsActive({ revoked: false, expires_at: 'invalid' }, now), false);
  assert.equal(keyStatus({ revoked: false }), 'Aktif');
  assert.equal(keyStatus({ revoked: true }), 'Nonaktif');
  assert.equal(keyStatus({ revoked: false, expires_at: '2000-01-01T00:00:00Z' }), 'Nonaktif');
});
