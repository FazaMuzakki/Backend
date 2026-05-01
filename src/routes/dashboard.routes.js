import express from 'express';
import { getDashboardTasks } from '../controllers/dashboard.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';

const router = express.Router();

router.use(authenticate);

router.get('/tasks', getDashboardTasks);

export default router;
