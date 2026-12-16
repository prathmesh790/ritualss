import '../fixtures/setupEnv.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { ROLES } from '../../src/constants/index.js';
import { GroupOrder } from '../../src/models/GroupOrder.js';
import { closeExpiredGroups } from '../../src/services/groupOrderService.js';
import {
  clearTestDatabase,
  createVerifiedUser,
  seedStoreAndProducts,
  startTestDatabase,
  stopTestDatabase,
} from '../fixtures/testDb.js';

const app = createApp();

async function loginAs(email) {
  const res = await request(app).post('/api/auth/login').send({
    email,
    password: 'TestPass#2026',
  });
  assert.equal(res.status, 200);
  return res.body.data.token;
}

test.before(async () => {
  await startTestDatabase();
});

test.beforeEach(async () => {
  await clearTestDatabase();
});

test.after(async () => {
  await stopTestDatabase();
});

test('Individual order checkout snapshots platform fee, rejects unavailable items, and supports idempotency', async () => {
  await createVerifiedUser({ name: 'Ananya', handle: '@ananya', email: 'ananya@college.edu' });
  const { chai, soldOut } = await seedStoreAndProducts();
  const token = await loginAs('ananya@college.edu');

  // Unavailable item rejected
  const badCart = await request(app)
    .post('/api/cart/items')
    .set('Authorization', `Bearer ${token}`)
    .send({ productId: String(soldOut._id), qty: 1 });
  assert.equal(badCart.status, 422);

  // Add valid item
  const addCart = await request(app)
    .post('/api/cart/items')
    .set('Authorization', `Bearer ${token}`)
    .send({ productId: String(chai._id), qty: 2 });
  assert.equal(addCart.status, 200);
  assert.equal(addCart.body.data.subtotal, 90);
  assert.equal(addCart.body.data.platformFee, 5);
  assert.equal(addCart.body.data.deliveryFee, 40);
  assert.equal(addCart.body.data.individualTotal, 135);

  // Place individual order with idempotency key
  const order1 = await request(app)
    .post('/api/orders')
    .set('Authorization', `Bearer ${token}`)
    .send({
      meetingPoint: 'Admin Block Arch',
      offlinePaymentMode: 'Cash at meeting point',
      idempotencyKey: 'idem-order-1',
    });
  assert.equal(order1.status, 201);
  assert.equal(order1.body.data.total, 135);
  assert.equal(order1.body.data.otp, undefined);

  const order2 = await request(app)
    .post('/api/orders')
    .set('Authorization', `Bearer ${token}`)
    .send({
      meetingPoint: 'Admin Block Arch',
      offlinePaymentMode: 'Cash at meeting point',
      idempotencyKey: 'idem-order-1',
    });
  assert.equal(order2.status, 200);
  assert.equal(order2.body.data.id, order1.body.data.id);

  // Owner can retrieve private OTP
  const otpRes = await request(app)
    .get(`/api/orders/${order1.body.data.id}/otp`)
    .set('Authorization', `Bearer ${token}`);
  assert.equal(otpRes.status, 200);
  assert.match(otpRes.body.data.otp, /^\d{4}$/);
});

test('Group order lifecycle: follower-only notifications, join/fee-split, non-follower rejection, OTP privacy, and backend deadline closure', async () => {
  await createVerifiedUser({ name: 'Rohan Host', handle: '@rohan', email: 'rohan@college.edu' });
  await createVerifiedUser({ name: 'Follower One', handle: '@f1', email: 'f1@college.edu' });
  await createVerifiedUser({ name: 'Follower Two', handle: '@f2', email: 'f2@college.edu' });
  await createVerifiedUser({ name: 'Non Follower', handle: '@stranger', email: 'stranger@college.edu' });
  const { restaurant, chai } = await seedStoreAndProducts({ deliveryFeeInr: 50 });

  const hostToken = await loginAs('rohan@college.edu');
  const f1Token = await loginAs('f1@college.edu');
  const f2Token = await loginAs('f2@college.edu');
  const strangerToken = await loginAs('stranger@college.edu');

  // f1 and f2 follow host; stranger does not
  await request(app).post('/api/users/@rohan/follow').set('Authorization', `Bearer ${f1Token}`);
  await request(app).post('/api/users/@rohan/follow').set('Authorization', `Bearer ${f2Token}`);

  // Host creates group order (delivery fee ₹50 = 5000p)
  const createRes = await request(app)
    .post('/api/groups')
    .set('Authorization', `Bearer ${hostToken}`)
    .send({
      storeId: String(restaurant._id),
      meetingPoint: 'Admin Block Arch',
      windowMinutes: 15,
      offlinePaymentMode: 'UPI on handoff (Offline)',
      items: [{ productId: String(chai._id), qty: 1 }],
    });
  assert.equal(createRes.status, 201);
  const groupId = createRes.body.data.id;
  assert.equal(createRes.body.data.otp, undefined);
  assert.equal(createRes.body.data.deliveryOtp, undefined);

  // Follower notifications persisted; stranger has zero notifications
  const f1Notifs = await request(app).get('/api/notifications').set('Authorization', `Bearer ${f1Token}`);
  assert.equal(f1Notifs.body.data.length, 1);
  const strangerNotifs = await request(app).get('/api/notifications').set('Authorization', `Bearer ${strangerToken}`);
  assert.equal(strangerNotifs.body.data.length, 0);

  // Stranger cannot join group
  const strangerJoin = await request(app)
    .post(`/api/groups/${groupId}/join`)
    .set('Authorization', `Bearer ${strangerToken}`)
    .send({ items: [{ productId: String(chai._id), qty: 1 }] });
  assert.equal(strangerJoin.status, 403);

  // Follower 1 joins
  const f1Join = await request(app)
    .post(`/api/groups/${groupId}/join`)
    .set('Authorization', `Bearer ${f1Token}`)
    .send({ items: [{ productId: String(chai._id), qty: 1 }] });
  assert.equal(f1Join.status, 200);

  // Duplicate join rejected
  const dupJoin = await request(app)
    .post(`/api/groups/${groupId}/join`)
    .set('Authorization', `Bearer ${f1Token}`)
    .send({ items: [{ productId: String(chai._id), qty: 1 }] });
  assert.equal(dupJoin.status, 409);

  // Follower 2 joins -> 3 participants sharing 5000p => [1667, 1667, 1666]
  const f2Join = await request(app)
    .post(`/api/groups/${groupId}/join`)
    .set('Authorization', `Bearer ${f2Token}`)
    .send({ items: [{ productId: String(chai._id), qty: 2 }] });
  assert.equal(f2Join.status, 200);
  const shares = f2Join.body.data.participants.map((p) => p.deliverySharePaise);
  assert.deepEqual(shares, [1667, 1667, 1666]);

  // Host can view OTP, participants CANNOT
  const hostOtp = await request(app).get(`/api/groups/${groupId}/otp`).set('Authorization', `Bearer ${hostToken}`);
  assert.equal(hostOtp.status, 200);
  assert.match(hostOtp.body.data.otp, /^\d{4}$/);

  const partOtp = await request(app).get(`/api/groups/${groupId}/otp`).set('Authorization', `Bearer ${f1Token}`);
  assert.equal(partOtp.status, 403);

  // Simulate backend deadline passing -> group auto-closes and rejects late edits
  await GroupOrder.updateOne({ _id: groupId }, { $set: { deadlineAt: new Date(Date.now() - 1000) } });
  const lateUpdate = await request(app)
    .put(`/api/groups/${groupId}/items`)
    .set('Authorization', `Bearer ${f1Token}`)
    .send({ items: [{ productId: String(chai._id), qty: 3 }] });
  assert.equal(lateUpdate.status, 409);

  // Sweeping expired groups is idempotent
  await closeExpiredGroups();
  const detailAfter = await request(app).get(`/api/groups/${groupId}`).set('Authorization', `Bearer ${hostToken}`);
  assert.equal(detailAfter.status, 200);
  assert.equal(detailAfter.body.data.status, 'preparing');

  // Late leave rejected
  const lateLeave = await request(app)
    .delete(`/api/groups/${groupId}/leave`)
    .set('Authorization', `Bearer ${f1Token}`);
  assert.equal(lateLeave.status, 409);
});

test('replaceCart merges duplicate productId entries cleanly', async () => {
  await createVerifiedUser({ name: 'Cart User', handle: '@cartu', email: 'cartu@college.edu' });
  const { chai } = await seedStoreAndProducts();
  const token = await loginAs('cartu@college.edu');

  const res = await request(app)
    .put('/api/cart')
    .set('Authorization', `Bearer ${token}`)
    .send({
      items: [
        { productId: String(chai._id), qty: 2 },
        { productId: String(chai._id), qty: 3 },
      ],
    });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.items.length, 1);
  assert.equal(res.body.data.items[0].qty, 5);
});
