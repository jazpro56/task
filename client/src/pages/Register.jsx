import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck, RefreshCw, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Register() {
  const location = useLocation();
  const initialState = location.state || {};

  const [step, setStep] = useState(initialState.step === 'otp' ? 'otp' : 'form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(initialState.email || '');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [devOtp, setDevOtp] = useState(initialState.devOtp || '');
  const [info, setInfo] = useState(initialState.info || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(initialState.step === 'otp' ? 30 : 0);

  const { register, verifyOtp, resendOtp } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const data = await register(name, email, password);
      if (data.requiresVerification) {
        setEmail(data.email || email);
        setDevOtp(data.devOtp || '');
        setInfo(data.message || 'Enter the 6-digit OTP code to complete registration.');
        setOtp('');
        setCooldown(30);
        setStep('otp');
      } else {
        navigate('/');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await verifyOtp(email, otp);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'OTP verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setError('');
    setResending(true);
    try {
      const data = await resendOtp(email);
      setDevOtp(data.devOtp || '');
      setInfo(data.message || 'A new OTP code has been sent.');
      setCooldown(30);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not resend OTP');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 to-primary-900 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl">
        {step === 'form' ? (
          <>
            <h1 className="mb-2 text-2xl font-bold text-slate-900">Create account</h1>
            <p className="mb-6 text-sm text-slate-500">Start organizing your life</p>

            {error && (
              <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label">Name</label>
                <input
                  type="text"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div>
                <label className="label">Email</label>
                <input
                  type="email"
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="label">Password (min 6 chars)</label>
                <input
                  type="password"
                  className="input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </div>
              <button type="submit" className="btn-primary w-full" disabled={loading}>
                {loading ? 'Sending OTP…' : 'Continue with OTP verification'}
              </button>
            </form>
          </>
        ) : (
          <>
            <div className="mb-4 flex items-center gap-3">
              <div className="rounded-xl bg-primary-100 p-2.5 text-primary-700">
                <ShieldCheck size={22} />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">Verify your email</h1>
                <p className="text-xs text-slate-500">{email}</p>
              </div>
            </div>

            {info && (
              <div className="mb-4 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
                {info}
              </div>
            )}

            {devOtp && (
              <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
                <span className="font-semibold">Demo OTP (no SMTP configured):</span>{' '}
                <code className="rounded bg-white px-2 py-0.5 font-mono text-sm font-bold text-slate-900">
                  {devOtp}
                </code>
              </div>
            )}

            {error && (
              <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label className="label">6-Digit OTP Code</label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  placeholder="123456"
                  className="input text-center font-mono text-xl tracking-[0.4em]"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  required
                  autoFocus
                />
              </div>

              <button
                type="submit"
                className="btn-primary w-full"
                disabled={loading || otp.length !== 6}
              >
                {loading ? 'Verifying…' : 'Verify & Activate Account'}
              </button>
            </form>

            <div className="mt-4 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setStep('form');
                  setError('');
                }}
                className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800"
              >
                <ArrowLeft size={14} /> Edit details
              </button>

              <button
                type="button"
                onClick={handleResend}
                disabled={cooldown > 0 || resending}
                className="inline-flex items-center gap-1 font-medium text-primary-600 hover:underline disabled:text-slate-400 disabled:no-underline"
              >
                <RefreshCw size={13} className={resending ? 'animate-spin' : ''} />
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
              </button>
            </div>
          </>
        )}

        <p className="mt-6 text-center text-sm text-slate-500">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-primary-600 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
