import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { ACCOUNT_STATUS, ROLES } from '../constants/index.js';
import { AdditionalCharge } from '../models/AdditionalCharge.js';
import { Advertisement } from '../models/Advertisement.js';
import { FollowRelationship } from '../models/FollowRelationship.js';
import { Product } from '../models/Product.js';
import { Restaurant } from '../models/Restaurant.js';
import { User } from '../models/User.js';
import { inrToPaise } from '../utils/money.js';
import { computeInitials } from '../utils/sanitize.js';

async function seed() {
  await connectDatabase();

  const demoPassword = process.env.SEED_DEMO_PASSWORD || crypto.randomBytes(9).toString('base64url');
  const passwordHash = await bcrypt.hash(demoPassword, 10);

  const demoUsers = [
    {
      name: 'Platform Admin',
      handle: '@admin',
      email: 'admin@rituals.local',
      role: ROLES.ADMIN,
      status: ACCOUNT_STATUS.ACTIVE,
      bio: 'Rituals Operations & Governance',
    },
    {
      name: 'Canteen Express Manager',
      handle: '@canteen_mgr',
      email: 'manager@rituals.local',
      role: ROLES.RESTAURANT,
      status: ACCOUNT_STATUS.ACTIVE,
      bio: 'Partner Kitchen Operations',
    },
    {
      name: 'Vikram Singh',
      handle: '@vikram_del',
      email: 'delivery@rituals.local',
      role: ROLES.DELIVERY,
      status: ACCOUNT_STATUS.ACTIVE,
      bio: 'Campus Handoff Fleet',
    },
    {
      name: 'Ananya Sharma',
      handle: '@ananya_24',
      email: 'customer@rituals.local',
      role: ROLES.CUSTOMER,
      status: ACCOUNT_STATUS.VERIFIED,
      bio: 'B.Tech CSE · Block B Hostel',
    },
    {
      name: 'Rohan Verma',
      handle: '@rohan_cs',
      email: 'rohan.verma@college.edu',
      role: ROLES.CUSTOMER,
      status: ACCOUNT_STATUS.VERIFIED,
      bio: 'CS Final Year · Admin Block runs',
    },
    {
      name: 'Meera Nair',
      handle: '@meera_bio',
      email: 'meera.nair@college.edu',
      role: ROLES.CUSTOMER,
      status: ACCOUNT_STATUS.VERIFIED,
      bio: 'Biotech · Sports Complex evenings',
    },
  ];

  const userMap = new Map();
  for (const u of demoUsers) {
    const doc = await User.findOneAndUpdate(
      { email: u.email },
      {
        $setOnInsert: {
          ...u,
          passwordHash,
          initials: computeInitials(u.name),
        },
      },
      { upsert: true, new: true }
    );
    userMap.set(u.email, doc);
  }

  const ananya = userMap.get('customer@rituals.local');
  const rohan = userMap.get('rohan.verma@college.edu');
  const meera = userMap.get('meera.nair@college.edu');

  await FollowRelationship.findOneAndUpdate(
    { followerId: ananya._id, followedId: rohan._id },
    { $setOnInsert: { followerId: ananya._id, followedId: rohan._id } },
    { upsert: true }
  );
  await FollowRelationship.findOneAndUpdate(
    { followerId: ananya._id, followedId: meera._id },
    { $setOnInsert: { followerId: ananya._id, followedId: meera._id } },
    { upsert: true }
  );

  const restaurantsData = [
    {
      name: 'Canteen Express',
      meetingContext: 'Central Academic Quad',
      deliveryFeePaise: inrToPaise(40),
      managerEmail: 'manager@rituals.local',
      managerId: userMap.get('manager@rituals.local')._id,
      active: true,
    },
    {
      name: 'Juice & Fruit Bar',
      meetingContext: 'Sports Complex Pavilion',
      deliveryFeePaise: inrToPaise(40),
      managerEmail: 'juice.mgr@rituals.local',
      active: true,
    },
    {
      name: 'Campus Mart',
      meetingContext: 'Library Arcade',
      deliveryFeePaise: inrToPaise(30),
      managerEmail: 'mart.mgr@rituals.local',
      active: true,
    },
  ];

  const restMap = new Map();
  for (const r of restaurantsData) {
    const doc = await Restaurant.findOneAndUpdate(
      { name: r.name },
      { $setOnInsert: r },
      { upsert: true, new: true }
    );
    restMap.set(r.name, doc);
  }

  const productsData = [
    {
      storeName: 'Canteen Express',
      name: 'Masala Bun & Chai',
      pricePaise: inrToPaise(45),
      description: 'Warm spiced butter bun paired with fresh ginger-cardamom cutting chai.',
      available: true,
    },
    {
      storeName: 'Canteen Express',
      name: 'Paneer Tikka Roll',
      pricePaise: inrToPaise(110),
      description: 'Char-grilled paneer cubes, pickled onions, and mint mayo in a flaky paratha.',
      available: true,
    },
    {
      storeName: 'Canteen Express',
      name: 'Cold Coffee (350ml)',
      pricePaise: inrToPaise(75),
      description: 'Chilled espresso blend with cocoa drizzle, sealed for campus handoff.',
      available: true,
    },
    {
      storeName: 'Juice & Fruit Bar',
      name: 'Alphonso Mango Smoothie',
      pricePaise: inrToPaise(90),
      description: 'Thick chilled Alphonso mango blend with yogurt and toasted chia seeds.',
      available: true,
      visualTone: 'citrus',
    },
    {
      storeName: 'Campus Mart',
      name: 'Roasted Almonds (100g)',
      pricePaise: inrToPaise(120),
      description: 'Lightly salted California almonds in a resealable campus snack pouch.',
      available: true,
      visualTone: 'mart',
    },
  ];

  for (const p of productsData) {
    const rest = restMap.get(p.storeName);
    await Product.findOneAndUpdate(
      { restaurantId: rest._id, name: p.name },
      { $setOnInsert: { ...p, restaurantId: rest._id } },
      { upsert: true }
    );
  }

  await AdditionalCharge.findOneAndUpdate(
    { key: 'platform_fee' },
    { $setOnInsert: { key: 'platform_fee', label: 'Platform Fee', amountPaise: 500, active: true } },
    { upsert: true }
  );

  await Advertisement.findOneAndUpdate(
    { title: 'Canteen Express — Chai Hour Banner' },
    {
      $setOnInsert: {
        title: 'Canteen Express — Chai Hour Banner',
        subtitle: 'Fresh Masala Bun & Cutting Chai ready in 10 mins at Canteen Express.',
        placement: 'Customer Home',
        activeWindow: '4:00 PM – 6:30 PM IST',
        active: true,
      },
    },
    { upsert: true }
  );

  console.log('Seed completed successfully.');
  console.log('Local demo accounts provisioned (password for newly seeded accounts):', demoPassword);
  await disconnectDatabase();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
