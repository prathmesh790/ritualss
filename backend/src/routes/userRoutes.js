import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import * as userController from '../controllers/userController.js';
import { authenticate, authorizeRoles } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { handleParamSchema, lookupUserSchema, updateProfileSchema } from '../validators/userValidators.js';

const router = Router();

router.use(authenticate);

router.get('/me', userController.getMe);
router.patch('/me', validate(updateProfileSchema), userController.updateMe);

router.get('/lookup', authorizeRoles(ROLES.CUSTOMER), validate(lookupUserSchema), userController.lookup);
router.get('/following', authorizeRoles(ROLES.CUSTOMER), userController.getFollowing);
router.post('/:handle/follow', authorizeRoles(ROLES.CUSTOMER), validate(handleParamSchema), userController.follow);
router.delete('/:handle/follow', authorizeRoles(ROLES.CUSTOMER), validate(handleParamSchema), userController.unfollow);

export default router;
