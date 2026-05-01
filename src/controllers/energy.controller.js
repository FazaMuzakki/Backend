import { query } from '../db/index.js';

// Get energy logs for the current user
export const getEnergyLogs = async (req, res) => {
    try {
        const userId = req.user.id;
        
        const result = await query(
            `SELECT el.*, t.title as task_title 
             FROM energy_logs el
             LEFT JOIN tasks t ON el.task_id = t.id
             WHERE el.user_id = $1 
             ORDER BY el.created_at DESC 
             LIMIT 50`,
            [userId]
        );

        res.json({ logs: result.rows });
    } catch (error) {
        console.error('Error fetching energy logs:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Get daily energy summary using the view
export const getDailyEnergySummary = async (req, res) => {
    try {
        const userId = req.user.id;
        const { limit = 7 } = req.query; // Default to last 7 days

        const result = await query(
            `SELECT * FROM v_daily_energy_summary 
             WHERE user_id = $1 
             ORDER BY log_date DESC 
             LIMIT $2`,
            [userId, limit]
        );

        res.json({ summaries: result.rows });
    } catch (error) {
        console.error('Error fetching daily energy summary:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};
