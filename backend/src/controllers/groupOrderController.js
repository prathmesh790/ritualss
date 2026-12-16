import * as groupService from '../services/groupOrderService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const listGroups = asyncHandler(async (req, res) => {
  const groups = await groupService.listOpenFollowerGroups(req.user.id);
  return sendSuccess(res, groups);
});

export const getGroup = asyncHandler(async (req, res) => {
  const group = await groupService.getGroupDetail(req.user.id, req.params.id);
  return sendSuccess(res, group);
});

export const createGroup = asyncHandler(async (req, res) => {
  const group = await groupService.createGroupOrder(req.user, req.body);
  return sendSuccess(res, group, 201, 'Group order created and followers notified.');
});

export const joinGroup = asyncHandler(async (req, res) => {
  const group = await groupService.joinGroup(req.user, req.params.id, req.body);
  return sendSuccess(res, group, 200, 'Joined group order.');
});

export const updateItems = asyncHandler(async (req, res) => {
  const group = await groupService.updateParticipantItems(req.user, req.params.id, req.body);
  return sendSuccess(res, group, 200, 'Participant items updated and fee split recalculated.');
});

export const leaveGroup = asyncHandler(async (req, res) => {
  const group = await groupService.leaveGroup(req.user.id, req.params.id);
  return sendSuccess(res, group, 200, 'Left group order.');
});

export const closeGroup = asyncHandler(async (req, res) => {
  const group = await groupService.hostCloseGroup(req.user.id, req.params.id);
  return sendSuccess(res, group, 200, 'Group closed and sent to the restaurant kitchen.');
});

export const getGroupOtp = asyncHandler(async (req, res) => {
  const otpPayload = await groupService.getHostGroupOtp(req.user.id, req.params.id);
  return sendSuccess(res, otpPayload);
});
