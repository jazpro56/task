const Task = require('../models/Task');
const Transaction = require('../models/Transaction');
const Alert = require('../models/Alert');
const {
  createCalendarEvent,
  updateCalendarEvent,
} = require('../utils/googleCalendar');

const CATEGORY_ALERT_MAP = {
  jogging: 'jogging-reminder',
  tiktok: 'tiktok-time',
  forex: 'forex-session',
  academic: 'academic-due',
  diary: 'diary-prompt',
  other: 'task-reminder',
};

function computeScheduledEnd(scheduledStart, durationMinutes, scheduledEnd) {
  if (scheduledStart && durationMinutes && !scheduledEnd) {
    const start = new Date(scheduledStart);
    return new Date(start.getTime() + Number(durationMinutes) * 60000);
  }
  return scheduledEnd;
}

async function createTaskForUser(user, payload) {
  const taskData = { ...payload, user: user._id };
  taskData.scheduledEnd = computeScheduledEnd(
    taskData.scheduledStart,
    taskData.durationMinutes,
    taskData.scheduledEnd
  );

  const task = await Task.create(taskData);

  let calendarSynced = false;
  if (
    user.googleTokens?.refresh_token &&
    task.scheduledStart &&
    task.scheduledEnd
  ) {
    try {
      const event = await createCalendarEvent(user.googleTokens, {
        title: `[${task.category.toUpperCase()}] ${task.title}`,
        description: task.description,
        start: task.scheduledStart,
        end: task.scheduledEnd,
        timeZone: user.preferences?.timezone || 'Africa/Nairobi',
      });
      task.googleEventId = event.id;
      await task.save();
      calendarSynced = true;
    } catch (gErr) {
      console.error('Google Calendar sync failed:', gErr.message);
    }
  }

  let reminderCreated = false;
  if (task.scheduledStart) {
    const reminderTime = new Date(task.scheduledStart.getTime() - 15 * 60000);
    await Alert.create({
      user: user._id,
      type: CATEGORY_ALERT_MAP[task.category] || 'task-reminder',
      title: `Upcoming: ${task.title}`,
      message: `Your ${task.category} task starts in 15 minutes.`,
      relatedId: task._id,
      relatedModel: 'Task',
      scheduledFor: reminderTime,
    });
    reminderCreated = true;
  }

  return { task, calendarSynced, reminderCreated };
}

async function updateTaskForUser(user, taskId, updates) {
  let task = await Task.findOne({ _id: taskId, user: user._id });
  if (!task) return null;

  const payload = { ...updates };
  const nextStart = payload.scheduledStart || task.scheduledStart;
  const nextDuration = payload.durationMinutes ?? task.durationMinutes;
  if (payload.scheduledStart || payload.durationMinutes) {
    payload.scheduledEnd = computeScheduledEnd(
      nextStart,
      nextDuration,
      payload.scheduledEnd
    );
  }

  task = await Task.findByIdAndUpdate(taskId, payload, {
    new: true,
    runValidators: true,
  });

  if (task.googleEventId && user.googleTokens?.refresh_token) {
    try {
      await updateCalendarEvent(user.googleTokens, task.googleEventId, {
        title: `[${task.category.toUpperCase()}] ${task.title}`,
        description: task.description,
        start: task.scheduledStart,
        end: task.scheduledEnd,
        timeZone: user.preferences?.timezone || 'Africa/Nairobi',
      });
    } catch (gErr) {
      console.error('Google update failed:', gErr.message);
    }
  }

  return task;
}

async function createTransactionForUser(user, payload) {
  const transaction = await Transaction.create({
    ...payload,
    user: user._id,
  });

  let alert = null;
  if (transaction.type === 'expense') {
    const threshold = user.preferences?.expenseAlertThreshold ?? 50000;
    if (transaction.amount >= threshold) {
      alert = await Alert.create({
        user: user._id,
        type: 'expense-threshold',
        title: 'Large Expense Alert',
        message: `You spent UGX ${Number(transaction.amount).toLocaleString()} on ${transaction.category}: ${
          transaction.description || 'No description'
        }`,
        relatedId: transaction._id,
        relatedModel: 'Transaction',
      });
    }
  }

  return { transaction, alert };
}

async function getDashboardContextForUser(userId, options = {}) {
  const limit = Math.min(Number(options.limit) || 20, 50);
  const taskFilter = { user: userId };
  if (options.category) taskFilter.category = options.category;
  if (options.status) taskFilter.status = options.status;

  const [tasks, transactions, alerts, forexTrades, diaryEntries] =
    await Promise.all([
      Task.find(taskFilter).sort({ scheduledStart: 1, createdAt: -1 }).limit(limit),
      Transaction.find({ user: userId }).sort({ date: -1 }).limit(limit),
      Alert.find({ user: userId, isRead: false })
        .sort({ createdAt: -1 })
        .limit(15),
      Task.find({ user: userId, category: 'forex' })
        .sort({ createdAt: -1 })
        .limit(20),
      Task.find({ user: userId, category: 'diary' })
        .sort({ createdAt: -1 })
        .limit(15),
    ]);

  const income = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const expense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const forexSummary = {
    totalTrades: forexTrades.length,
    wins: forexTrades.filter((t) => (t.forexJournal?.profitLoss || 0) > 0).length,
    losses: forexTrades.filter((t) => (t.forexJournal?.profitLoss || 0) < 0).length,
    totalPnL: forexTrades.reduce(
      (sum, t) => sum + (t.forexJournal?.profitLoss || 0),
      0
    ),
  };

  return {
    tasks: tasks.map((t) => ({
      id: t._id.toString(),
      title: t.title,
      category: t.category,
      status: t.status,
      priority: t.priority,
      scheduledStart: t.scheduledStart,
      durationMinutes: t.durationMinutes,
      subject: t.subject,
      dueDate: t.dueDate,
      mood: t.mood,
      forexJournal: t.forexJournal,
      description: t.description,
      tags: t.tags,
    })),
    financeSummary: {
      income,
      expense,
      balance: income - expense,
      recentTransactions: transactions.slice(0, 12).map((t) => ({
        id: t._id.toString(),
        type: t.type,
        amount: t.amount,
        category: t.category,
        description: t.description,
        paymentMethod: t.paymentMethod,
        date: t.date,
      })),
    },
    forexSummary,
    recentDiaryMoods: diaryEntries.map((d) => ({
      id: d._id.toString(),
      title: d.title,
      mood: d.mood,
      date: d.createdAt,
      tags: d.tags,
    })),
    unreadAlerts: alerts.map((a) => ({
      id: a._id.toString(),
      type: a.type,
      title: a.title,
      message: a.message,
      createdAt: a.createdAt,
    })),
  };
}

module.exports = {
  createTaskForUser,
  updateTaskForUser,
  createTransactionForUser,
  getDashboardContextForUser,
};
