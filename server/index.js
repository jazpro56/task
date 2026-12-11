const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const dotenv = require('dotenv');
const cron = require('node-cron');
const connectDB = require('./config/db');
const Alert = require('./models/Alert');
const Task = require('./models/Task');

dotenv.config();

connectDB();

const app = express();

// Middleware
app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json({ limit: '20mb' }));
app.use(morgan('dev'));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/transactions', require('./routes/transactions'));
app.use('/api/alerts', require('./routes/alerts'));
app.use('/api/ai', require('./routes/ai'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Simple cron: every 5 minutes check for due task reminders that should fire
cron.schedule('*/5 * * * *', async () => {
  try {
    const now = new Date();
    const fiveMinAgo = new Date(now.getTime() - 5 * 60000);

    // Find alerts scheduled in the last 5 min window that are not yet "triggered" conceptually
    // (we already create them at task creation; this can expand for more complex logic)
    const dueAlerts = await Alert.find({
      scheduledFor: { $lte: now, $gte: fiveMinAgo },
      isRead: false,
    });

    if (dueAlerts.length > 0) {
      console.log(`[Cron] ${dueAlerts.length} reminder(s) due`);
    }
  } catch (err) {
    console.error('Cron error:', err.message);
  }
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: 'Server Error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
