import { User } from '../models/User.js';
import { escapeRegex } from '../utils/sanitize.js';

export async function findById(id, selectFields = '') {
  return selectFields ? User.findById(id).select(selectFields) : User.findById(id);
}

export async function findByEmail(email, selectFields = '') {
  const q = User.findOne({ email: String(email).trim().toLowerCase() });
  return selectFields ? q.select(selectFields) : q;
}

export async function findByHandle(handle, selectFields = '') {
  const q = User.findOne({ handle: String(handle).trim().toLowerCase() });
  return selectFields ? q.select(selectFields) : q;
}

export async function createUser(data) {
  return User.create(data);
}

export async function searchUsers({ search, role, limit = 100 } = {}) {
  const query = {};
  if (role) query.role = role;
  if (search && search.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    query.$or = [{ name: rx }, { handle: rx }, { email: rx }, { role: rx }];
  }
  return User.find(query).sort({ createdAt: -1 }).limit(limit);
}
