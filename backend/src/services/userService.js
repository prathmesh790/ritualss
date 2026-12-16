import { ACCOUNT_STATUS, ROLES } from '../constants/index.js';
import * as followRepo from '../repositories/followRepository.js';
import * as userRepo from '../repositories/userRepository.js';
import { badRequest, notFound } from '../utils/AppError.js';
import { computeInitials, normalizeHandle } from '../utils/sanitize.js';

/**
 * Return authenticated user's safe profile along with follower/following counts.
 */
export async function getMyProfile(userId) {
  const user = await userRepo.findById(userId);
  if (!user) throw notFound('User not found.');

  const [followersCount, followingCount] = await Promise.all([
    followRepo.countFollowers(user._id),
    followRepo.countFollowing(user._id),
  ]);

  return {
    ...user.toSafeSession(),
    followersCount,
    followingCount,
  };
}

/**
 * Update only permitted profile fields (`name`, `bio`) — role/handle/email/status are immutable here.
 */
export async function updateMyProfile(userId, { name, bio }) {
  const user = await userRepo.findById(userId);
  if (!user) throw notFound('User not found.');

  if (typeof name === 'string') {
    user.name = name.trim();
    user.initials = computeInitials(user.name);
  }
  if (typeof bio === 'string') {
    user.bio = bio.trim();
  }

  await user.save();
  return user.toSafeSession();
}

/**
 * Exact public handle lookup returning strictly discovery-safe fields (never email/password).
 */
export async function lookupUserByExactHandle(currentUserId, rawHandle) {
  const cleanHandle = normalizeHandle(rawHandle);
  const target = await userRepo.findByHandle(cleanHandle);

  if (
    !target ||
    target.role !== ROLES.CUSTOMER ||
    target.status === ACCOUNT_STATUS.SUSPENDED ||
    target.status === ACCOUNT_STATUS.PENDING
  ) {
    throw notFound('No active campus account matched that exact User ID.');
  }

  if (String(target._id) === String(currentUserId)) {
    throw badRequest('You cannot look up and follow your own User ID.', [], 'SELF_LOOKUP');
  }

  const isFollowing = await followRepo.existsFollow(currentUserId, target._id);
  return {
    ...target.toPublicProfile(),
    isFollowing,
  };
}

export async function listFollowing(currentUserId) {
  const rows = await followRepo.findFollowingUsers(currentUserId);
  return rows
    .filter(
      (r) =>
        r.followedId &&
        r.followedId.role === ROLES.CUSTOMER &&
        r.followedId.status !== ACCOUNT_STATUS.SUSPENDED &&
        r.followedId.status !== ACCOUNT_STATUS.PENDING
    )
    .map((r) => ({
      id: String(r.followedId._id),
      name: r.followedId.name,
      handle: r.followedId.handle,
      initials: r.followedId.initials,
      bio: r.followedId.bio || '',
      isFollowing: true,
    }));
}

export async function followUser(currentUserId, rawHandle) {
  const cleanHandle = normalizeHandle(rawHandle);
  const target = await userRepo.findByHandle(cleanHandle);

  if (!target || target.status === ACCOUNT_STATUS.SUSPENDED || target.status === ACCOUNT_STATUS.PENDING) {
    throw notFound('Target user not found or ineligible.');
  }
  if (target.role !== ROLES.CUSTOMER) {
    throw badRequest('Only customer accounts can be followed.', [], 'INVALID_FOLLOW_TARGET');
  }
  if (String(target._id) === String(currentUserId)) {
    throw badRequest('You cannot follow your own account.', [], 'SELF_FOLLOW');
  }

  await followRepo.createFollow(currentUserId, target._id);
  return {
    ...target.toPublicProfile(),
    isFollowing: true,
  };
}

export async function unfollowUser(currentUserId, rawHandle) {
  const cleanHandle = normalizeHandle(rawHandle);
  const target = await userRepo.findByHandle(cleanHandle);
  if (!target) {
    throw notFound('Target user not found.');
  }
  await followRepo.deleteFollow(currentUserId, target._id);
  return {
    handle: target.handle,
    isFollowing: false,
  };
}
