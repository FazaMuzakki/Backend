import express from 'express';
import { 
    createTask, 
    getTasks, 
    getTaskById, 
    updateTaskStatus, 
    deleteTask 
} from '../controllers/tasks.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';

const router = express.Router();

router.use(authenticate); // Apply authentication to all task routes

router.post('/', createTask);
router.get('/', getTasks);
router.get('/:id', getTaskById);
router.put('/:id/status', updateTaskStatus);
router.delete('/:id', deleteTask);

export default router;
