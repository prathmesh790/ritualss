import { Restaurant } from '../models/Restaurant.js';

export async function findRestaurants({ includeInactive = false } = {}) {
  const query = includeInactive ? {} : { active: true };
  return Restaurant.find(query).sort({ createdAt: 1 }).lean();
}

export async function findById(id) {
  return Restaurant.findById(id);
}

export async function findByName(name) {
  return Restaurant.findOne({ name: String(name).trim() });
}

export async function findByManagerEmail(email) {
  return Restaurant.findOne({ managerEmail: String(email).trim().toLowerCase() });
}

export async function createRestaurant(data) {
  return Restaurant.create(data);
}
