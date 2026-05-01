import express from 'express';
import { 
    createTemplate, 
    getTemplates, 
    getTemplateById, 
    updateTemplate, 
    deleteTemplate 
} from '../controllers/templates.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';

const router = express.Router();

router.use(authenticate); // Apply authentication to all template routes

router.post('/', createTemplate);
router.get('/', getTemplates);
router.get('/:id', getTemplateById);
router.put('/:id', updateTemplate);
router.delete('/:id', deleteTemplate);

export default router;
