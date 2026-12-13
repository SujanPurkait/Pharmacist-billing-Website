import React, { useMemo, useState } from 'react';
import { AlertTriangle, Download, Upload, Search, Printer, MessageCircle, IndianRupee, Package, CalendarClock, Users, Truck, TrendingUp, Trash2, Plus } from 'lucide-react';
import { Medicine, Invoice, Customer, Expense, ShopSettings, SupplierDue } from '../types';

interface Props {
  medicines: Medicine[]; invoices: Invoice[]; customers: Customer[]; expenses: Expense[];
  shopSettings: ShopSettings; suppliers: SupplierDue[];
  setSuppliers: (s: SupplierDue[]) => void;
  onMarkDuePaid: (invoiceId: string) => void;
  onRestore: (data: any) => void;
  getBackup: () => any;
}
const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const daysTo = (d: string) => Math.ceil((new Date(d).getTime() - Date.now()) / 864e5);
const dueOf = (i: Invoice) => Math.max(0, i.dueAmount ?? (i.paymentMethod === 'Due' ? i.totalAmount - (i.paidAmount || 0) : 0));
function download(name: string, text: string, type = 'text/csv') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}
const csv = (rows: any[][]) => rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
const card = 'bg-white p-6 md:p-8 rounded-[36px] border border-slate-100';
const h = 'text-lg font-black text-slate-900 flex items-center gap-2 mb-4';
const btn = 'tm-btn px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest bg-emerald-600 text-white inline-flex items-center gap-2';
const inp = 'px-4 py-2.5 bg-slate-50 rounded-2xl text-sm font-bold border border-slate-200 w-full';

const Reports: React.FC<Props> = ({ medicines, invoices, customers, expenses, shopSettings, suppliers, setSuppliers, onMarkDuePaid, onRestore, getBackup }) => {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [q, setQ] = useState(''); const [billQ, setBillQ] = useState('');
  const [sup, setSup] = useState({ name: '', phone: '', totalDue: '', dueDate: '' });
  const [msg, setMsg] = useState('');

  const batches = useMemo(() => medicines.flatMap(m => m.batches.map(b => ({ med: m, b, days: daysTo(b.expiryDate), stock: b.stock })))
    .filter(x => x.stock > 0).sort((a, b) => a.days - b.days), [medicines]);
  const expiry = batches.filter(x => x.days <= 90);
  const low = medicines.map(m => ({
      m,
      stock: m.batches.filter(b => daysTo(b.expiryDate) >= 0).reduce((a, b) => a + b.stock, 0),
      expired: m.batches.filter(b => daysTo(b.expiryDate) < 0).reduce((a, b) => a + b.stock, 0),
    }))
    .filter(x => x.stock <= x.m.minThreshold).sort((a, b) => a.stock - b.stock);
  const dayInvoices = invoices.filter(i => i.date.slice(0, 10) === date);
  const daySales = dayInvoices.reduce((a, i) => a + i.totalAmount, 0);
  const dayDue = dayInvoices.reduce((a, i) => a + dueOf(i), 0);
  const dayExpenses = expenses.filter(e => e.date.slice(0, 10) === date).reduce((a, e) => a + e.amount, 0);
  const costOf = (i: Invoice) => i.items.reduce((a, it) => {
    const m = medicines.find(x => x.id === it.medicineId);
    const pp = m?.batches.find(b => b.stock > 0)?.purchasePrice ?? m?.batches[0]?.purchasePrice ?? 0;
    return a + pp * it.quantity;
  }, 0);
  const profit = useMemo(() => {
    const sales = invoices.reduce((a, i) => a + i.totalAmount, 0);
    const cost = invoices.reduce((a, i) => a + costOf(i), 0);
    const exp = expenses.reduce((a, e) => a + e.amount, 0);
    return { sales, cost, exp, net: sales - cost - exp };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoices, expenses, medicines]);
  const dues = useMemo(() => {
    const map = new Map<string, { name: string; phone: string; due: number; bills: Invoice[] }>();
    invoices.filter(i => dueOf(i) > 0).forEach(i => {
      const k = i.customerPhone || i.customerName;
      const e = map.get(k) || { name: i.customerName, phone: i.customerPhone, due: 0, bills: [] };
      e.due += dueOf(i); e.bills.push(i); map.set(k, e);
    });
    return [...map.values()].sort((a, b) => b.due - a.due);
  }, [invoices]);
  const bills = invoices.filter(i => !billQ || (i.id + i.customerName + i.customerPhone).toLowerCase().includes(billQ.toLowerCase())).slice(0, 30);
  const batchRows = batches.filter(x => !q || (x.med.name + x.med.genericName + x.b.batchNumber).toLowerCase().includes(q.toLowerCase())).slice(0, 60);
  const wa = (phone: string, text: string) => window.open(`https://wa.me/${phone.replace(/\D/g, '').replace(/^(\d{10})$/, '91$1')}?text=${encodeURIComponent(text)}`, '_blank');
  const billText = (i: Invoice) => `*${shopSettings.shopName || 'TrustMeds'} Bill*\nInvoice: ${i.id}\nDate: ${new Date(i.date).toLocaleString('en-IN')}\nCustomer: ${i.customerName}\n` +
    i.items.map(x => `- ${x.name} x${x.quantity} = ${inr(x.total)}`).join('\n') +
    `\n*Total: ${inr(i.totalAmount)}*${dueOf(i) > 0 ? `\nDue: ${inr(dueOf(i))}` : ''}\nThank you!`;
  const reprint = (i: Invoice) => {
    const w = window.open('', '_blank'); if (!w) return;
    w.document.write(`<html><head><title>${i.id}</title><style>body{font-family:sans-serif;padding:24px}table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #ddd;padding:8px;text-align:left}</style></head><body>
    <h2>${shopSettings.shopName || 'TrustMeds'}</h2><p>${shopSettings.address || ''} ${shopSettings.phone || ''}<br/>${shopSettings.gstin ? 'GSTIN: ' + shopSettings.gstin : ''}</p>
    <p><b>Invoice:</b> ${i.id}<br/><b>Date:</b> ${new Date(i.date).toLocaleString('en-IN')}<br/><b>Customer:</b> ${i.customerName} (${i.customerPhone})</p>
    <table><tr><th>Medicine</th><th>Qty</th><th>Price</th><th>Total</th></tr>
    ${i.items.map(x => `<tr><td>${x.name}</td><td>${x.quantity}</td><td>${inr(x.pricePerUnit)}</td><td>${inr(x.total)}</td></tr>`).join('')}
    </table><h3>Total: ${inr(i.totalAmount)} ${dueOf(i) > 0 ? '(Due: ' + inr(dueOf(i)) + ')' : ''}</h3>
    <p style="margin-top:40px">Authorised Signatory ${shopSettings.ownerName ? '(' + shopSettings.ownerName + ')' : ''}</p>
    <script>window.print()<\/script></body></html>`);
    w.document.close();
  };

  return (
    <div className="space-y-8">
      {msg && <div className="bg-emerald-600 text-white font-bold text-sm px-6 py-4 rounded-3xl shadow-xl">{msg}</div>}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section className={card}>
          <h3 className={h}><CalendarClock className="text-rose-500" /> Expiry Alerts (next 90 days)</h3>
          {expiry.length === 0 ? <p className="text-sm text-slate-400 font-bold">No batch expiring in 90 days. 🎉</p> :
            <ul className="space-y-2 max-h-72 overflow-y-auto custom-scrollbar">{expiry.slice(0, 30).map((x, idx) => (
              <li key={idx} className={`flex justify-between gap-3 px-4 py-3 rounded-2xl text-sm font-bold ${x.days < 0 ? 'bg-rose-100 text-rose-700' : x.days <= 30 ? 'bg-amber-50 text-amber-700' : 'bg-slate-50 text-slate-600'}`}>
                <span>{x.med.name} · Batch {x.b.batchNumber} · Stock {x.stock}</span>
                <span>{x.days < 0 ? `EXPIRED ${-x.days}d ago` : `${x.days} days left`}</span></li>))}</ul>}
        </section>
        <section className={card}>
          <h3 className={h}><Package className="text-amber-500" /> Low Stock — Reorder List</h3>
          {low.length === 0 ? <p className="text-sm text-slate-400 font-bold">All stock above minimum level.</p> : <>
            <ul className="space-y-2 max-h-56 overflow-y-auto custom-scrollbar mb-4">{low.map(({ m, stock, expired }) => (
              <li key={m.id} className="flex justify-between gap-3 px-4 py-3 rounded-2xl bg-amber-50 text-sm font-bold text-slate-700">
                <span>{m.name}{expired > 0 && <span className="ml-2 px-2 py-0.5 bg-red-600 text-white rounded-full text-[9px] font-black uppercase">Expired {expired}</span>}</span><span>Sellable {stock} / Min {m.minThreshold} · Order {Math.max(m.minThreshold * 2 - stock, 10)}</span></li>))}</ul>
            <button className={btn} onClick={() => download('reorder-list.csv', csv([['Medicine', 'Brand', 'Sellable Stock', 'Expired Stock', 'Min', 'Suggested Order'], ...low.map(({ m, stock, expired }) => [m.name, m.brand, stock, expired, m.minThreshold, Math.max(m.minThreshold * 2 - stock, 10)])]))}><Download size={14} /> Download Reorder CSV</button></>}
        </section>
        <section className={card}>
          <h3 className={h}><IndianRupee className="text-emerald-600" /> Daily Sales Summary</h3>
          <input type="date" value={date} onChange={e => setDate(e.target.value)} className={inp + ' mb-4'} />
          <div className="grid grid-cols-2 gap-3 text-center mb-4">
            {[['Bills', dayInvoices.length], ['Sales', inr(daySales)], ['Due Given', inr(dayDue)], ['Expenses', inr(dayExpenses)]].map(([k, v]) => (
              <div key={k as string} className="bg-slate-50 rounded-3xl p-4"><p className="text-[10px] font-black uppercase text-slate-400">{k}</p><p className="text-xl font-black text-slate-900">{v}</p></div>))}
          </div>
          <button className={btn} onClick={() => download(`daily-sales-${date}.csv`, csv([['Invoice', 'Customer', 'Phone', 'Total', 'Due', 'Payment'], ...dayInvoices.map(i => [i.id, i.customerName, i.customerPhone, i.totalAmount, dueOf(i), i.paymentMethod])]))}><Download size={14} /> Download Day Report</button>
        </section>
        <section className={card}>
          <h3 className={h}><TrendingUp className="text-indigo-500" /> Profit Report (all time, estimated)</h3>
          <div className="space-y-2 text-sm font-bold text-slate-600">
            <p className="flex justify-between"><span>Total Sales</span><span>{inr(profit.sales)}</span></p>
            <p className="flex justify-between"><span>Medicine Cost (purchase price)</span><span>- {inr(profit.cost)}</span></p>
            <p className="flex justify-between"><span>Expenses</span><span>- {inr(profit.exp)}</span></p>
            <p className={`flex justify-between text-lg font-black border-t pt-3 ${profit.net >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}><span>Net Profit</span><span>{inr(profit.net)}</span></p>
            <p className="text-[11px] text-slate-400">Estimate: cost uses current batch purchase price. Customers saved: {customers.length}</p>
          </div>
        </section>
        <section className={card}>
          <h3 className={h}><Users className="text-rose-500" /> Customer Due / Credit Balance</h3>
          {dues.length === 0 ? <p className="text-sm text-slate-400 font-bold">No customer due. Bills saved with payment method "Due" in Billing will appear here.</p> :
            <ul className="space-y-3 max-h-72 overflow-y-auto custom-scrollbar">{dues.map(d => (
              <li key={d.phone} className="bg-rose-50 rounded-3xl p-4">
                <div className="flex justify-between font-black text-slate-800"><span>{d.name} · {d.phone}</span><span className="text-rose-600">{inr(d.due)}</span></div>
                <div className="flex gap-2 mt-3 flex-wrap">
                  <button className={btn} onClick={() => wa(d.phone, `Hello ${d.name}, you have a pending balance of ${inr(d.due)} at ${shopSettings.shopName || 'TrustMeds'}. Please clear it at your convenience. Thank you.`)}><MessageCircle size={14} /> WhatsApp Reminder</button>
                  {d.bills.map(b => <button key={b.id} className={btn + ' !bg-slate-900'} onClick={() => { onMarkDuePaid(b.id); setMsg(`Due for ${d.name} (${b.id}) marked as paid.`); }}>Mark Paid {inr(dueOf(b))}</button>)}
                </div></li>))}</ul>}
        </section>
        <section className={card}>
          <h3 className={h}><Truck className="text-blue-500" /> Supplier Purchase Due</h3>
          <div className="grid grid-cols-2 gap-2 mb-3">
            <input placeholder="Supplier name" value={sup.name} onChange={e => setSup({ ...sup, name: e.target.value })} className={inp} />
            <input placeholder="Phone" value={sup.phone} onChange={e => setSup({ ...sup, phone: e.target.value })} className={inp} />
            <input placeholder="Due amount ₹" type="number" value={sup.totalDue} onChange={e => setSup({ ...sup, totalDue: e.target.value })} className={inp} />
            <input type="date" value={sup.dueDate} onChange={e => setSup({ ...sup, dueDate: e.target.value })} className={inp} />
          </div>
          <button className={btn} disabled={!sup.name || !sup.totalDue} onClick={() => { setSuppliers([{ id: 'sup-' + Date.now(), name: sup.name, phone: sup.phone, totalDue: Number(sup.totalDue) || 0, paid: 0, dueDate: sup.dueDate, note: '' }, ...suppliers]); setSup({ name: '', phone: '', totalDue: '', dueDate: '' }); }}><Plus size={14} /> Add Supplier Due</button>
          <ul className="space-y-2 mt-4 max-h-56 overflow-y-auto custom-scrollbar">{suppliers.map(s => (
            <li key={s.id} className="flex items-center justify-between gap-2 bg-slate-50 rounded-2xl px-4 py-3 text-sm font-bold text-slate-700">
              <span>{s.name} {s.dueDate ? `· due ${s.dueDate}` : ''}</span>
              <span className="flex items-center gap-2"><b className="text-rose-600">{inr(Math.max(0, s.totalDue - s.paid))}</b>
                <button title="Mark fully paid" className="text-emerald-600 font-black text-[10px] uppercase" onClick={() => setSuppliers(suppliers.map(x => x.id === s.id ? { ...x, paid: x.totalDue } : x))}>Paid</button>
                <button title="Delete" className="text-rose-500" onClick={() => setSuppliers(suppliers.filter(x => x.id !== s.id))}><Trash2 size={15} /></button></span></li>))}</ul>
        </section>
      </div>

      <section className={card}>
        <h3 className={h}><Search className="text-emerald-600" /> Batch / Expiry-wise Stock (fast search)</h3>
        <input placeholder="Type medicine / generic / batch number…" value={q} onChange={e => setQ(e.target.value)} className={inp + ' mb-4'} />
        <div className="overflow-x-auto"><table className="w-full text-sm font-bold text-slate-600">
          <thead><tr className="text-left text-[10px] uppercase text-slate-400"><th className="p-2">Medicine</th><th className="p-2">Batch</th><th className="p-2">Expiry</th><th className="p-2">Stock</th><th className="p-2">Purchase ₹</th><th className="p-2">Sell ₹</th></tr></thead>
          <tbody>{batchRows.map((x, i) => <tr key={i} className="border-t border-slate-100">
            <td className="p-2 text-slate-900">{x.med.name}{x.days < 0 && <span className="ml-2 px-2 py-0.5 bg-red-600 text-white rounded-full text-[9px] font-black uppercase">Expired — not sellable</span>}</td><td className="p-2">{x.b.batchNumber}</td>
            <td className={`p-2 ${x.days < 0 ? 'text-rose-600' : x.days <= 90 ? 'text-amber-600' : ''}`}>{x.b.expiryDate}</td>
            <td className="p-2">{x.stock}</td><td className="p-2">{x.b.purchasePrice}</td><td className="p-2">{x.med.price}</td></tr>)}</tbody></table></div>
      </section>

      <section className={card}>
        <h3 className={h}><Printer className="text-slate-700" /> Bill History — Search, Reprint, WhatsApp</h3>
        <input placeholder="Invoice no / customer name / phone…" value={billQ} onChange={e => setBillQ(e.target.value)} className={inp + ' mb-4'} />
        {bills.length === 0 ? <p className="text-sm text-slate-400 font-bold">No bill found.</p> :
          <ul className="space-y-2 max-h-96 overflow-y-auto custom-scrollbar">{bills.map(i => (
            <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 rounded-3xl px-5 py-4">
              <span className="text-sm font-bold text-slate-700"><b className="text-slate-900">{i.id}</b> · {i.customerName} · {new Date(i.date).toLocaleDateString('en-IN')} · <b>{inr(i.totalAmount)}</b>{dueOf(i) > 0 && <span className="text-rose-600"> · Due {inr(dueOf(i))}</span>}</span>
              <span className="flex gap-2">
                <button className={btn + ' !bg-slate-900'} onClick={() => reprint(i)}><Printer size={14} /> Reprint</button>
                <button className={btn} onClick={() => wa(i.customerPhone, billText(i))}><MessageCircle size={14} /> WhatsApp Bill</button>
              </span></li>))}</ul>}
      </section>

      <section className={card}>
        <h3 className={h}><AlertTriangle className="text-amber-500" /> Backup / Restore (JSON)</h3>
        <p className="text-sm text-slate-500 font-bold mb-4">Download all your data (stock, customers, bills, expenses, suppliers, shop settings) in one file. Restoring replaces the current data — take a backup first.</p>
        <div className="flex gap-3 flex-wrap">
          <button className={btn} onClick={() => download(`trustmeds-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(getBackup(), null, 2), 'application/json')}><Download size={14} /> Download Backup</button>
          <label className={btn + ' !bg-slate-900 cursor-pointer'}><Upload size={14} /> Restore Backup
            <input type="file" accept=".json,application/json" className="hidden" onChange={e => {
              const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
              f.text().then(t => { try { const d = JSON.parse(t); if (!Array.isArray(d.medicines)) throw new Error('bad'); if (confirm('Restoring will replace the current data. Are you sure?')) { onRestore(d); setMsg('Backup restored successfully.'); } } catch { setMsg('This file is not a valid backup.'); } });
            }} /></label>
        </div>
      </section>
    </div>
  );
};
export default Reports;
