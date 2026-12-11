import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const getErrorMessage = (err) => {
    const data = err.response?.data;
    const status = err.response?.status;
    const message = (data?.message || data?.error || '').toLowerCase();

    // Explicit backend messages (preferred)
    if (message.includes('email') && (message.includes('not found') || message.includes('incorrect') || message.includes('invalid'))) {
      return 'Incorrect email';
    }
    if (message.includes('password') && (message.includes('incorrect') || message.includes('invalid') || message.includes('wrong'))) {
      return 'Incorrect password';
    }
    if (message.includes('invalid credentials') || message.includes('invalid email or password')) {
      return 'Invalid credentials';
    }

    // Status-based fallbacks
    if (status === 401 || status === 403) {
      // Backend may intentionally return a generic message for security
      return data?.message || 'Invalid credentials';
    }
    if (status === 500 || status >= 502) {
      return data?.message || 'Server error. Please try again later.';
    }
    if (status === 503) {
      return 'Service temporarily unavailable. Please try again later.';
    }

    // Network / no response
    if (!err.response) {
      return 'Unable to reach the server. Check your connection.';
    }

    // Database-related hints from backend
    if (message.includes('database') || message.includes('db') || message.includes('mongo') || message.includes('sql')) {
      return 'Database error. Please try again later.';
    }

    return data?.message || 'Login failed. Please try again.';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      // Keep the existing verification flow
      if (err.response?.data?.requiresVerification) {
        navigate('/register', {
          state: {
            step: 'otp',
            email: err.response.data.email || email,
            devOtp: err.response.data.devOtp,
            info: err.response.data.message,
          },
        });
        return;
      }

      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 to-primary-900 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl">
        <h1 className="mb-2 text-2xl font-bold text-slate-900">Welcome back</h1>
        <p className="mb-6 text-sm text-slate-500">Sign in to your personal dashboard</p>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Email</label>
            <input
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
            />
          </div>
          <div>
            <label className="label">Password</label>
            <input
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          No account?{' '}
          <Link to="/register" className="font-medium text-primary-600 hover:underline">
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}