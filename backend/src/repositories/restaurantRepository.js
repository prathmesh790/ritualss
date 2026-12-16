import { Restaurant } from '../models/Restaurant.js';
import { escapeRegex } from '../utils/sanitize.js';

export async function findRestaurants({ includeInactive = false } = {}) {
  const query = includeInactive ? {} : { active: true };
  return Restaurant.find(query).sort({ createdAt: 1 }).lean();
}

export async function findById(id) {
  return Restaurant.findById(id);
}

export async function findByName(name) {
  const clean = String(name || '').trim();
  if (!clean) return null;
  return Restaurant.findOne({ name: new RegExp(`^${escapeRegex(clean)}$`, 'i') });
}

export async function findByManagerEmail(email) {
  return Restaurant.findOne({ managerEmail: String(email).trim().toLowerCase() });
}

export async function findByManager({ id, email }) {
  const conditions = [];
  if (id) conditions.push({ managerId: id });
  if (email) conditions.push({ managerEmail: String(email).trim().toLowerCase() });
  if (!conditions.length) return null;
  return Restaurant.findOne(conditions.length === 1 ? conditions[0] : { $or: conditions });
}

export async function createRestaurant(data) {
  return Restaurant.create(data);
}
