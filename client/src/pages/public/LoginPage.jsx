import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { SEO } from '../../components/common/SEO';
import { showInfo } from '../../utils/swal';
import {
  GraduationCap,
  Mail,
  Lock,
  ArrowRight,
  Eye,
  EyeOff,
  AlertCircle,
  Clock,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Building2,
  FileText
} from 'lucide-react';

export const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const expiredParam = new URLSearchParams(location.search).get('expired');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pendingVerification, setPendingVerification] = useState(false);
  const [pendingAccountType, setPendingAccountType] = useState('family');
  const [pendingMessage, setPendingMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setPendingVerification(false);
    setPendingAccountType('family');

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);

    try {
      const loggedUser = await login(email, password);
      const rolePath =
        loggedUser.role === 'blog_manager'
          ? '/blog-studio'
          : (loggedUser.role === 'superadmin' || loggedUser.role === 'admin')
            ? '/admin/dashboard'
            : `/${loggedUser.role}/dashboard`;
      const requestedFrom = location.state?.from?.pathname;
      const redirectPath =
        loggedUser.role === 'blog_manager'
          ? '/blog-studio'
          : (requestedFrom || rolePath);
      navigate(redirectPath, { replace: true });
    } catch (err) {
      if (err.response?.data?.pending_verification) {
        const accountType = err.response?.data?.account_type || 'family';
        setPendingVerification(true);
        setPendingAccountType(accountType);
        setPendingMessage(
          err.response?.data?.message ||
            (accountType === 'ielts'
              ? 'Your IELTS Academic & UKVI registration (£100/month) is currently pending administrator payment verification. Your IELTS Student Dashboard and live tutor classroom will be unlocked once your payment proof is confirmed.'
              : 'Your account is currently locked pending administrator payment verification. Both parent and student accounts will be unlocked once an administrator confirms your payment proof.')
        );
      } else {
        setError(err.response?.data?.message || err.message || 'Login failed. Please verify credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <SEO
        title="Sign In | Beacon Bridge Academics Portal"
        description="Secure portal login for Beacon Bridge Academics students, parents, and tutors."
        canonicalPath="/login"
        robots="noindex, nofollow, noarchive"
      />
      <div className="bg-white shadow-xl shadow-[#050167]/10 rounded-3xl border border-[#050167]/15 overflow-hidden">
        
        {/* Top Rectangular Logo Header Banner matching container curves */}
        <div className="w-full bg-gradient-to-b from-[#f0faff] to-slate-50 border-b border-[#050167]/10 px-6 py-6 sm:py-7 flex items-center justify-center rounded-t-3xl">
          <Link to="/" className="inline-block group">
            <img 
              src="/logo.png?v=20261205" 
              alt="Beacon Bridge Academics" 
              className="h-16 sm:h-20 w-auto max-w-[280px] sm:max-w-xs object-contain transition-transform group-hover:scale-105" 
            />
          </Link>
        </div>

        <div className="py-8 px-6 sm:px-8">
          <div className="text-center mb-6">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#050167] tracking-tight">
              Sign In to Your Portal
            </h2>
            <p className="mt-2 text-sm text-[#001f3f]/70">
              Or{' '}
              <Link to="/register" className="font-semibold text-[#050167] hover:text-[#001f3f] underline decoration-[#40ffa7] decoration-2 underline-offset-4">
                register for student & parent admission
              </Link>
            </p>
          </div>
        
        {/* Auto-Logout / Session Expired Banner */}
        {expiredParam && (
          <div className="mb-5 p-4 rounded-2xl border bg-amber-50 border-amber-300 text-amber-950 flex items-start space-x-3">
            <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <strong className="block text-sm font-extrabold text-amber-900 mb-0.5">
                {expiredParam === 'inactivity' ? 'Signed Out Due to Inactivity' : 'Session Expired'}
              </strong>
              <span>
                {expiredParam === 'inactivity'
                  ? 'For your account security, you were automatically signed out after 15 minutes of inactivity. Please sign in again to continue.'
                  : 'Your session has expired. Please sign in again to continue.'}
              </span>
            </div>
          </div>
        )}

        {/* Pending Verification Alert Banner */}
        {pendingVerification && (
          <div
            className={`mb-6 p-5 rounded-2xl border ${
              pendingAccountType === 'ielts'
                ? 'bg-indigo-50 border-indigo-300 text-indigo-950'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            <div className="flex items-start space-x-3">
              <Clock
                className={`w-6 h-6 shrink-0 mt-0.5 animate-pulse ${
                  pendingAccountType === 'ielts' ? 'text-indigo-600' : 'text-amber-600'
                }`}
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h4
                    className={`text-sm font-extrabold ${
                      pendingAccountType === 'ielts' ? 'text-indigo-950' : 'text-amber-900'
                    }`}
                  >
                    {pendingAccountType === 'ielts'
                      ? 'IELTS Candidate Account Pending Payment Verification'
                      : 'Account Pending Payment Verification'}
                  </h4>
                  {pendingAccountType === 'ielts' && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#050167] text-[#40ffa7]">
                      IELTS Portal
                    </span>
                  )}
                </div>
                <p
                  className={`text-xs mt-1.5 leading-relaxed ${
                    pendingAccountType === 'ielts' ? 'text-indigo-900/90' : 'text-amber-800'
                  }`}
                >
                  {pendingMessage}
                </p>
                <div className="mt-3 flex items-center gap-3">
                  <Link
                    to="/payment-proof"
                    className={`text-xs font-bold underline flex items-center gap-1 ${
                      pendingAccountType === 'ielts'
                        ? 'text-[#050167] hover:text-indigo-700'
                        : 'text-amber-900 hover:text-amber-700'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Submit or Update Payment Proof</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Standard Error Alert */}
        {error && !pendingVerification && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start space-x-3 text-rose-800 text-sm">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-xs font-bold text-[#050167] mb-1">Email Address</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Mail className="w-4 h-4" />
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@beaconbridgeacademics.co.uk"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#050167]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#40ffa7] bg-[#f0faff]/40"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-[#050167]">Password</label>
              <a href="#forgot" onClick={(e) => { e.preventDefault(); showInfo('Reset Password', 'Please contact admissions@beaconbridgeacademics.co.uk or your school administrator to reset your credentials.'); }} className="text-xs text-[#050167] hover:underline font-medium">
                Forgot password?
              </a>
            </div>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Lock className="w-4 h-4" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#050167]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#40ffa7] bg-[#f0faff]/40"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-[#050167]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-[#40ffa7] hover:bg-[#2be08d] text-[#001f3f] font-black text-sm transition-all shadow-md shadow-[#40ffa7]/30 hover:shadow-lg hover:shadow-[#40ffa7]/40 hover:-translate-y-0.5 active:scale-95 disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer"
          >
            {loading ? (
              <span>Signing In...</span>
            ) : (
              <>
                <span>Sign In to Dashboard</span>
                <ArrowRight className="w-4 h-4 text-[#001f3f]" />
              </>
            )}
          </button>
        </form>

        {/* Clean Institutional Help & Registration Links */}
        <div className="mt-8 pt-6 border-t border-[#050167]/10 text-center space-y-2 text-xs text-[#001f3f]/70">
          <p>
            Don't have an enrolled account?{' '}
            <Link to="/register" className="font-bold text-[#050167] hover:underline">
              Register with Us
            </Link>
          </p>
          <p>
            Transferred tuition?{' '}
            <Link to="/payment-proof" className="font-semibold text-[#001f3f] hover:underline">
              Submit Bank Wire Proof of Payment
            </Link>
          </p>
        </div>

        </div>
      </div>
    </div>
  );
};
