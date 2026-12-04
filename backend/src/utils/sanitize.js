/**
 * Strip keys starting with '$' or containing '.' recursively to prevent NoSQL operator injection.
 */
export function stripMongoOperators(value) {
  if (Array.isArray(value)) {
    return value.map(stripMongoOperators);
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith('$') || k.includes('.')) continue;
      clean[k] = stripMongoOperators(v);
    }
    return clean;
  }
  return value;
}

/**
 * Normalize a public handle to lowercase '@handle'.
 */
export function normalizeHandle(raw) {
  const trimmed = String(raw || '').trim().toLowerCase();
  if (!trimmed) return '';
  return trimmed.startsWith('@') ? trimmed : `@${trimmed}`;
}

/**
 * Derive 2-letter uppercase initials from a display name.
 */
export function computeInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return 'US';
}

/**
 * Escape a string for safe literal RegExp usage.
 */
export function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
