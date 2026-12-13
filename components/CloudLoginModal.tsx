import React, { useState } from 'react';
import { X, Cloud, LogOut, KeyRound, Mail, Phone } from 'lucide-react';
import { cloudConfigured, signIn, signUp, signOut, sendEmailOtp, verifyEmailOtp, sendPhoneOtp, verifyPhoneOtp } from '../services/cloudSync';

interface Props { userEmail: string | null; syncStatus: string; onClose: () => void; }
type Tab = 'password' | 'emailOtp' | 'phoneOtp';
const inp = 'w-full px-4 py-3 bg-slate-50 rounded-2xl text-sm font-bold border border-slate-200';
const mainBtn = 'tm-btn w-full py-3 bg-emerald-600 text-white rounded-2xl font-black text-sm disabled:opacity-50';

const CloudLoginModal: React.FC<Props> = ({ userEmail, syncStatus, onClose }) => {
  const [tab, setTab] = useState<Tab>('password');
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [phone, setPhone] = useState(''); const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  const run = async (fn: () => Promise<string>) => {
    setBusy(true); setMsg('');
    try { setMsg(await fn()); } catch (e: any) { setMsg(e?.message || 'Something went wrong. Please try again.'); }
    setBusy(false);
  };
  const fullPhone = () => { const d = phone.replace(/\D/g, ''); return d.length === 10 ? '+91' + d : '+' + d; };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-8 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-xl font-black flex items-center gap-2"><Cloud className="text-emerald-600" /> Cloud Sync</h2>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-900"><X size={20} /></button>
        </div>
        {!cloudConfigured ? (
          <p className="text-sm text-slate-600">Cloud sync is not set up yet. Data is saved only in this browser.</p>
        ) : userEmail ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">Logged in as <b>{userEmail}</b></p>
            <p className="text-sm text-emerald-700 font-bold">{syncStatus}</p>
            <p className="text-xs text-slate-500">Your stock, customers, bills, supplier dues and shop settings sync to your account on every device.</p>
            <button onClick={async () => { await signOut(); onClose(); }} className="flex items-center gap-2 px-4 py-2 bg-rose-50 text-rose-600 rounded-full text-xs font-black uppercase tracking-widest border border-rose-200"><LogOut size={14} /> Logout</button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">Log in so your stock and bills stay synced on every device.</p>
            <div className="grid grid-cols-3 gap-2">
              {([['password', 'Password', KeyRound], ['emailOtp', 'Email OTP', Mail], ['phoneOtp', 'Phone OTP', Phone]] as const).map(([t, label, Icon]) => (
                <button key={t} onClick={() => { setTab(t); setOtpSent(false); setOtp(''); setMsg(''); }}
                  className={`flex items-center justify-center gap-1.5 px-2 py-2.5 rounded-2xl text-[11px] font-black uppercase tracking-wide border ${tab === t ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg shadow-emerald-600/30' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>
                  <Icon size={13} /> {label}</button>
              ))}
            </div>
            {msg && <p className="text-xs font-bold text-slate-600 bg-slate-50 rounded-2xl px-4 py-3">{msg}</p>}

            {tab === 'password' && <>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" className={inp} />
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" className={inp} />
              <button disabled={busy || !email || !password} className={mainBtn} onClick={() => run(async () => {
                if (mode === 'login') { await signIn(email.trim(), password); return 'Login successful. Syncing your data…'; }
                const s = await signUp(email.trim(), password);
                return s ? 'Account created and logged in. Syncing…' : 'Account created. Please check your email to confirm, then log in.';
              })}>{busy ? 'Please wait…' : mode === 'login' ? 'Login & Sync' : 'Create Account'}</button>
              <button onClick={() => setMode(mode === 'login' ? 'signup' : 'login')} className="w-full text-xs font-bold text-slate-500">
                {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Login'}</button>
            </>}

            {tab === 'emailOtp' && <>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" className={inp} />
              {!otpSent
                ? <button disabled={busy || !email.includes('@')} className={mainBtn} onClick={() => run(async () => {
                    await sendEmailOtp(email.trim()); setOtpSent(true);
                    return 'OTP sent — please check your email inbox. Enter the code below; if you receive a link instead, clicking the link will also log you in.';
                  })}>{busy ? 'Sending…' : 'Send Email OTP'}</button>
                : <>
                    <input inputMode="numeric" value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="Enter OTP code" className={inp + ' text-center tracking-[0.4em] text-lg'} />
                    <button disabled={busy || otp.length < 6} className={mainBtn} onClick={() => run(async () => {
                      await verifyEmailOtp(email.trim(), otp); return 'Login successful. Syncing your data…';
                    })}>{busy ? 'Verifying…' : 'Verify OTP & Login'}</button>
                    <button className="w-full text-xs font-bold text-slate-500" onClick={() => run(async () => { await sendEmailOtp(email.trim()); return 'OTP sent again. Please check your email inbox.'; })}>Resend OTP</button>
                  </>}
              <p className="text-[11px] text-slate-400 font-bold">Log in with the code or link sent to your email — no password needed. A new email address will create an account automatically.</p>
            </>}

            {tab === 'phoneOtp' && <>
              <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Mobile number (10 digit)" className={inp} />
              {!otpSent
                ? <button disabled={busy || phone.replace(/\D/g, '').length < 10} className={mainBtn} onClick={() => run(async () => {
                    await sendPhoneOtp(fullPhone()); setOtpSent(true); return 'SMS OTP sent. Please check your phone.';
                  })}>{busy ? 'Sending…' : 'Send SMS OTP'}</button>
                : <>
                    <input inputMode="numeric" value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="Enter SMS OTP" className={inp + ' text-center tracking-[0.4em] text-lg'} />
                    <button disabled={busy || otp.length < 6} className={mainBtn} onClick={() => run(async () => {
                      await verifyPhoneOtp(fullPhone(), otp); return 'Login successful. Syncing your data…';
                    })}>{busy ? 'Verifying…' : 'Verify OTP & Login'}</button>
                  </>}
              <p className="text-[11px] text-amber-600 font-bold bg-amber-50 rounded-2xl px-4 py-3">⚠ Phone SMS OTP needs a paid SMS provider (such as Twilio or Textlocal) connected in Supabase. Until a provider is connected, SMS will not be delivered — please use Email OTP or Password instead.</p>
            </>}
          </div>
        )}
      </div>
    </div>
  );
};
export default CloudLoginModal;
