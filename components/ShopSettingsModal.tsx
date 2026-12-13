import React, { useState } from 'react';
import { X, Upload, Trash2 } from 'lucide-react';
import { ShopSettings } from '../types';

const readImage = (file: File, cb: (url: string) => void) => {
  const r = new FileReader();
  r.onload = () => cb(String(r.result || ''));
  r.readAsDataURL(file);
};

const ShopSettingsModal: React.FC<{ settings: ShopSettings; onSave: (s: ShopSettings) => void; onClose: () => void }> = ({ settings, onSave, onClose }) => {
  const [form, setForm] = useState<ShopSettings>(settings);
  const field = (label: string, key: keyof ShopSettings, placeholder = '') => (
    <label className="block">
      <span className="text-xs font-black uppercase tracking-widest text-slate-400">{label}</span>
      <input value={form[key] || ''} placeholder={placeholder} onChange={e => setForm({ ...form, [key]: e.target.value })}
        className="mt-1 w-full px-4 py-3 bg-slate-50 rounded-2xl text-sm font-bold border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none" />
    </label>
  );
  const imageField = (label: string, key: 'logoDataUrl' | 'signatureDataUrl') => (
    <div>
      <span className="text-xs font-black uppercase tracking-widest text-slate-400">{label}</span>
      <div className="mt-1 flex items-center gap-4 p-3 bg-slate-50 rounded-2xl border border-slate-200">
        {form[key] ? <img src={form[key]} alt={label} className="h-14 max-w-[140px] object-contain bg-white rounded-xl border border-slate-100" />
          : <div className="h-14 w-24 flex items-center justify-center text-slate-300 text-xs font-bold bg-white rounded-xl border border-dashed border-slate-200">No image</div>}
        <label className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-full text-xs font-black cursor-pointer">
          <Upload size={14} /> Upload
          <input type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) readImage(f, url => setForm(prev => ({ ...prev, [key]: url }))); e.target.value = ''; }} />
        </label>
        {form[key] && <button onClick={() => setForm({ ...form, [key]: '' })} className="p-2 text-rose-500 hover:bg-rose-50 rounded-full"><Trash2 size={16} /></button>}
      </div>
    </div>
  );
  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm no-print">
      <div className="bg-white rounded-[28px] w-full max-w-lg max-h-[90vh] overflow-y-auto p-8 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black text-slate-900">Shop Settings</h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full"><X size={20} /></button>
        </div>
        <p className="text-xs font-bold text-slate-400">These details appear on printed and PDF bills. Saved on this device.</p>
        {field('Shop Name', 'shopName', 'e.g. City Medical Store')}
        {field('Business Owner Name', 'ownerName', 'e.g. Your full name')}
        {field('Address', 'address', 'Shop address')}
        {field('Phone', 'phone', 'Phone number')}
        {field('GSTIN', 'gstin', 'GSTIN')}
        {field('Drug Licence No.', 'drugLicence', 'Drug licence number')}
        {field('UPI ID (for QR / payment on bills)', 'upiId', 'e.g. yourshop@okhdfcbank')}
        {imageField('Shop Logo', 'logoDataUrl')}
        {imageField('Signature (for bills)', 'signatureDataUrl')}
        <div className="flex gap-3 pt-2">
          <button onClick={onClose} className="flex-1 py-3 bg-slate-100 rounded-2xl font-black text-slate-600">Cancel</button>
          <button onClick={() => { onSave(form); onClose(); }} className="flex-1 py-3 bg-emerald-600 text-white rounded-2xl font-black">Save Settings</button>
        </div>
      </div>
    </div>
  );
};
export default ShopSettingsModal;
