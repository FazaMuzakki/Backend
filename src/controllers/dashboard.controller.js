import { query } from '../db/index.js';

// Get tasks filtered by user's current energy (Bento Grid view)
export const getDashboardTasks = async (req, res) => {
    try {
        const userId = req.user.id;

        const result = await query(
            `SELECT * FROM v_dashboard_tasks 
             WHERE user_id = $1 AND is_visible = TRUE
             ORDER BY priority DESC, deadline ASC NULLS LAST`,
            [userId]
        );

        res.json({ dashboard_tasks: result.rows });
    } catch (error) {
        console.error('Error fetching dashboard tasks:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};
