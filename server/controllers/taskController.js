const Task = require('../models/Task');
const {
  deleteCalendarEvent,
} = require('../utils/googleCalendar');
const {
  createTaskForUser,
  updateTaskForUser,
} = require('../services/dashboardService');

// @desc    Get all tasks for user
// @route   GET /api/tasks
exports.getTasks = async (req, res) => {
  try {
    const { category, status, from, to } = req.query;
    const filter = { user: req.user._id };

    if (category) filter.category = category;
    if (status) filter.status = status;
    if (from || to) {
      filter.scheduledStart = {};
      if (from) filter.scheduledStart.$gte = new Date(from);
      if (to) filter.scheduledStart.$lte = new Date(to);
    }

    const tasks = await Task.find(filter).sort({ scheduledStart: 1 });
    res.json({ success: true, count: tasks.length, data: tasks });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single task
// @route   GET /api/tasks/:id
exports.getTask = async (req, res) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, user: req.user._id });
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }
    res.json({ success: true, data: task });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create task
// @route   POST /api/tasks
exports.createTask = async (req, res) => {
  try {
    const { task } = await createTaskForUser(req.user, req.body);
    res.status(201).json({ success: true, data: task });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update task
// @route   PUT /api/tasks/:id
exports.updateTask = async (req, res) => {
  try {
    const task = await updateTaskForUser(req.user, req.params.id, req.body);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    res.json({ success: true, data: task });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete task
// @route   DELETE /api/tasks/:id
exports.deleteTask = async (req, res) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, user: req.user._id });
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    if (task.googleEventId && req.user.googleTokens?.refresh_token) {
      try {
        await deleteCalendarEvent(req.user.googleTokens, task.googleEventId);
      } catch (gErr) {
        console.error('Google delete failed:', gErr.message);
      }
    }

    await task.deleteOne();
    res.json({ success: true, message: 'Task deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get Forex journal summary
// @route   GET /api/tasks/forex/journal
exports.getForexJournal = async (req, res) => {
  try {
    const trades = await Task.find({
      user: req.user._id,
      category: 'forex',
      'forexJournal.pair': { $exists: true },
    }).sort({ scheduledStart: -1 });

    const summary = {
      totalTrades: trades.length,
      wins: trades.filter((t) => t.forexJournal?.profitLoss > 0).length,
      losses: trades.filter((t) => t.forexJournal?.profitLoss < 0).length,
      totalPnL: trades.reduce((sum, t) => sum + (t.forexJournal?.profitLoss || 0), 0),
    };

    res.json({ success: true, summary, trades });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
