import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  X,
  Paperclip,
  Mic,
  Square,
  Send,
  RotateCcw,
  CheckCircle2,
  FileText,
  Volume2,
  AlertTriangle,
  Loader2,
  ArrowUpRight,
} from 'lucide-react';
import { getAiStatus, runAiCommand } from '../services/api';

const QUICK_PROMPTS = [
  "How's my Forex P&L vs my diary mood?",
  'Log UGX 65,000 dinner on card & schedule 30m jog at 6pm',
  'What academic deadlines or alerts need attention?',
];

const CATEGORY_ROUTE_MAP = {
  forex: '/forex',
  diary: '/diary',
  academic: '/academic',
  jogging: '/tasks',
  tiktok: '/tasks',
  other: '/tasks',
};

function getActionRoute(action) {
  if (action.entityType === 'transaction') return '/finance';
  if (action.entityType === 'alert') return '/alerts';
  if (action.entityType === 'task') {
    return CATEGORY_ROUTE_MAP[action.category] || '/tasks';
  }
  return null;
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export default function CommandCenter({ open, onClose }) {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const [aiStatus, setAiStatus] = useState({ configured: true, model: 'gemini-4-hydrogen' });
  const [messages, setMessages] = useState([]);
  const [interactionId, setInteractionId] = useState(null);
  const [prompt, setPrompt] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    getAiStatus()
      .then((res) => setAiStatus(res.data))
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleFileSelected = async (file) => {
    if (!file) return;
    setError('');
    if (file.size > 12 * 1024 * 1024) {
      setError('File is too large. Keep attachments under 12 MB.');
      return;
    }

    const mimeType = file.type || 'application/octet-stream';
    const data = await fileToBase64(file);
    const previewUrl = mimeType.startsWith('image/')
      ? URL.createObjectURL(file)
      : null;

    setAttachment({
      name: file.name,
      mimeType,
      data,
      previewUrl,
      size: file.size,
    });
  };

  const toggleRecording = async () => {
    setError('');
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        const file = new File([blob], `voice-note.${mimeType.includes('webm') ? 'webm' : 'm4a'}`, {
          type: mimeType,
        });
        await handleFileSelected(file);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError('Microphone access denied or unavailable.');
    }
  };

  const clearAttachment = () => {
    if (attachment?.previewUrl) URL.revokeObjectURL(attachment.previewUrl);
    setAttachment(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleReset = () => {
    setMessages([]);
    setInteractionId(null);
    setError('');
    clearAttachment();
  };

  const handleSubmit = async (overridePrompt) => {
    const textToSend = (overridePrompt ?? prompt).trim();
    if ((!textToSend && !attachment) || loading) return;

    setError('');
    const currentAttachment = attachment;
    const userMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: textToSend || `Analyze ${currentAttachment?.name || 'attachment'}`,
      attachmentName: currentAttachment?.name,
      attachmentMime: currentAttachment?.mimeType,
      previewUrl: currentAttachment?.previewUrl,
    };

    setMessages((prev) => [...prev, userMessage]);
    if (!overridePrompt) setPrompt('');
    setAttachment(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setLoading(true);

    try {
      const res = await runAiCommand({
        prompt: textToSend,
        previousInteractionId: interactionId,
        attachment: currentAttachment
          ? {
              name: currentAttachment.name,
              mimeType: currentAttachment.mimeType,
              data: currentAttachment.data,
            }
          : undefined,
      });

      const data = res.data.data;
      setInteractionId(data.interactionId);
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-ai`,
          role: 'assistant',
          text: data.reply,
          actions: data.actions || [],
        },
      ]);

      const mutated = (data.actions || []).some(
        (a) => a.entityType !== 'context'
      );
      if (mutated) {
        window.dispatchEvent(new CustomEvent('dashboard:refresh'));
      }
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Could not reach Gemini Command Center.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm"
        onClick={onClose}
      />

      <aside
        className={`relative z-10 flex h-full w-full max-w-xl flex-col bg-white shadow-2xl transition-colors ${
          dragOver ? 'ring-4 ring-inset ring-primary-500 bg-primary-50/30' : ''
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={async (e) => {
          e.preventDefault();
          setDragOver(false);
          const file = e.dataTransfer.files?.[0];
          if (file) await handleFileSelected(file);
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary-600 to-indigo-600 text-white shadow-sm">
              <Sparkles size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Gemini Command Center
              </h2>
              <p className="text-xs text-slate-500">
                Multimodal · {aiStatus.model}
                {interactionId ? ' · Stateful thread' : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {messages.length > 0 && (
              <button
                onClick={handleReset}
                title="New conversation"
                className="btn-ghost px-2.5 py-1.5 text-xs"
              >
                <RotateCcw size={14} /> Reset
              </button>
            )}
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Missing Key Notice */}
        {!aiStatus.configured && (
          <div className="mx-5 mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">GEMINI_API_KEY missing in server/.env</p>
              <p className="mt-0.5">
                Add <code>GEMINI_API_KEY=your_key</code> to <code>server/.env</code> and restart the server.
              </p>
            </div>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <div className="space-y-5 pt-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-semibold text-slate-800">
                  Drop a file, record a voice note, or type a command
                </p>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                  <li>
                    <span className="font-medium text-slate-800">Receipt photo:</span>{' '}
                    Extracts merchant & total, logs Finance transaction, triggers threshold alerts.
                  </li>
                  <li>
                    <span className="font-medium text-slate-800">TradingView screenshot:</span>{' '}
                    Logs Forex journal entry + critiques setup & risk.
                  </li>
                  <li>
                    <span className="font-medium text-slate-800">Syllabus / PDF / Voice note:</span>{' '}
                    Creates Academic tasks, Diary mood entries, or Calendar events.
                  </li>
                </ul>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Try a command
                </p>
                <div className="flex flex-col gap-2">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleSubmit(q)}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 transition hover:border-primary-300 hover:bg-primary-50/50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${
                  m.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-primary-600 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-800'
                  }`}
                >
                  {m.previewUrl && (
                    <img
                      src={m.previewUrl}
                      alt={m.attachmentName || 'Attachment'}
                      className="mb-2 max-h-44 rounded-lg object-cover"
                    />
                  )}
                  {!m.previewUrl && m.attachmentName && (
                    <div className="mb-2 flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 text-xs">
                      {m.attachmentMime?.startsWith('audio/') ? (
                        <Volume2 size={14} />
                      ) : (
                        <FileText size={14} />
                      )}
                      <span className="truncate">{m.attachmentName}</span>
                    </div>
                  )}
                  <p className="whitespace-pre-wrap">{m.text}</p>
                </div>

                {m.actions?.length > 0 && (
                  <div className="mt-2 flex max-w-[92%] flex-wrap gap-1.5">
                    {m.actions.map((action, idx) => {
                      const route = getActionRoute(action);
                      return (
                        <button
                          key={`${m.id}-act-${idx}`}
                          type="button"
                          onClick={() => {
                            if (route) {
                              navigate(route);
                              onClose();
                            }
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                            action.entityType === 'context'
                              ? 'border-slate-200 bg-white text-slate-600'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          }`}
                        >
                          <CheckCircle2 size={12} className="shrink-0" />
                          <span>{action.summary}</span>
                          {route && <ArrowUpRight size={12} />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 size={15} className="animate-spin text-primary-600" />
              <span>Gemini is reasoning and updating your dashboard...</span>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Composer */}
        <div className="border-t border-slate-200 bg-white p-4">
          {attachment && (
            <div className="mb-3 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
              <div className="flex items-center gap-2.5 overflow-hidden">
                {attachment.previewUrl ? (
                  <img
                    src={attachment.previewUrl}
                    alt={attachment.name}
                    className="h-10 w-10 rounded-lg object-cover"
                  />
                ) : attachment.mimeType.startsWith('audio/') ? (
                  <Volume2 size={18} className="shrink-0 text-primary-600" />
                ) : (
                  <FileText size={18} className="shrink-0 text-primary-600" />
                )}
                <div className="truncate">
                  <p className="truncate text-xs font-medium text-slate-800">
                    {attachment.name}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {attachment.mimeType} · {(attachment.size / 1024).toFixed(0)} KB
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={clearAttachment}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X size={15} />
              </button>
            </div>
          )}

          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf,audio/*,text/csv,text/plain"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach receipt, chart, syllabus PDF, or audio"
              className="btn-secondary px-3 py-2.5"
              disabled={loading}
            >
              <Paperclip size={16} />
            </button>

            <button
              type="button"
              onClick={toggleRecording}
              title={recording ? 'Stop voice recording' : 'Record voice note'}
              className={`btn px-3 py-2.5 ${
                recording
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
              }`}
              disabled={loading}
            >
              {recording ? <Square size={16} /> : <Mic size={16} />}
            </button>

            <textarea
              rows={1}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder={
                recording
                  ? 'Recording voice note...'
                  : 'Ask Gemini or drop a receipt / chart / PDF...'
              }
              className="input max-h-28 min-h-[42px] resize-none py-2.5"
            />

            <button
              type="button"
              onClick={() => handleSubmit()}
              disabled={loading || (!prompt.trim() && !attachment)}
              className="btn-primary px-3.5 py-2.5"
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
