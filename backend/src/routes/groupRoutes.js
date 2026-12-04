import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import * as groupController from '../controllers/groupOrderController.js';
import { authenticate, authorizeRoles } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  createGroupSchema,
  groupIdParamSchema,
  joinGroupSchema,
  updateGroupItemsSchema,
} from '../validators/groupValidators.js';

const router = Router();

router.use(authenticate, authorizeRoles(ROLES.CUSTOMER));

router.get('/', groupController.listGroups);
router.post('/', validate(createGroupSchema), groupController.createGroup);
router.get('/:id', validate(groupIdParamSchema), groupController.getGroup);
router.get('/:id/otp', validate(groupIdParamSchema), groupController.getGroupOtp);
router.post('/:id/join', validate(joinGroupSchema), groupController.joinGroup);
router.put('/:id/items', validate(updateGroupItemsSchema), groupController.updateItems);
router.delete('/:id/leave', validate(groupIdParamSchema), groupController.leaveGroup);
router.post('/:id/close', validate(groupIdParamSchema), groupController.closeGroup);

export default router;
