import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { getGoogleAuthUrl, saveGoogleTokens, getMe } from '../services/api';
import { Calendar, CheckCircle, Link as LinkIcon } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { formatUGX } from '../utils/currency';

export default function Settings() {
  const { user, setUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [connecting, setConnecting] = useState(false);
  const [message, setMessage] = useState('');

  // Handle Google OAuth callback params
  useEffect(() => {
    const google = searchParams.get('google');
    const access_token = searchParams.get('access_token');
    const refresh_token = searchParams.get('refresh_token');
    const expiry = searchParams.get('expiry');
    const error = searchParams.get('error');

    if (error) {
      setMessage('Google connection failed. Please try again.');
      setSearchParams({});
      return;
    }

    if (google === 'success' && access_token) {
      setConnecting(true);
      saveGoogleTokens({
        access_token,
        refresh_token: refresh_token || undefined,
        expiry_date: expiry ? Number(expiry) : undefined,
        token_type: 'Bearer',
        scope: 'https://www.googleapis.com/auth/calendar',
      })
        .then(() => {
          setMessage('Google Calendar connected successfully!');
          return getMe();
        })
        .then((res) => setUser(res.data.user))
        .catch(() => setMessage('Failed to save Google tokens'))
        .finally(() => {
          setConnecting(false);
          setSearchParams({});
        });
    }
  }, [searchParams, setSearchParams]);

  const connectGoogle = async () => {
    try {
      setConnecting(true);
      const res = await getGoogleAuthUrl();
      window.location.href = res.data.url;
    } catch (err) {
      setMessage(err.response?.data?.message || 'Could not start Google auth');
      setConnecting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <h2 className="text-2xl font-bold">Settings</h2>
        <p className="text-slate-500">Account & integrations</p>
      </div>

      {message && (
        <div
          className={`rounded-lg px-4 py-3 text-sm ${
            message.includes('success')
              ? 'bg-green-50 text-green-700'
              : 'bg-amber-50 text-amber-700'
          }`}
        >
          {message}
        </div>
      )}

      {/* Profile */}
      <div className="card">
        <h3 className="mb-4 font-semibold">Profile</h3>
        <div className="space-y-2 text-sm">
          <p>
            <span className="text-slate-500">Name:</span> {user?.name}
          </p>
          <p>
            <span className="text-slate-500">Email:</span> {user?.email}
          </p>
          <p>
            <span className="text-slate-500">Timezone:</span>{' '}
            {user?.preferences?.timezone || 'Africa/Nairobi'}
          </p>
          <p>
            <span className="text-slate-500">Expense alert threshold:</span>{' '}
            {formatUGX(user?.preferences?.expenseAlertThreshold || 50000)}
          </p>
        </div>
      </div>

      {/* Google Calendar */}
      <div className="card">
        <div className="mb-4 flex items-center gap-3">
          <Calendar className="text-primary-600" size={24} />
          <div>
            <h3 className="font-semibold">Google Calendar Sync</h3>
            <p className="text-sm text-slate-500">
              Automatically create events when you schedule tasks
            </p>
          </div>
        </div>

        {user?.hasGoogle ? (
          <div className="flex items-center gap-2 rounded-lg bg-green-50 px-4 py-3 text-green-700">
            <CheckCircle size={20} />
            <span className="font-medium">Connected</span>
          </div>
        ) : (
          <button
            onClick={connectGoogle}
            disabled={connecting}
            className="btn-primary"
          >
            <LinkIcon size={16} />
            {connecting ? 'Connecting…' : 'Connect Google Calendar'}
          </button>
        )}

        <p className="mt-3 text-xs text-slate-400">
          You need to create OAuth credentials in Google Cloud Console and set
          GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET in the server .env file.
          Redirect URI: http://localhost:5000/api/auth/google/callback
        </p>
      </div>
    </div>
  );
}