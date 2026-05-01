import { query } from '../db/index.js';

// Create a new task (main or subtask)
export const createTask = async (req, res) => {
    try {
        const userId = req.user.id;
        const { parent_task_id, template_id, title, description, task_type, energy_type, energy_cost, priority, deadline } = req.body;

        if (!title) {
            return res.status(400).json({ error: 'Title is required' });
        }

        const result = await query(
            `INSERT INTO tasks (user_id, parent_task_id, template_id, title, description, task_type, energy_type, energy_cost, priority, deadline) 
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
            [
                userId, 
                parent_task_id || null, 
                template_id || null, 
                title, 
                description || '', 
                task_type || 'subtask', 
                energy_type || 'drain', 
                energy_cost || 0, 
                priority || 0, 
                deadline || null
            ]
        );

        res.status(201).json({ message: 'Task created successfully', task: result.rows[0] });
    } catch (error) {
        console.error('Error creating task:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Get all tasks for user
export const getTasks = async (req, res) => {
    try {
        const userId = req.user.id;
        const { status, task_type } = req.query;

        let queryStr = `SELECT * FROM tasks WHERE user_id = $1`;
        let queryParams = [userId];
        let paramCount = 1;

        if (status) {
            paramCount++;
            queryStr += ` AND status = $${paramCount}`;
            queryParams.push(status);
        }

        if (task_type) {
            paramCount++;
            queryStr += ` AND task_type = $${paramCount}`;
            queryParams.push(task_type);
        }

        queryStr += ` ORDER BY created_at DESC`;

        const result = await query(queryStr, queryParams);

        res.json({ tasks: result.rows });
    } catch (error) {
        console.error('Error fetching tasks:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Get task by ID
export const getTaskById = async (req, res) => {
    try {
        const userId = req.user.id;
        const taskId = req.params.id;

        const result = await query('SELECT * FROM tasks WHERE id = $1 AND user_id = $2', [taskId, userId]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Task not found' });
        }

        res.json({ task: result.rows[0] });
    } catch (error) {
        console.error('Error fetching task:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Update Task status & handle energy logic
export const updateTaskStatus = async (req, res) => {
    try {
        const userId = req.user.id;
        const taskId = req.params.id;
        const { status } = req.body;

        if (!status) {
            return res.status(400).json({ error: 'Status is required' });
        }

        await query('BEGIN');

        // Fetch current task
        const taskRes = await query('SELECT * FROM tasks WHERE id = $1 AND user_id = $2 FOR UPDATE', [taskId, userId]);
        if (taskRes.rows.length === 0) {
            await query('ROLLBACK');
            return res.status(404).json({ error: 'Task not found' });
        }

        const task = taskRes.rows[0];
        const oldStatus = task.status;

        if (oldStatus === status) {
            await query('ROLLBACK');
            return res.json({ message: 'Task is already in this status', task });
        }

        let completedAt = task.completed_at;
        if (status === 'done' && oldStatus !== 'done') {
            completedAt = new Date();
        } else if (status !== 'done' && oldStatus === 'done') {
            completedAt = null; // Un-doing the task
        }

        // Update the task status
        const updatedTaskRes = await query(
            `UPDATE tasks SET status = $1, completed_at = $2, updated_at = NOW() 
             WHERE id = $3 RETURNING *`,
            [status, completedAt, taskId]
        );

        const updatedTask = updatedTaskRes.rows[0];

        // Process Energy Changes if task is subtask and changing to/from 'done'
        if (task.task_type === 'subtask' && task.energy_type !== 'neutral' && task.energy_cost > 0) {
            
            // Get current user energy
            const userRes = await query('SELECT current_energy, max_energy FROM users WHERE id = $1 FOR UPDATE', [userId]);
            const user = userRes.rows[0];
            let newEnergy = user.current_energy;
            let energyDelta = 0;
            let actionType = '';

            // Transitioning TO Done
            if (status === 'done' && oldStatus !== 'done') {
                actionType = 'task_done';
                if (task.energy_type === 'drain') {
                    energyDelta = -task.energy_cost;
                } else if (task.energy_type === 'rest') {
                    energyDelta = task.energy_cost;
                }
            }
            // Transitioning FROM Done (Undoing)
            else if (oldStatus === 'done' && status !== 'done') {
                actionType = 'task_undone';
                if (task.energy_type === 'drain') {
                    energyDelta = task.energy_cost; // Give energy back
                } else if (task.energy_type === 'rest') {
                    energyDelta = -task.energy_cost; // Take energy away
                }
            }

            if (energyDelta !== 0) {
                newEnergy = Math.max(0, Math.min(user.max_energy, user.current_energy + energyDelta));
                
                // Adjust delta if we hit boundaries (so log reflects actual change)
                const actualDelta = newEnergy - user.current_energy;

                if (actualDelta !== 0) {
                    // Update user energy
                    await query('UPDATE users SET current_energy = $1 WHERE id = $2', [newEnergy, userId]);

                    // Insert Energy Log
                    await query(
                        `INSERT INTO energy_logs (user_id, task_id, energy_before, energy_after, energy_delta, action_type)
                         VALUES ($1, $2, $3, $4, $5, $6)`,
                        [userId, taskId, user.current_energy, newEnergy, actualDelta, actionType]
                    );
                }
            }
        }

        await query('COMMIT');
        res.json({ message: 'Task status updated successfully', task: updatedTask });
    } catch (error) {
        await query('ROLLBACK');
        console.error('Error updating task status:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Delete Task
export const deleteTask = async (req, res) => {
    try {
        const userId = req.user.id;
        const taskId = req.params.id;

        const result = await query('DELETE FROM tasks WHERE id = $1 AND user_id = $2 RETURNING *', [taskId, userId]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Task not found' });
        }

        res.json({ message: 'Task deleted successfully' });
    } catch (error) {
        console.error('Error deleting task:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};
