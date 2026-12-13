
import React, { useState } from 'react';
import { Expense, Invoice } from '../types';
import { 
  Wallet, 
  Plus, 
  ArrowUpRight, 
  ArrowDownRight, 
  FileText, 
  PieChart, 
  IndianRupee, 
  Download,
  Search,
  CheckCircle2,
  Calendar,
  Building2,
  Zap
} from 'lucide-react';

interface AccountingProps {
  expenses: Expense[];
  setExpenses: React.Dispatch<React.SetStateAction<Expense[]>>;
  invoices: Invoice[];
}

const Accounting: React.FC<AccountingProps> = ({ expenses, setExpenses, invoices }) => {
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [showGstReport, setShowGstReport] = useState(false);

  const totalRevenue = invoices.reduce((acc, inv) => acc + inv.totalAmount, 0);
  // Real GST from invoice records: prefer each invoice's recorded gstTotal,
  // otherwise compute from its line items (taxable total x GST rate).
  const invoiceGst = (inv: Invoice) => inv.gstTotal != null && inv.gstTotal !== 0
    ? inv.gstTotal
    : (inv.items || []).reduce((a, it) => a + it.total * (it.gstRate || 0) / 100, 0);
  const totalGstCollected = invoices.reduce((acc, inv) => acc + invoiceGst(inv), 0);
  const totalExpenseAmount = expenses.reduce((acc, exp) => acc + exp.amount, 0);
  const salesMinusExpenses = totalRevenue - totalExpenseAmount;

  // GST summary by rate slab (+ HSN when recorded on the line item)
  const gstSlabs = (() => {
    const map = new Map<string, { rate: number | null; hsn: string; taxable: number; gst: number; lines: number }>();
    invoices.forEach(inv => {
      if (inv.items && inv.items.length > 0) {
        inv.items.forEach(it => {
          const rate = it.gstRate ?? null;
          const hsn = it.hsnCode || '';
          const key = `${rate ?? 'unknown'}|${hsn}`;
          const row = map.get(key) || { rate, hsn, taxable: 0, gst: 0, lines: 0 };
          row.taxable += it.total;
          row.gst += it.total * (it.gstRate || 0) / 100;
          row.lines += 1;
          map.set(key, row);
        });
      } else if (invoiceGst(inv) > 0) {
        const row = map.get('unknown|') || { rate: null, hsn: '', taxable: 0, gst: 0, lines: 0 };
        row.taxable += inv.subtotal ?? Math.max(0, inv.totalAmount - invoiceGst(inv));
        row.gst += invoiceGst(inv);
        row.lines += 1;
        map.set('unknown|', row);
      }
    });
    return [...map.values()].sort((a, b) => (a.rate ?? 999) - (b.rate ?? 999));
  })();
  const slabGstTotal = gstSlabs.reduce((a, r) => a + r.gst, 0);
  const slabTaxableTotal = gstSlabs.reduce((a, r) => a + r.taxable, 0);

  const downloadGstReport = () => {
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows: any[][] = [
      ['GST Report', `Generated ${new Date().toLocaleString('en-IN')}`],
      ['Invoices included', invoices.length],
      [],
      ['GST Rate %', 'HSN Code', 'Taxable Value (Rs)', 'GST Amount (Rs)', 'CGST (Rs)', 'SGST (Rs)', 'Line Items'],
      ...gstSlabs.map(r => [r.rate == null ? 'Not recorded' : r.rate, r.hsn || 'Not recorded', r.taxable.toFixed(2), r.gst.toFixed(2), (r.gst / 2).toFixed(2), (r.gst / 2).toFixed(2), r.lines]),
      ['Total', '', slabTaxableTotal.toFixed(2), slabGstTotal.toFixed(2), (slabGstTotal / 2).toFixed(2), (slabGstTotal / 2).toFixed(2), ''],
      [],
      ['Invoice', 'Date', 'Customer', 'Total (Rs)', 'GST (Rs)'],
      ...invoices.map(inv => [inv.id, new Date(inv.date).toLocaleDateString('en-IN'), inv.customerName, inv.totalAmount.toFixed(2), invoiceGst(inv).toFixed(2)]),
    ];
    const csvText = rows.map(r => r.map(esc).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csvText], { type: 'text/csv' }));
    a.download = `gst-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 500);
  };

  const addExpense = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const newExp: Expense = {
      id: `EXP-${Date.now()}`,
      date: new Date().toISOString(),
      category: formData.get('category') as any,
      description: formData.get('description') as string,
      amount: parseFloat(formData.get('amount') as string),
      paymentMode: formData.get('paymentMode') as any,
    };
    setExpenses([newExp, ...expenses]);
    setIsExpenseModalOpen(false);
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <SummaryCard title="Total Sales" value={totalRevenue} icon={<ArrowUpRight className="text-emerald-500" />} color="bg-emerald-50" />
        <SummaryCard title="GST Liability" value={totalGstCollected} icon={<FileText className="text-blue-500" />} color="bg-blue-50" />
        <SummaryCard title="Store Expenses" value={totalExpenseAmount} icon={<ArrowDownRight className="text-rose-500" />} color="bg-rose-50" />
        <SummaryCard title="Sales − Expenses" value={salesMinusExpenses} icon={<PieChart className="text-indigo-500" />} color="bg-indigo-50" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
           <div className="flex items-center justify-between">
              <h3 className="text-xl font-black text-slate-800 flex items-center gap-3">
                 <Wallet className="text-indigo-600" /> General Ledger
              </h3>
              <button 
                onClick={() => setIsExpenseModalOpen(true)}
                className="px-6 py-3 bg-slate-900 text-white font-black rounded-2xl hover:bg-black transition-all shadow-xl text-[10px] uppercase tracking-widest flex items-center gap-2"
              >
                <Plus size={16} /> Log Expense
              </button>
           </div>

           <div className="bg-white rounded-[32px] border border-slate-100 overflow-hidden shadow-sm">
              <table className="w-full text-left">
                 <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                       <th className="px-8 py-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Date</th>
                       <th className="px-8 py-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Category</th>
                       <th className="px-8 py-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Memo</th>
                       <th className="px-8 py-4 text-[10px] font-black uppercase text-slate-400 tracking-widest text-right">Amount</th>
                    </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-100">
                    {expenses.length > 0 ? expenses.map(exp => (
                       <tr key={exp.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-8 py-5 text-sm font-bold text-slate-500">{new Date(exp.date).toLocaleDateString()}</td>
                          <td className="px-8 py-5">
                             <span className="px-3 py-1 bg-slate-100 text-[10px] font-black text-slate-500 rounded-lg uppercase">{exp.category}</span>
                          </td>
                          <td className="px-8 py-5 text-sm font-black text-slate-800">{exp.description}</td>
                          <td className="px-8 py-5 text-right font-black text-rose-600">₹{exp.amount.toLocaleString('en-IN')}</td>
                       </tr>
                    )) : (
                       <tr><td colSpan={4} className="py-20 text-center text-slate-300 font-black uppercase text-[10px] tracking-widest">No entries found</td></tr>
                    )}
                 </tbody>
              </table>
           </div>
        </div>

        <div className="space-y-6">
           <h3 className="text-xl font-black text-slate-800 flex items-center gap-3">
              <Building2 className="text-indigo-600" /> GST Compliance
           </h3>
           <div className="bg-slate-900 rounded-[40px] p-8 text-white shadow-2xl relative overflow-hidden">
              <Zap className="absolute -right-8 -bottom-8 text-white/5" size={200} fill="currentColor" />
              <div className="relative z-10">
                 <p className="text-[10px] font-black uppercase tracking-[0.3em] opacity-50 mb-6">Tax Liability Summary</p>
                 <div className="space-y-6">
                    <div className="flex justify-between items-center border-b border-white/10 pb-4">
                       <span className="text-xs font-bold text-indigo-300 uppercase">GSTR-1 (Sales)</span>
                       <span className="font-black text-xl">₹{totalGstCollected.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-white/10 pb-4">
                       <span className="text-xs font-bold text-indigo-300 uppercase">CGST (half of GST)</span>
                       <span className="font-black text-xl">₹{(totalGstCollected / 2).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-white/10 pb-4">
                       <span className="text-xs font-bold text-indigo-300 uppercase">SGST (half of GST)</span>
                       <span className="font-black text-xl">₹{(totalGstCollected / 2).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
                    </div>
                    <p className="text-[11px] font-bold text-indigo-300/80">ITC (input tax credit) is not tracked in this app — claim it from your purchase bills when filing. Figures above are the GST collected on {invoices.length} invoice{invoices.length === 1 ? '' : 's'}.</p>
                 </div>
                 <button onClick={() => { setShowGstReport(true); downloadGstReport(); }} className="w-full mt-10 py-4 bg-white text-slate-900 font-black rounded-2xl hover:bg-indigo-50 transition-all uppercase tracking-widest text-[10px] flex items-center justify-center gap-2">
                    <Download size={14} /> Generate GST Report (CSV)
                 </button>
              </div>
           </div>
        </div>
      </div>

      {showGstReport && (
        <div className="bg-white rounded-[32px] border border-slate-100 shadow-sm p-6 md:p-8">
          <h3 className="text-xl font-black text-slate-800 flex items-center gap-3 mb-2"><FileText className="text-blue-500" /> GST Report — by Rate Slab</h3>
          <p className="text-xs font-bold text-slate-400 mb-6">Computed from {invoices.length} invoice{invoices.length === 1 ? '' : 's'}. The same report has been downloaded as a CSV file.</p>
          {gstSlabs.length === 0 ? (
            <p className="py-10 text-center font-bold text-slate-400">No GST recorded yet — total GST ₹0. GST will appear here once invoices with GST are billed.</p>
          ) : (
            <div className="overflow-x-auto"><table className="w-full text-left text-sm font-bold text-slate-600">
              <thead><tr className="text-[10px] uppercase tracking-widest text-slate-400 border-b border-slate-100">
                <th className="px-4 py-3">GST Rate</th><th className="px-4 py-3">HSN</th><th className="px-4 py-3 text-right">Taxable Value</th><th className="px-4 py-3 text-right">GST</th><th className="px-4 py-3 text-right">CGST</th><th className="px-4 py-3 text-right">SGST</th>
              </tr></thead>
              <tbody>
                {gstSlabs.map((r, i) => (
                  <tr key={i} className="border-b border-slate-50">
                    <td className="px-4 py-3 text-slate-900">{r.rate == null ? 'Not recorded' : `${r.rate}%`}</td>
                    <td className="px-4 py-3">{r.hsn || '—'}</td>
                    <td className="px-4 py-3 text-right">₹{r.taxable.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
                    <td className="px-4 py-3 text-right">₹{r.gst.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
                    <td className="px-4 py-3 text-right">₹{(r.gst / 2).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
                    <td className="px-4 py-3 text-right">₹{(r.gst / 2).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
                  </tr>
                ))}
                <tr className="font-black text-slate-900">
                  <td className="px-4 py-3" colSpan={2}>Total GST</td>
                  <td className="px-4 py-3 text-right">₹{slabTaxableTotal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
                  <td className="px-4 py-3 text-right text-emerald-600">₹{slabGstTotal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
                  <td className="px-4 py-3 text-right">₹{(slabGstTotal / 2).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
                  <td className="px-4 py-3 text-right">₹{(slabGstTotal / 2).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
                </tr>
              </tbody>
            </table></div>
          )}
        </div>
      )}

      {isExpenseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md">
           <div className="bg-white rounded-[40px] w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 md:p-10 shadow-2xl">
              <h2 className="text-2xl font-black text-slate-800 mb-8">Record Expenditure</h2>
              <form onSubmit={addExpense} className="space-y-6">
                 <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-slate-400 px-2 tracking-widest">Category</label>
                    <select name="category" className="w-full p-4 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none font-bold">
                       <option>Supplies</option>
                       <option>Rent</option>
                       <option>Salary</option>
                       <option>Electricity</option>
                       <option>Other</option>
                    </select>
                 </div>
                 <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-slate-400 px-2 tracking-widest">Description</label>
                    <input required name="description" className="w-full p-4 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none text-black font-bold" />
                 </div>
                 <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-slate-400 px-2 tracking-widest">Amount (₹)</label>
                    <input required type="number" name="amount" className="w-full p-4 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none text-black font-bold" />
                 </div>
                 <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-slate-400 px-2 tracking-widest">Payment Mode</label>
                    <select name="paymentMode" className="w-full p-4 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none font-bold">
                       <option>Cash</option>
                       <option>Bank</option>
                    </select>
                 </div>
                 <div className="flex gap-4 pt-6">
                    <button type="button" onClick={() => setIsExpenseModalOpen(false)} className="flex-1 py-4 bg-slate-100 text-slate-500 font-black rounded-2xl text-[10px] uppercase tracking-widest">Cancel</button>
                    <button type="submit" className="flex-1 py-4 bg-indigo-600 text-white font-black rounded-2xl text-[10px] uppercase tracking-widest shadow-xl shadow-indigo-600/20">Post Transaction</button>
                 </div>
              </form>
           </div>
        </div>
      )}
    </div>
  );
};

const SummaryCard = ({ title, value, icon, color }: any) => (
  <div className="bg-white p-8 rounded-[36px] border border-slate-100 shadow-sm group hover:shadow-xl transition-all">
    <div className={`${color} p-3 rounded-2xl w-fit mb-6 transition-transform group-hover:scale-110`}>
      {icon}
    </div>
    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{title}</p>
    <h4 className="text-2xl font-black text-slate-900 tracking-tighter">₹{value.toLocaleString('en-IN')}</h4>
  </div>
);

export default Accounting;
