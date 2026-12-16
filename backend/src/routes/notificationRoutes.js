import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import * as notificationController from '../controllers/notificationController.js';
import { authenticate, authorizeRoles } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { idParamSchema } from '../validators/adminValidators.js';

const router = Router();

router.use(authenticate, authorizeRoles(ROLES.CUSTOMER));

router.get('/', notificationController.listNotifications);
router.patch('/read-all', notificationController.markAllRead);
router.patch('/:id/read', validate(idParamSchema), notificationController.markRead);

export default router;
