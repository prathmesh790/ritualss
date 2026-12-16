import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../../src/config/database.js';
import { ACCOUNT_STATUS, ROLES } from '../../src/constants/index.js';
import { setEmailTransportForTesting } from '../../src/integrations/email.js';
import { AdditionalCharge } from '../../src/models/AdditionalCharge.js';
import { Product } from '../../src/models/Product.js';
import { Restaurant } from '../../src/models/Restaurant.js';
import { User } from '../../src/models/User.js';
import { inrToPaise } from '../../src/utils/money.js';

let mongod = null;

export const capturedEmails = [];

export function installMockEmailTransport({ shouldFail = false } = {}) {
  capturedEmails.length = 0;
  setEmailTransportForTesting({
    async sendMail(mail) {
      if (shouldFail) {
        throw new Error('Simulated SMTP error');
      }
      capturedEmails.push(mail);
      return { messageId: `mock-${Date.now()}` };
    },
  });
}

export async function startTestDatabase() {
  mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await connectDatabase(uri);
  return uri;
}

export async function clearTestDatabase() {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

export async function stopTestDatabase() {
  await disconnectDatabase();
  if (mongod) {
    await mongod.stop();
    mongod = null;
  }
}

export async function createVerifiedUser({
  name,
  handle,
  email,
  password = 'TestPass#2026',
  role = ROLES.CUSTOMER,
  status,
}) {
  const passwordHash = await bcrypt.hash(password, 10);
  const resolvedStatus =
    status || (role === ROLES.CUSTOMER ? ACCOUNT_STATUS.VERIFIED : ACCOUNT_STATUS.ACTIVE);
  return User.create({
    name,
    handle: handle.startsWith('@') ? handle.toLowerCase() : `@${handle.toLowerCase()}`,
    email: email.toLowerCase(),
    passwordHash,
    role,
    status: resolvedStatus,
    initials: name.slice(0, 2).toUpperCase(),
  });
}

export async function seedStoreAndProducts({
  name = 'Canteen Express',
  deliveryFeeInr = 40,
  managerEmail = 'manager@rituals.local',
} = {}) {
  const restaurant = await Restaurant.create({
    name,
    meetingContext: 'Central Quad',
    deliveryFeePaise: inrToPaise(deliveryFeeInr),
    managerEmail,
    active: true,
  });

  const chai = await Product.create({
    restaurantId: restaurant._id,
    storeName: restaurant.name,
    name: 'Masala Bun & Chai',
    pricePaise: inrToPaise(45),
    description: 'Warm bun & chai',
    available: true,
  });

  const soldOut = await Product.create({
    restaurantId: restaurant._id,
    storeName: restaurant.name,
    name: 'Bombay Sandwich',
    pricePaise: inrToPaise(95),
    description: 'Unavailable item',
    available: false,
  });

  await AdditionalCharge.findOneAndUpdate(
    { key: 'platform_fee' },
    { $set: { key: 'platform_fee', label: 'Platform Fee', amountPaise: 500, active: true } },
    { upsert: true }
  );

  return { restaurant, chai, soldOut };
}
