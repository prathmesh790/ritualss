import { GroupOrder } from '../models/GroupOrder.js';
import { GroupParticipant } from '../models/GroupParticipant.js';

export async function createGroupOrder(data) {
  return GroupOrder.create(data);
}

export async function findGroupById(id, selectFields = '') {
  const q = GroupOrder.findById(id);
  return selectFields ? q.select(selectFields) : q;
}

export async function findOpenGroupsByHosts(hostIds) {
  return GroupOrder.find({
    status: 'open',
    deadlineAt: { $gt: new Date() },
    hostId: { $in: hostIds },
  })
    .sort({ deadlineAt: 1 })
    .lean();
}

export async function findExpiredOpenGroups(now = new Date()) {
  return GroupOrder.find({
    status: 'open',
    deadlineAt: { $lte: now },
  }).lean();
}

export async function atomicallyCloseOpenGroup(groupId, now = new Date()) {
  return GroupOrder.findOneAndUpdate(
    { _id: groupId, status: 'open' },
    { $set: { status: 'preparing', closedAt: now } },
    { new: true }
  );
}

export async function findParticipantsSorted(groupOrderId) {
  return GroupParticipant.find({ groupOrderId }).sort({ joinedAt: 1, userId: 1 });
}

export async function findParticipant(groupOrderId, userId) {
  return GroupParticipant.findOne({ groupOrderId, userId });
}

export async function createParticipant(data) {
  return GroupParticipant.create(data);
}

export async function deleteParticipant(groupOrderId, userId) {
  return GroupParticipant.deleteOne({ groupOrderId, userId });
}

export async function findParticipationsByUser(userId) {
  return GroupParticipant.find({ userId }).sort({ createdAt: -1 }).lean();
}

export async function countOpenGroups() {
  return GroupOrder.countDocuments({ status: 'open', deadlineAt: { $gt: new Date() } });
}
