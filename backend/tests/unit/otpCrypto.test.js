import '../fixtures/setupEnv.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { decryptOtp, encryptOtp, generateNumericOtp, hashOtp, verifyOtpHash } from '../../src/utils/otpCrypto.js';

test('generateNumericOtp generates exact digit lengths', () => {
  const otp4 = generateNumericOtp(4);
  const otp6 = generateNumericOtp(6);
  assert.match(otp4, /^\d{4}$/);
  assert.match(otp6, /^\d{6}$/);
});

test('hashOtp and verifyOtpHash verify matching codes and reject mismatches', () => {
  const hash = hashOtp('4829');
  assert.equal(verifyOtpHash('4829', hash), true);
  assert.equal(verifyOtpHash('4828', hash), false);
  assert.equal(verifyOtpHash('', hash), false);
});

test('encryptOtp and decryptOtp round-trip host delivery OTPs safely', () => {
  const encrypted = encryptOtp('7314');
  assert.ok(!encrypted.includes('7314'));
  assert.equal(decryptOtp(encrypted), '7314');
  assert.equal(decryptOtp(null), null);
});
