import { FollowRelationship } from '../models/FollowRelationship.js';

export async function existsFollow(followerId, followedId) {
  const doc = await FollowRelationship.findOne({ followerId, followedId }).select('_id').lean();
  return Boolean(doc);
}

export async function createFollow(followerId, followedId) {
  return FollowRelationship.findOneAndUpdate(
    { followerId, followedId },
    { $setOnInsert: { followerId, followedId } },
    { upsert: true, new: true }
  );
}

export async function deleteFollow(followerId, followedId) {
  return FollowRelationship.deleteOne({ followerId, followedId });
}

export async function findFollowingUsers(followerId) {
  return FollowRelationship.find({ followerId })
    .populate('followedId', 'name handle initials bio status role')
    .sort({ createdAt: -1 })
    .lean();
}

export async function findFollowerIds(followedId) {
  const rows = await FollowRelationship.find({ followedId }).select('followerId').lean();
  return rows.map((r) => String(r.followerId));
}

export async function countFollowers(userId) {
  return FollowRelationship.countDocuments({ followedId: userId });
}

export async function countFollowing(userId) {
  return FollowRelationship.countDocuments({ followerId: userId });
}
