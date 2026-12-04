import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import * as notificationController from '../controllers/notificationController.js';
import { authenticate, authorizeRoles } from '../middlewares/auth.js';

const router = Router();

router.use(authenticate, authorizeRoles(ROLES.CUSTOMER));

router.get('/', notificationController.listNotifications);
router.patch('/read-all', notificationController.markAllRead);
router.patch('/:id/read', notificationController.markRead);

export default router;
