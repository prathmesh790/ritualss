import '../fixtures/setupEnv.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { DELIVERY_STATUS, ORDER_STATUS, ROLES } from '../../src/constants/index.js';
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

test('End-to-end fulfilment: Restaurant -> Delivery Assignment -> Sequential Status -> Host OTP Verification + RBAC + Audit', async () => {
  await createVerifiedUser({
    name: 'Admin User',
    handle: '@admin',
    email: 'admin@rituals.local',
    role: ROLES.ADMIN,
  });
  await createVerifiedUser({
    name: 'Canteen Manager',
    handle: '@mgr',
    email: 'manager@rituals.local',
    role: ROLES.RESTAURANT,
  });
  const driver1 = await createVerifiedUser({
    name: 'Vikram Driver',
    handle: '@vikram_del',
    email: 'delivery@rituals.local',
    role: ROLES.DELIVERY,
  });
  await createVerifiedUser({
    name: 'Other Driver',
    handle: '@other_del',
    email: 'other@rituals.local',
    role: ROLES.DELIVERY,
  });
  await createVerifiedUser({
    name: 'Customer Host',
    handle: '@cust',
    email: 'customer@rituals.local',
    role: ROLES.CUSTOMER,
  });

  const { chai } = await seedStoreAndProducts({ managerEmail: 'manager@rituals.local' });

  const adminToken = await loginAs('admin@rituals.local');
  const mgrToken = await loginAs('manager@rituals.local');
  const d1Token = await loginAs('delivery@rituals.local');
  const d2Token = await loginAs('other@rituals.local');
  const custToken = await loginAs('customer@rituals.local');

  // RBAC: customer cannot hit admin or restaurant endpoints
  const forbiddenAdmin = await request(app)
    .get('/api/admin/users')
    .set('Authorization', `Bearer ${custToken}`);
  assert.equal(forbiddenAdmin.status, 403);

  // Multer upload validation: reject invalid file type (.txt)
  const badUpload = await request(app)
    .post('/api/restaurant/products')
    .set('Authorization', `Bearer ${mgrToken}`)
    .field('name', 'Test Snack')
    .field('priceInr', '50')
    .attach('image', Buffer.from('not-an-image'), { filename: 'bad.txt', contentType: 'text/plain' });
  assert.equal(badUpload.status, 400);

  // Customer places order (platform fee = ₹5 snapshot)
  await request(app)
    .post('/api/cart/items')
    .set('Authorization', `Bearer ${custToken}`)
    .send({ productId: String(chai._id), qty: 1 });

  const orderRes = await request(app)
    .post('/api/orders')
    .set('Authorization', `Bearer ${custToken}`)
    .send({ meetingPoint: 'Main Gate', offlinePaymentMode: 'Cash at meeting point' });
  assert.equal(orderRes.status, 201);
  const orderId = orderRes.body.data.id;
  assert.equal(orderRes.body.data.platformFee, 5);

  // Admin changes platform fee to ₹12 -> existing order snapshot remains ₹5 (BR-10)
  const chargeUpdate = await request(app)
    .put('/api/admin/charges')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ amountInr: 12 });
  assert.equal(chargeUpdate.status, 200);

  const historyAfterCharge = await request(app)
    .get('/api/orders/history')
    .set('Authorization', `Bearer ${custToken}`);
  assert.equal(historyAfterCharge.body.data.individualOrders[0].platformFee, 5);

  // Restaurant views incoming orders (no OTP leaked) & advances status
  const restOrders = await request(app)
    .get('/api/restaurant/orders')
    .set('Authorization', `Bearer ${mgrToken}`);
  assert.equal(restOrders.status, 200);
  assert.equal(restOrders.body.data.length, 1);
  assert.equal(restOrders.body.data[0].otp, undefined);

  const prepRes = await request(app)
    .patch(`/api/restaurant/orders/${orderId}/status`)
    .set('Authorization', `Bearer ${mgrToken}`)
    .send({ status: ORDER_STATUS.PREPARING });
  assert.equal(prepRes.status, 200);

  const readyRes = await request(app)
    .patch(`/api/restaurant/orders/${orderId}/status`)
    .set('Authorization', `Bearer ${mgrToken}`)
    .send({ status: ORDER_STATUS.READY_FOR_PICKUP, deliveryBoyId: String(driver1._id) });
  assert.equal(readyRes.status, 200);

  // Driver 2 sees 0 assignments; Driver 1 sees 1 assignment (no OTP leaked)
  const d2List = await request(app)
    .get('/api/delivery/assignments')
    .set('Authorization', `Bearer ${d2Token}`);
  assert.equal(d2List.body.data.length, 0);

  const d1List = await request(app)
    .get('/api/delivery/assignments')
    .set('Authorization', `Bearer ${d1Token}`);
  assert.equal(d1List.body.data.length, 1);
  const assignmentId = d1List.body.data[0].id;
  assert.equal(d1List.body.data[0].otp, undefined);

  // Out-of-sequence transition rejected (Assigned -> Out for Delivery directly)
  const skipStep = await request(app)
    .patch(`/api/delivery/assignments/${assignmentId}/status`)
    .set('Authorization', `Bearer ${d1Token}`)
    .send({ status: DELIVERY_STATUS.OUT_FOR_DELIVERY });
  assert.equal(skipStep.status, 422);

  // Sequential: Assigned -> Picked Up -> Out for Delivery
  const step1 = await request(app)
    .patch(`/api/delivery/assignments/${assignmentId}/status`)
    .set('Authorization', `Bearer ${d1Token}`)
    .send({ status: DELIVERY_STATUS.PICKED_UP });
  assert.equal(step1.status, 200);

  const step2 = await request(app)
    .patch(`/api/delivery/assignments/${assignmentId}/status`)
    .set('Authorization', `Bearer ${d1Token}`)
    .send({ status: DELIVERY_STATUS.OUT_FOR_DELIVERY });
  assert.equal(step2.status, 200);

  // Fetch host OTP
  const otpRes = await request(app)
    .get(`/api/orders/${orderId}/otp`)
    .set('Authorization', `Bearer ${custToken}`);
  const hostOtp = otpRes.body.data.otp;

  // Unassigned driver cannot verify OTP
  const d2Verify = await request(app)
    .post(`/api/delivery/assignments/${assignmentId}/verify-otp`)
    .set('Authorization', `Bearer ${d2Token}`)
    .send({ otp: hostOtp });
  assert.equal(d2Verify.status, 403);

  // Wrong OTP rejected and increments attempt counter
  const wrongOtp = hostOtp === '0000' ? '1111' : '0000';
  const badVerify = await request(app)
    .post(`/api/delivery/assignments/${assignmentId}/verify-otp`)
    .set('Authorization', `Bearer ${d1Token}`)
    .send({ otp: wrongOtp });
  assert.equal(badVerify.status, 400);

  // Correct OTP completes delivery
  const okVerify = await request(app)
    .post(`/api/delivery/assignments/${assignmentId}/verify-otp`)
    .set('Authorization', `Bearer ${d1Token}`)
    .send({ otp: hostOtp });
  assert.equal(okVerify.status, 200);
  assert.equal(okVerify.body.data.status, DELIVERY_STATUS.DELIVERED);

  // Reuse of OTP rejected
  const reuseVerify = await request(app)
    .post(`/api/delivery/assignments/${assignmentId}/verify-otp`)
    .set('Authorization', `Bearer ${d1Token}`)
    .send({ otp: hostOtp });
  assert.equal(reuseVerify.status, 409);

  // Audit logs captured sensitive actions without leaking raw OTP
  const auditRes = await request(app)
    .get('/api/admin/audit-logs')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(auditRes.status, 200);
  assert.ok(auditRes.body.data.length >= 3);
  const serializedLogs = JSON.stringify(auditRes.body.data);
  assert.ok(!serializedLogs.includes(hostOtp), 'Audit logs must never include raw OTP');
});

test('Restaurant delivery staff endpoint, atomic driver validation, upload cleanup, and admin safeguards', async () => {
  const adminUser = await createVerifiedUser({
    name: 'Admin User',
    handle: '@admin',
    email: 'admin@rituals.local',
    role: ROLES.ADMIN,
  });
  await createVerifiedUser({
    name: 'Canteen Manager',
    handle: '@mgr',
    email: 'manager@rituals.local',
    role: ROLES.RESTAURANT,
  });
  const promotedCustomer = await createVerifiedUser({
    name: 'Promoted Driver',
    handle: '@promo_del',
    email: 'promo@rituals.local',
    role: ROLES.CUSTOMER,
  });
  await createVerifiedUser({
    name: 'Customer Host',
    handle: '@cust',
    email: 'customer@rituals.local',
    role: ROLES.CUSTOMER,
  });

  const { chai } = await seedStoreAndProducts({ managerEmail: 'manager@rituals.local' });
  const adminToken = await loginAs('admin@rituals.local');
  const mgrToken = await loginAs('manager@rituals.local');
  const custToken = await loginAs('customer@rituals.local');

  // Admin cannot suspend or demote self
  const selfSuspend = await request(app)
    .patch(`/api/admin/users/${adminUser._id}/status`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ status: 'Suspended' });
  assert.equal(selfSuspend.status, 400);

  const selfDemote = await request(app)
    .patch(`/api/admin/users/${adminUser._id}/role`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ role: ROLES.CUSTOMER });
  assert.equal(selfDemote.status, 400);

  // Duplicate restaurant name differing only by case is rejected
  const dupRest = await request(app)
    .post('/api/admin/restaurants')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      name: 'canteen express',
      meetingContext: 'South Gate',
      deliveryFeeInr: 30,
      managerEmail: 'other.mgr@rituals.local',
    });
  assert.equal(dupRest.status, 409);

  // Promoting a Verified customer to delivery normalizes status to Active
  const promoteRes = await request(app)
    .patch(`/api/admin/users/${promotedCustomer._id}/role`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ role: ROLES.DELIVERY });
  assert.equal(promoteRes.status, 200);
  assert.equal(promoteRes.body.data.status, 'Active');

  const mgrStaffRes = await request(app)
    .get('/api/restaurant/delivery-staff')
    .set('Authorization', `Bearer ${mgrToken}`);
  assert.equal(mgrStaffRes.status, 200);
  assert.equal(mgrStaffRes.body.data.length, 1);
  assert.equal(mgrStaffRes.body.data[0].handle, '@promo_del');
  assert.equal(mgrStaffRes.body.data[0].email, '');

  // Failed validation after Multer image upload must clean up the uploaded file
  const filesBefore = fs.existsSync(env.uploadDir) ? fs.readdirSync(env.uploadDir).length : 0;
  const badProductRes = await request(app)
    .post('/api/restaurant/products')
    .set('Authorization', `Bearer ${mgrToken}`)
    .field('name', 'A')
    .field('priceInr', '50')
    .attach('image', Buffer.from('fake-png-bytes'), { filename: 'test.png', contentType: 'image/png' });
  assert.equal(badProductRes.status, 400);
  const filesAfter = fs.existsSync(env.uploadDir) ? fs.readdirSync(env.uploadDir).length : 0;
  assert.equal(filesAfter, filesBefore);

  // Invalid deliveryBoyId on Ready for Pickup must NOT leave order status mutated
  await request(app)
    .post('/api/cart/items')
    .set('Authorization', `Bearer ${custToken}`)
    .send({ productId: String(chai._id), qty: 1 });
  const ordRes = await request(app)
    .post('/api/orders')
    .set('Authorization', `Bearer ${custToken}`)
    .send({ meetingPoint: 'Main Gate', offlinePaymentMode: 'Cash at meeting point' });
  const ordId = ordRes.body.data.id;

  await request(app)
    .patch(`/api/restaurant/orders/${ordId}/status`)
    .set('Authorization', `Bearer ${mgrToken}`)
    .send({ status: ORDER_STATUS.PREPARING });

  const badReady = await request(app)
    .patch(`/api/restaurant/orders/${ordId}/status`)
    .set('Authorization', `Bearer ${mgrToken}`)
    .send({ status: ORDER_STATUS.READY_FOR_PICKUP, deliveryBoyId: String(adminUser._id) });
  assert.equal(badReady.status, 404);

  const ordersAfterFail = await request(app)
    .get('/api/restaurant/orders')
    .set('Authorization', `Bearer ${mgrToken}`);
  assert.equal(ordersAfterFail.body.data[0].status, ORDER_STATUS.PREPARING);
});
