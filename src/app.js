import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

// Route imports
import userRoutes from './routes/users.routes.js';
import templateRoutes from './routes/templates.routes.js';
import taskRoutes from './routes/tasks.routes.js';
import energyRoutes from './routes/energy.routes.js';
import focusRoutes from './routes/focus.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/users', userRoutes);
app.use('/api/templates', templateRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/energy', energyRoutes);
app.use('/api/focus', focusRoutes);
app.use('/api/dashboard', dashboardRoutes);

// Root Endpoint
app.get('/', (req, res) => {
    res.json({ message: 'Welcome to Ben-To-Do API' });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Something went wrong on the server!' });
});

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

export default app;
