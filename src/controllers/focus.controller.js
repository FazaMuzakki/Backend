import { query } from '../db/index.js';

// Start a focus session
export const startFocusSession = async (req, res) => {
    try {
        const userId = req.user.id;
        const { task_id } = req.body;

        // Check if there's already a running session
        const activeCheck = await query(
            `SELECT id FROM focus_sessions WHERE user_id = $1 AND status = 'running'`,
            [userId]
        );

        if (activeCheck.rows.length > 0) {
            return res.status(400).json({ error: 'A focus session is already running' });
        }

        const result = await query(
            `INSERT INTO focus_sessions (user_id, task_id, status) VALUES ($1, $2, 'running') RETURNING *`,
            [userId, task_id || null]
        );

        res.status(201).json({ message: 'Focus session started', session: result.rows[0] });
    } catch (error) {
        console.error('Error starting focus session:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Stop or Cancel a focus session
export const stopFocusSession = async (req, res) => {
    try {
        const userId = req.user.id;
        const sessionId = req.params.id;
        const { status } = req.body; // 'completed' or 'cancelled'

        if (!status || !['completed', 'cancelled'].includes(status)) {
            return res.status(400).json({ error: 'Valid status (completed, cancelled) is required' });
        }

        const sessionResult = await query(
            `SELECT * FROM focus_sessions WHERE id = $1 AND user_id = $2`,
            [sessionId, userId]
        );

        if (sessionResult.rows.length === 0) {
            return res.status(404).json({ error: 'Focus session not found' });
        }

        const session = sessionResult.rows[0];

        if (session.status !== 'running') {
            return res.status(400).json({ error: 'Session is not running' });
        }

        // Calculate duration
        const startedAt = new Date(session.started_at);
        const endedAt = new Date();
        const durationSeconds = Math.floor((endedAt - startedAt) / 1000);

        const updateResult = await query(
            `UPDATE focus_sessions 
             SET status = $1, ended_at = $2, duration_seconds = $3 
             WHERE id = $4 RETURNING *`,
            [status, endedAt, durationSeconds, sessionId]
        );

        res.json({ message: `Focus session ${status}`, session: updateResult.rows[0] });
    } catch (error) {
        console.error('Error stopping focus session:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Get current active focus session
export const getActiveFocusSession = async (req, res) => {
    try {
        const userId = req.user.id;

        const result = await query(
            `SELECT * FROM focus_sessions WHERE user_id = $1 AND status = 'running'`,
            [userId]
        );

        if (result.rows.length === 0) {
            return res.json({ session: null });
        }

        res.json({ session: result.rows[0] });
    } catch (error) {
        console.error('Error fetching active focus session:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};
