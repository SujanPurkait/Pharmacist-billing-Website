import React, { useState } from 'react';
import { X, Cloud, LogOut } from 'lucide-react';
import { cloudConfigured, signIn, signUp, signOut } from '../services/cloudSync';

interface Props {
  userEmail: string | null;
  syncStatus: string;
  onClose: () => void;
}

const CloudLoginModal: React.FC<Props> = ({ userEmail, syncStatus, onClose }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const submit = async () => {
    setBusy(true); setMsg('');
    try {
      if (mode === 'login') { await signIn(email.trim(), password); setMsg('Login successful. Syncing your data…'); }
      else {
        const s = await signUp(email.trim(), password);
        setMsg(s ? 'Account created and logged in. Syncing…' : 'Account created. Please check your email to confirm, then log in.');
      }
    } catch (e: any) { setMsg(e?.message || 'Something went wrong. Please try again.'); }
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-8 shadow-2xl">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-xl font-black flex items-center gap-2"><Cloud className="text-emerald-600" /> Cloud Sync</h2>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-900"><X size={20} /></button>
        </div>
        {!cloudConfigured ? (
          <p className="text-sm text-slate-600 leading-relaxed">
            Cloud sync is not set up yet. Data is currently saved only in this browser.
            The owner needs to connect a free Supabase project first (see the setup guide).
          </p>
        ) : userEmail ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">Logged in as <b>{userEmail}</b></p>
            <p className="text-sm text-emerald-700 font-bold">{syncStatus}</p>
            <p className="text-xs text-slate-500">Your stock, customers, bills and shop settings sync to your account. Log in with the same email on any phone or computer to see the same data.</p>
            <button onClick={async () => { await signOut(); onClose(); }} className="flex items-center gap-2 px-4 py-2 bg-rose-50 text-rose-600 rounded-full text-xs font-black uppercase tracking-widest border border-rose-200"><LogOut size={14} /> Logout</button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">Log in so your stock and bills stay synced on every device.</p>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" className="w-full px-4 py-3 bg-slate-50 rounded-2xl text-sm font-bold border border-slate-200" />
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" className="w-full px-4 py-3 bg-slate-50 rounded-2xl text-sm font-bold border border-slate-200" />
            {msg && <p className="text-xs font-bold text-slate-600">{msg}</p>}
            <button disabled={busy || !email || !password} onClick={submit} className="w-full py-3 bg-emerald-600 text-white rounded-2xl font-black text-sm disabled:opacity-50">
              {busy ? 'Please wait…' : mode === 'login' ? 'Login & Sync' : 'Create Account'}
            </button>
            <button onClick={() => setMode(mode === 'login' ? 'signup' : 'login')} className="w-full text-xs font-bold text-slate-500">
              {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Login'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default CloudLoginModal;
