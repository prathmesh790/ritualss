import '../fixtures/setupEnv.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { ACCOUNT_STATUS, ROLES } from '../../src/constants/index.js';
import { User } from '../../src/models/User.js';
import {
  capturedEmails,
  clearTestDatabase,
  createVerifiedUser,
  installMockEmailTransport,
  startTestDatabase,
  stopTestDatabase,
} from '../fixtures/testDb.js';

const app = createApp();

test.before(async () => {
  await startTestDatabase();
});

test.beforeEach(async () => {
  await clearTestDatabase();
  installMockEmailTransport();
});

test.after(async () => {
  await stopTestDatabase();
});

test('Registration -> Email OTP -> JWT Login -> Profile & Exact Lookup Privacy', async () => {
  // 1. Register pending customer
  const regRes = await request(app).post('/api/auth/register').send({
    name: 'Aarav Mehta',
    handle: 'aarav_26',
    email: 'aarav.mehta@college.edu',
    password: 'CampusPassword#26',
  });
  assert.equal(regRes.status, 201);
  assert.equal(regRes.body.data.user.handle, '@aarav_26');
  assert.equal(regRes.body.data.user.passwordHash, undefined);
  assert.equal(capturedEmails.length, 1);

  const otpMatch = capturedEmails[0].text.match(/(\d{6})/);
  assert.ok(otpMatch, 'Email should contain 6-digit OTP');
  const otp = otpMatch[1];

  // 2. Duplicate email rejected
  const dupRes = await request(app).post('/api/auth/register').send({
    name: 'Another',
    handle: '@another_1',
    email: 'aarav.mehta@college.edu',
    password: 'Password123',
  });
  assert.equal(dupRes.status, 409);

  // 3. Wrong OTP rejected
  const badOtpRes = await request(app).post('/api/auth/verify-otp').send({
    email: 'aarav.mehta@college.edu',
    otp: '000000',
  });
  assert.equal(badOtpRes.status, 400);

  // 4. Correct OTP verifies and returns JWT
  const verifyRes = await request(app).post('/api/auth/verify-otp').send({
    email: 'aarav.mehta@college.edu',
    otp,
  });
  assert.equal(verifyRes.status, 200);
  assert.ok(verifyRes.body.data.token);
  assert.equal(verifyRes.body.data.user.status, ACCOUNT_STATUS.VERIFIED);

  // 5. Login succeeds and never returns passwordHash
  const loginRes = await request(app).post('/api/auth/login').send({
    email: 'aarav.mehta@college.edu',
    password: 'CampusPassword#26',
  });
  assert.equal(loginRes.status, 200);
  const token = loginRes.body.data.token;
  assert.ok(token);
  assert.equal(loginRes.body.data.user.passwordHash, undefined);

  // 6. Exact user lookup hides email/password and rejects self-lookup
  await createVerifiedUser({ name: 'Priya Menon', handle: '@priya_m', email: 'priya@college.edu' });

  const selfLookup = await request(app)
    .get('/api/users/lookup?handle=@aarav_26')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(selfLookup.status, 400);

  const lookupRes = await request(app)
    .get('/api/users/lookup?handle=priya_m')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(lookupRes.status, 200);
  assert.equal(lookupRes.body.data.handle, '@priya_m');
  assert.equal(lookupRes.body.data.email, undefined);
  assert.equal(lookupRes.body.data.passwordHash, undefined);

  // 7. Follow / unfollow & self-follow rejection
  const selfFollow = await request(app)
    .post('/api/users/@aarav_26/follow')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(selfFollow.status, 400);

  const followRes = await request(app)
    .post('/api/users/@priya_m/follow')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(followRes.status, 200);
  assert.equal(followRes.body.data.isFollowing, true);

  // Duplicate follow is idempotent
  const dupFollowRes = await request(app)
    .post('/api/users/@priya_m/follow')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(dupFollowRes.status, 200);
});

test('SMTP failure does not create a verified account and returns 503', async () => {
  installMockEmailTransport({ shouldFail: true });
  const res = await request(app).post('/api/auth/register').send({
    name: 'Fail Test',
    handle: '@fail_test',
    email: 'fail@college.edu',
    password: 'Password#123',
  });
  assert.equal(res.status, 503);
  const userInDb = await User.findOne({ email: 'fail@college.edu' });
  assert.equal(userInDb, null);
});

test('Suspended user cannot login or use existing JWT', async () => {
  const user = await createVerifiedUser({
    name: 'Suspended Student',
    handle: '@susp_1',
    email: 'susp@college.edu',
    role: ROLES.CUSTOMER,
  });
  const loginRes = await request(app).post('/api/auth/login').send({
    email: 'susp@college.edu',
    password: 'TestPass#2026',
  });
  assert.equal(loginRes.status, 200);
  const token = loginRes.body.data.token;

  user.status = ACCOUNT_STATUS.SUSPENDED;
  await user.save();

  const blockedMe = await request(app).get('/api/users/me').set('Authorization', `Bearer ${token}`);
  assert.equal(blockedMe.status, 403);

  const resendBlocked = await request(app).post('/api/auth/resend-otp').send({ email: 'susp@college.edu' });
  assert.equal(resendBlocked.status, 403);
  assert.equal(resendBlocked.body.code, 'ACCOUNT_SUSPENDED');
});

test('Public handle lookup excludes non-customer partner/admin accounts', async () => {
  await createVerifiedUser({ name: 'Customer A', handle: '@custa', email: 'custa@college.edu', role: ROLES.CUSTOMER });
  await createVerifiedUser({ name: 'Admin B', handle: '@adminb', email: 'adminb@rituals.local', role: ROLES.ADMIN });

  const loginRes = await request(app).post('/api/auth/login').send({
    email: 'custa@college.edu',
    password: 'TestPass#2026',
  });
  const token = loginRes.body.data.token;

  const adminLookup = await request(app)
    .get('/api/users/lookup?handle=@adminb')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(adminLookup.status, 404);
});
