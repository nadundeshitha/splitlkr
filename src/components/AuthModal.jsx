import React, { useState } from 'react';
import { X, Cloud, LogOut, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../data/supabaseClient.js';

export default function AuthModal({ user, onClose, onRefreshCloud, onSignedOut }) {
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!supabase) return;
    setError('');
    setInfo('');
    setLoading(true);

    try {
      if (mode === 'signup') {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: displayName.trim() || email.split('@')[0] },
          },
        });
        if (signUpErr) throw signUpErr;

        if (data.session) {
          onClose();
        } else {
          setInfo(
            'Account created! Check your email for the confirmation link, then sign in.'
          );
          setMode('signin');
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        onClose();
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    setLoading(true);
    await supabase.auth.signOut();
    setLoading(false);
    onSignedOut();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
              <Cloud className="w-4 h-4" />
            </div>
            <h2 className="text-base font-extrabold text-slate-900">
              {user ? 'Cloud Sync Account' : 'Enable Cloud Sync'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {!isSupabaseConfigured ? (
            <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-amber-900 flex gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <p className="font-bold">Supabase isn't connected yet</p>
                  <p className="mt-0.5">
                    SplitLKR is currently running in <strong>Local Offline Mode</strong>. Connect a
                    free Supabase project to sync live across friends' phones!
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                <p className="font-bold text-slate-800">3-Step Cloud Setup (Free):</p>
                <ol className="list-decimal pl-4 space-y-1.5">
                  <li>
                    Create a free project at <strong>supabase.com</strong> and run{' '}
                    <code className="rounded bg-white px-1 py-0.5 border border-slate-200">
                      supabase/schema.sql
                    </code>{' '}
                    in the SQL Editor.
                  </li>
                  <li>
                    Copy your <strong>Project URL</strong> and <strong>anon public key</strong> from
                    Project Settings → API.
                  </li>
                  <li>
                    Paste them into <code className="rounded bg-white px-1 py-0.5 border border-slate-200">.env.local</code>{' '}
                    (or Vercel Environment Variables) as <code className="font-semibold">VITE_SUPABASE_URL</code> and{' '}
                    <code className="font-semibold">VITE_SUPABASE_ANON_KEY</code>.
                  </li>
                </ol>
              </div>

              <button
                onClick={onClose}
                className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-bold text-white hover:bg-teal-700 cursor-pointer"
              >
                Continue in Local Mode
              </button>
            </div>
          ) : user ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    Live Cloud Sync Active
                  </p>
                  <p className="text-sm font-extrabold text-slate-900 truncate">
                    {user.user_metadata?.display_name || user.email}
                  </p>
                  <p className="text-xs text-slate-500 truncate">{user.email}</p>
                </div>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                All your Cloud groups sync automatically in real time across every phone that joins
                via your 6-character invite code.
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={async () => {
                    await onRefreshCloud();
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Sync Now
                </button>
                <button
                  onClick={handleSignOut}
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError('');
                  }}
                  className={`rounded-xl py-2 text-xs font-bold transition cursor-pointer ${
                    mode === 'signin'
                      ? 'bg-white text-teal-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError('');
                  }}
                  className={`rounded-xl py-2 text-xs font-bold transition cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-white text-teal-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Create Account
                </button>
              </div>

              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Your Name</label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g., Nadun"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    required
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  minLength={6}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  required
                />
              </div>

              {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
                  {error}
                </div>
              )}
              {info && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800">
                  {info}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-teal-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60 cursor-pointer"
              >
                {loading
                  ? 'Please wait...'
                  : mode === 'signup'
                  ? 'Create Free Account'
                  : 'Sign In to Cloud Sync'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
