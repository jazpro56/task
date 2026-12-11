const { GoogleGenAI } = require('@google/genai');
const Alert = require('../models/Alert');
const {
  createTaskForUser,
  updateTaskForUser,
  createTransactionForUser,
  getDashboardContextForUser,
} = require('./dashboardService');

const INTERACTION_MODEL = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';
const MODEL_FALLBACKS = Array.from(
  new Set([
    INTERACTION_MODEL,
    'gemini-4-neon',
    'gemini-4-carbon',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
  ])
);
const TTS_MODEL = 'gemini-3.8-flash-tts';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isModelUnavailableError(err) {
  const status = err?.status || err?.statusCode;
  if (status === 404) return true;
  const msg = String(err?.message || '');
  return /\b404\b|no longer available|not found/i.test(msg);
}

function isRetryableModelError(err) {
  const status = err?.status || err?.statusCode;
  if (status === 503 || status === 429) return true;
  const msg = String(err?.message || '');
  return /\b(503|429)\b|high demand|overloaded|unavailable|resource exhausted/i.test(
    msg
  );
}

async function createInteractionWithFallback(client, params, models = MODEL_FALLBACKS) {
  let lastError;
  for (let i = 0; i < models.length; i += 1) {
    const model = models[i];
    const requestParams = { ...params, model };
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const interaction = await client.interactions.create(requestParams);
        return { interaction, model };
      } catch (err) {
        lastError = err;
        if (isModelUnavailableError(err)) {
          break;
        }
        if (!isRetryableModelError(err)) {
          throw err;
        }
        // Brief backoff once on primary model, then move quickly to fallback models
        if (attempt === 0 && i === 0) {
          await sleep(600);
          continue;
        }
        break;
      }
    }
    console.warn(
      `Model ${model} unavailable (${lastError?.message}), trying next fallback...`
    );
  }
  throw lastError;
}

function getClient(apiVersion) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY is not configured in server/.env.'
    );
    err.statusCode = 503;
    throw err;
  }
  return apiVersion
    ? new GoogleGenAI({ apiKey, httpOptions: { apiVersion } })
    : new GoogleGenAI({ apiKey });
}

function buildTools() {
  return [
    {
      type: 'function',
      name: 'get_personal_context',
      description:
        'Fetch the user tasks, academic assignments, diary moods, forex journal summary, recent finance transactions, and unread alerts. Call this before answering questions about schedule, budget, trades, or mood patterns, or before updating a task when you need its ID.',
      parameters: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            enum: ['jogging', 'tiktok', 'forex', 'academic', 'diary', 'other'],
            description: 'Optional task category filter.',
          },
          status: {
            type: 'string',
            enum: ['pending', 'in-progress', 'completed', 'skipped', 'cancelled'],
            description: 'Optional task status filter.',
          },
          limit: {
            type: 'number',
            description: 'Maximum number of recent records to return (default 20).',
          },
        },
      },
    },
    {
      type: 'function',
      name: 'create_task',
      description:
        'Create a new task, scheduled session, forex trade journal entry, academic assignment, or diary entry. Scheduled tasks with scheduledStart + durationMinutes automatically sync to Google Calendar if connected and create a 15-minute reminder alert.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short task, trade, or entry title.' },
          description: { type: 'string', description: 'Details, trade setup notes, or diary body.' },
          category: {
            type: 'string',
            enum: ['jogging', 'tiktok', 'forex', 'academic', 'diary', 'other'],
            description: 'Task category.',
          },
          priority: {
            type: 'string',
            enum: ['low', 'medium', 'high'],
            description: 'Priority level (default medium).',
          },
          status: {
            type: 'string',
            enum: ['pending', 'in-progress', 'completed', 'skipped', 'cancelled'],
          },
          scheduledStart: {
            type: 'string',
            description: 'ISO 8601 datetime string for when the task starts.',
          },
          durationMinutes: {
            type: 'number',
            description: 'Duration in minutes (e.g. 30, 60).',
          },
          subject: {
            type: 'string',
            description: 'Course or subject name for academic tasks.',
          },
          dueDate: {
            type: 'string',
            description: 'ISO 8601 due date for academic assignments.',
          },
          mood: {
            type: 'string',
            enum: ['great', 'good', 'okay', 'bad', 'terrible'],
            description: 'Mood for diary entries.',
          },
          tags: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional tags.',
          },
          forexJournal: {
            type: 'object',
            description: 'Forex trade details when category is forex.',
            properties: {
              pair: { type: 'string', description: 'Currency pair e.g. EURUSD.' },
              direction: { type: 'string', enum: ['buy', 'sell'] },
              entryPrice: { type: 'number' },
              exitPrice: { type: 'number' },
              lotSize: { type: 'number' },
              profitLoss: { type: 'number' },
              strategy: { type: 'string' },
              notes: { type: 'string' },
            },
          },
        },
        required: ['title', 'category'],
      },
    },
    {
      type: 'function',
      name: 'update_task',
      description:
        'Update an existing task status, schedule, priority, or notes by taskId.',
      parameters: {
        type: 'object',
        properties: {
          taskId: { type: 'string', description: 'MongoDB ID of the task to update.' },
          title: { type: 'string' },
          description: { type: 'string' },
          status: {
            type: 'string',
            enum: ['pending', 'in-progress', 'completed', 'skipped', 'cancelled'],
          },
          priority: { type: 'string', enum: ['low', 'medium', 'high'] },
          scheduledStart: { type: 'string', description: 'New ISO 8601 start datetime.' },
          durationMinutes: { type: 'number' },
        },
        required: ['taskId'],
      },
    },
    {
      type: 'function',
      name: 'log_transaction',
      description:
        'Log an income or expense transaction (including from receipt images). Expenses at or above the user threshold automatically create an expense-threshold alert.',
      parameters: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['income', 'expense'] },
          amount: { type: 'number', description: 'Positive numeric amount.' },
          category: {
            type: 'string',
            description: 'Category e.g. food, transport, rent, salary, forex-profit, supplies.',
          },
          description: { type: 'string', description: 'Merchant or transaction description.' },
          paymentMethod: {
            type: 'string',
            enum: ['cash', 'card', 'mobile-money', 'bank', 'other'],
          },
          date: { type: 'string', description: 'ISO 8601 date string.' },
          tags: { type: 'array', items: { type: 'string' } },
        },
        required: ['type', 'amount', 'category'],
      },
    },
    {
      type: 'function',
      name: 'create_alert',
      description:
        'Create a proactive reminder or warning alert in the user Alerts inbox.',
      parameters: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: [
              'expense-threshold',
              'task-reminder',
              'forex-session',
              'jogging-reminder',
              'tiktok-time',
              'academic-due',
              'diary-prompt',
              'custom',
            ],
          },
          title: { type: 'string' },
          message: { type: 'string' },
          scheduledFor: { type: 'string', description: 'Optional ISO 8601 reminder time.' },
        },
        required: ['type', 'title', 'message'],
      },
    },
  ];
}

function buildSystemInstruction(user) {
  const now = new Date();
  const tz = user.preferences?.timezone || 'Africa/Nairobi';
  const currency = 'UGX';
  const threshold = user.preferences?.expenseAlertThreshold ?? 50000;

  return [
    'You are the AI Multimodal Command Center for a Personal Productivity Dashboard (Tasks, Forex Journal, Finance, Academic, Diary, Alerts, Google Calendar).',
    `Current server UTC time: ${now.toISOString()}. User timezone: ${tz}. User currency: ${currency} (Ugandan Shillings). Expense alert threshold: ${currency} ${Number(threshold).toLocaleString()}. Always display monetary amounts in UGX (never $ or USD unless the user explicitly asks for currency conversion).`,
    'When the user sends an image (receipt, TradingView chart, syllabus/assignment screenshot), PDF, or voice note, inspect it carefully and take real actions using tools rather than just describing what they could type.',
    'For receipts: extract merchant, line items summary, payment method if visible, date if visible, and call log_transaction.',
    'For Forex charts: identify pair, direction, approximate entry/exit/levels and setup observations, log a forex task with forexJournal, and offer a concise risk/strategy critique.',
    'For syllabi or assignment sheets: create separate academic tasks for each distinct assignment with subject, dueDate, and priority.',
    'For audio notes: transcribe/interpret the spoken request and log the matching diary entry (with inferred mood), task, or transaction.',
    'For questions across life domains (e.g. Forex P&L vs Diary mood, budget vs plans), call get_personal_context first and cite specific numbers from the returned data.',
    'Always convert relative dates/times ("today at 6pm", "tomorrow morning") to valid ISO 8601 timestamps anchored to the current time and user timezone.',
    'Keep final replies crisp, structured, and grounded in what tools actually returned.',
  ].join('\n');
}

function buildAttachmentPart(attachment) {
  if (!attachment?.data || !attachment?.mimeType) return null;
  const mimeType = attachment.mimeType.toLowerCase();

  if (mimeType.startsWith('image/')) {
    return { type: 'image', data: attachment.data, mime_type: mimeType };
  }
  if (mimeType.startsWith('audio/')) {
    return { type: 'audio', data: attachment.data, mime_type: mimeType };
  }
  if (
    mimeType === 'application/pdf' ||
    mimeType === 'text/csv' ||
    mimeType.includes('wordprocessingml') ||
    mimeType.includes('spreadsheetml') ||
    mimeType.includes('presentationml')
  ) {
    return { type: 'document', data: attachment.data, mime_type: mimeType };
  }
  if (mimeType.startsWith('text/')) {
    const decoded = Buffer.from(attachment.data, 'base64').toString('utf8');
    return {
      type: 'text',
      text: `Attached file (${attachment.name || mimeType}):\n${decoded.slice(0, 20000)}`,
    };
  }
  return null;
}

async function executeToolCall(user, step) {
  const args = step.arguments || {};

  if (step.name === 'get_personal_context') {
    const context = await getDashboardContextForUser(user._id, args);
    return {
      result: context,
      action: {
        tool: 'get_personal_context',
        entityType: 'context',
        summary: `Read ${context.tasks.length} tasks, ${context.financeSummary.recentTransactions.length} transactions, ${context.unreadAlerts.length} alerts`,
      },
    };
  }

  if (step.name === 'create_task') {
    const { task, calendarSynced } = await createTaskForUser(user, args);
    const extra = [];
    if (calendarSynced) extra.push('Calendar synced');
    if (task.forexJournal?.pair) extra.push(task.forexJournal.pair);
    if (task.mood) extra.push(`Mood: ${task.mood}`);
    return {
      result: {
        created: true,
        id: task._id.toString(),
        title: task.title,
        category: task.category,
        scheduledStart: task.scheduledStart,
        calendarSynced,
      },
      action: {
        tool: 'create_task',
        entityType: 'task',
        entityId: task._id.toString(),
        category: task.category,
        summary: `Created ${task.category} task: ${task.title}${
          extra.length ? ` (${extra.join(' · ')})` : ''
        }`,
      },
    };
  }

  if (step.name === 'update_task') {
    const { taskId, ...updates } = args;
    const task = await updateTaskForUser(user, taskId, updates);
    if (!task) {
      return {
        result: { updated: false, error: 'Task not found' },
        action: null,
      };
    }
    return {
      result: {
        updated: true,
        id: task._id.toString(),
        title: task.title,
        status: task.status,
        scheduledStart: task.scheduledStart,
      },
      action: {
        tool: 'update_task',
        entityType: 'task',
        entityId: task._id.toString(),
        category: task.category,
        summary: `Updated task: ${task.title} (${task.status})`,
      },
    };
  }

  if (step.name === 'log_transaction') {
    const { transaction, alert } = await createTransactionForUser(user, args);
    const currency = 'UGX';
    return {
      result: {
        logged: true,
        id: transaction._id.toString(),
        type: transaction.type,
        amount: transaction.amount,
        category: transaction.category,
        thresholdAlertTriggered: Boolean(alert),
      },
      action: {
        tool: 'log_transaction',
        entityType: 'transaction',
        entityId: transaction._id.toString(),
        summary: `Logged ${transaction.type}: ${currency} ${Number(transaction.amount).toLocaleString()} (${transaction.category})${
          alert ? ' · Alert triggered' : ''
        }`,
      },
    };
  }

  if (step.name === 'create_alert') {
    const alert = await Alert.create({
      user: user._id,
      type: args.type || 'custom',
      title: args.title,
      message: args.message,
      scheduledFor: args.scheduledFor ? new Date(args.scheduledFor) : undefined,
    });
    return {
      result: { created: true, id: alert._id.toString(), title: alert.title },
      action: {
        tool: 'create_alert',
        entityType: 'alert',
        entityId: alert._id.toString(),
        summary: `Created alert: ${alert.title}`,
      },
    };
  }

  return {
    result: { error: `Unknown tool: ${step.name}` },
    action: null,
  };
}

function extractOutputText(interaction) {
  if (interaction.output_text) return interaction.output_text;
  const textParts = [];
  for (const step of interaction.steps || []) {
    if (step.type === 'model_output') {
      for (const content of step.content || []) {
        if (content.type === 'text' && content.text) {
          textParts.push(content.text);
        }
      }
    }
  }
  return textParts.join('\n').trim();
}

async function runMultimodalCommand({
  user,
  prompt,
  previousInteractionId,
  attachment,
}) {
  const client = getClient();
  const tools = buildTools();
  const systemInstruction = buildSystemInstruction(user);

  const inputParts = [];
  const cleanPrompt = (prompt || '').trim();
  inputParts.push({
    type: 'text',
    text:
      cleanPrompt ||
      'Inspect this attached file and extract or log any relevant tasks, expenses, forex trades, or notes.',
  });

  const mediaPart = buildAttachmentPart(attachment);
  if (attachment && !mediaPart) {
    const err = new Error(
      `Unsupported attachment MIME type: ${attachment.mimeType || 'unknown'}`
    );
    err.statusCode = 400;
    throw err;
  }
  if (mediaPart) {
    inputParts.push(mediaPart);
  }

  let { interaction, model: activeModel } = await createInteractionWithFallback(
    client,
    {
      input: [
        {
          type: 'user_input',
          content: inputParts,
        },
      ],
      tools,
      system_instruction: systemInstruction,
      ...(previousInteractionId
        ? { previous_interaction_id: previousInteractionId }
        : {}),
    }
  );

  const actions = [];
  let iterations = 0;

  while (iterations < 6) {
    const functionCalls = (interaction.steps || []).filter(
      (step) => step.type === 'function_call'
    );
    if (functionCalls.length === 0) break;

    iterations += 1;
    const toolResults = [];
    for (const call of functionCalls) {
      try {
        const { result, action } = await executeToolCall(user, call);
        if (action) actions.push(action);
        toolResults.push({
          type: 'function_result',
          name: call.name,
          call_id: call.id,
          result: JSON.stringify(result),
        });
      } catch (toolErr) {
        toolResults.push({
          type: 'function_result',
          name: call.name,
          call_id: call.id,
          result: JSON.stringify({ error: toolErr.message }),
        });
      }
    }

    const next = await createInteractionWithFallback(
      client,
      {
        previous_interaction_id: interaction.id,
        input: toolResults,
        tools,
        system_instruction: systemInstruction,
      },
      [activeModel, ...MODEL_FALLBACKS.filter((m) => m !== activeModel)]
    );
    interaction = next.interaction;
    activeModel = next.model;
  }

  return {
    interactionId: interaction.id,
    reply: extractOutputText(interaction) || 'Done.',
    actions,
    model: activeModel,
  };
}

async function generateDailyBriefing({ user, speak = false }) {
  const client = getClient();
  const context = await getDashboardContextForUser(user._id, { limit: 25 });
  const currency = 'UGX';

  const briefingPrompt = [
    `Generate a concise, motivating personal daily briefing for ${user.name} (${currency}, Ugandan Shillings — express all monetary values in UGX, never $ or USD).`,
    'Highlight: (1) top priority/upcoming tasks & academic deadlines, (2) financial balance & unread alerts, and (3) one smart cross-domain insight connecting Forex performance, Diary mood, or habits if relevant.',
    'Format as 3-4 crisp bullet points in plain conversational language (no markdown tables) so it reads naturally aloud too.',
    `Live dashboard JSON:\n${JSON.stringify(context)}`,
  ].join('\n\n');

  const { interaction: textInteraction, model: usedModel } =
    await createInteractionWithFallback(client, {
      input: briefingPrompt,
    });

  const text = extractOutputText(textInteraction);
  let audio = null;
  let ttsWarning = null;

  if (speak && text) {
    try {
      const ttsClient = getClient('v1beta');
      const ttsInteraction = await ttsClient.interactions.create({
        model: TTS_MODEL,
        input: [
          {
            type: 'user_input',
            content: [
              {
                type: 'text',
                text,
                annotations: [
                  {
                    type: 'speech_metadata',
                    style: 'warm, clear, and energetic personal assistant',
                  },
                ],
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [{ voice: 'Kore' }],
        },
      });

      if (ttsInteraction.output_audio?.data) {
        audio = {
          data: ttsInteraction.output_audio.data,
          mimeType: ttsInteraction.output_audio.mime_type || 'audio/wav',
        };
      }
    } catch (ttsErr) {
      console.error('TTS briefing generation failed:', ttsErr.message);
      ttsWarning = ttsErr.message;
    }
  }

  return {
    text,
    audio,
    ttsWarning,
    model: usedModel,
    ttsModel: speak ? TTS_MODEL : null,
  };
}

module.exports = {
  runMultimodalCommand,
  generateDailyBriefing,
  INTERACTION_MODEL,
  TTS_MODEL,
};
