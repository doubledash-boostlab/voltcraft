// Brankas sistem sungguhan: Keychain (macOS) dan DPAPI (Windows). Memakai nilai uji, lalu dibersihkan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { seal, unseal } from '../server/vault.mjs';

test('rahasia disimpan di brankas sistem dan bisa dibuka lagi', { skip: !['darwin', 'win32'].includes(process.platform) }, () => {
  const secret = `uji ' " spasi $ @ % & é ${'x'.repeat(200)}`;
  const saved = seal(secret, 'wirely-uji-sementara');
  try {
    assert.match(saved, /^vault:(keychain|dpapi):/);
    assert.ok(!saved.includes('spasi'));
    assert.equal(unseal(saved), secret);
  } finally {
    if (saved.startsWith('vault:keychain:')) spawnSync('/usr/bin/security', ['delete-generic-password', '-s', 'wirely', '-a', saved.split(':')[2]]);
  }
});
