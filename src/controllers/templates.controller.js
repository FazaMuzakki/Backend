import { query } from '../db/index.js';

// Create a template with optional subtasks
export const createTemplate = async (req, res) => {
    try {
        const userId = req.user.id;
        const { name, description, is_public, subtasks } = req.body;

        if (!name) {
            return res.status(400).json({ error: 'Template name is required' });
        }

        // We should use a transaction to insert template and subtasks
        await query('BEGIN');

        const templateResult = await query(
            `INSERT INTO templates (created_by, name, description, is_public) 
             VALUES ($1, $2, $3, $4) RETURNING *`,
            [userId, name, description || '', is_public || false]
        );

        const newTemplate = templateResult.rows[0];
        let newSubtasks = [];

        if (subtasks && Array.isArray(subtasks) && subtasks.length > 0) {
            // Bulk insert subtasks
            for (let i = 0; i < subtasks.length; i++) {
                const sub = subtasks[i];
                const stResult = await query(
                    `INSERT INTO template_subtasks (template_id, title, energy_type, energy_cost, sort_order)
                     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
                    [
                        newTemplate.id,
                        sub.title,
                        sub.energy_type || 'drain',
                        sub.energy_cost || 0,
                        sub.sort_order || i
                    ]
                );
                newSubtasks.push(stResult.rows[0]);
            }
        }

        await query('COMMIT');

        res.status(201).json({
            message: 'Template created successfully',
            template: newTemplate,
            subtasks: newSubtasks
        });
    } catch (error) {
        await query('ROLLBACK');
        console.error('Error creating template:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Get all templates (user's own templates + public templates)
export const getTemplates = async (req, res) => {
    try {
        const userId = req.user.id;

        const result = await query(
            `SELECT t.*, u.name as creator_name
             FROM templates t
             JOIN users u ON t.created_by = u.id
             WHERE t.created_by = $1 OR t.is_public = TRUE
             ORDER BY t.created_at DESC`,
            [userId]
        );

        res.json({ templates: result.rows });
    } catch (error) {
        console.error('Error fetching templates:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Get a specific template by ID with its subtasks
export const getTemplateById = async (req, res) => {
    try {
        const userId = req.user.id;
        const templateId = req.params.id;

        const templateResult = await query(
            `SELECT * FROM templates WHERE id = $1 AND (created_by = $2 OR is_public = TRUE)`,
            [templateId, userId]
        );

        if (templateResult.rows.length === 0) {
            return res.status(404).json({ error: 'Template not found or unauthorized' });
        }

        const subtasksResult = await query(
            `SELECT * FROM template_subtasks WHERE template_id = $1 ORDER BY sort_order ASC`,
            [templateId]
        );

        res.json({
            template: templateResult.rows[0],
            subtasks: subtasksResult.rows
        });
    } catch (error) {
        console.error('Error fetching template:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Update a template (Only allowed by creator)
export const updateTemplate = async (req, res) => {
    try {
        const userId = req.user.id;
        const templateId = req.params.id;
        const { name, description, is_public } = req.body;

        const result = await query(
            `UPDATE templates 
             SET name = COALESCE($1, name), 
                 description = COALESCE($2, description), 
                 is_public = COALESCE($3, is_public),
                 updated_at = NOW()
             WHERE id = $4 AND created_by = $5 RETURNING *`,
            [name, description, is_public, templateId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Template not found or unauthorized to edit' });
        }

        res.json({ message: 'Template updated successfully', template: result.rows[0] });
    } catch (error) {
        console.error('Error updating template:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Delete a template
export const deleteTemplate = async (req, res) => {
    try {
        const userId = req.user.id;
        const templateId = req.params.id;

        const result = await query(
            `DELETE FROM templates WHERE id = $1 AND created_by = $2 RETURNING *`,
            [templateId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Template not found or unauthorized to delete' });
        }

        res.json({ message: 'Template deleted successfully' });
    } catch (error) {
        console.error('Error deleting template:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};
