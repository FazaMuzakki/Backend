import express from 'express';
import { 
    startFocusSession, 
    stopFocusSession, 
    getActiveFocusSession 
} from '../controllers/focus.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';

const router = express.Router();

router.use(authenticate);

router.post('/start', startFocusSession);
router.put('/:id/stop', stopFocusSession);
router.get('/active', getActiveFocusSession);

export default router;
