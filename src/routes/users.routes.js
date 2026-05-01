import express from 'express';
import { registerUser, loginUser, getProfile } from '../controllers/users.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';

const router = express.Router();

router.post('/register', registerUser);
router.post('/login', loginUser);
router.get('/me', authenticate, getProfile);

export default router;
