import * as userService from '../services/userService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const getMe = asyncHandler(async (req, res) => {
  const profile = await userService.getMyProfile(req.user.id);
  return sendSuccess(res, profile);
});

export const updateMe = asyncHandler(async (req, res) => {
  const updated = await userService.updateMyProfile(req.user.id, req.body);
  return sendSuccess(res, updated, 200, 'Profile updated.');
});

export const lookup = asyncHandler(async (req, res) => {
  const user = await userService.lookupUserByExactHandle(req.user.id, req.query.handle);
  return sendSuccess(res, user);
});

export const getFollowing = asyncHandler(async (req, res) => {
  const users = await userService.listFollowing(req.user.id);
  return sendSuccess(res, users);
});

export const follow = asyncHandler(async (req, res) => {
  const result = await userService.followUser(req.user.id, req.params.handle);
  return sendSuccess(res, result, 200, 'Followed user.');
});

export const unfollow = asyncHandler(async (req, res) => {
  const result = await userService.unfollowUser(req.user.id, req.params.handle);
  return sendSuccess(res, result, 200, 'Unfollowed user.');
});
