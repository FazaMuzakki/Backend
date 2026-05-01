import express from 'express';
import { getEnergyLogs, getDailyEnergySummary } from '../controllers/energy.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';

const router = express.Router();

router.use(authenticate);

router.get('/logs', getEnergyLogs);
router.get('/summary', getDailyEnergySummary);

export default router;
