import React, { useMemo, useState } from 'react';
import { Medicine, Invoice } from '../types';
import {
  TrendingUp,
  History,
  Timer,
  CheckCircle2,
  Zap,
  ArrowRight,
  X,
  AlertTriangle,
  PackageX
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

interface AnalyticsProps {
  medicines: Medicine[];
  invoices: Invoice[];
}

type ViewMode = 'last30' | 'brand' | 'category' | 'allTime';

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

const parseExpiryDay = (value: string): Date | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || '');
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : startOfDay(d);
};

interface AuditEntry {
  key: string;
  date: Date;
  title: string;
  detail: string;
  amount?: number;
  kind: 'sale' | 'stock';
}

const Analytics: React.FC<AnalyticsProps> = ({ medicines, invoices }) => {
  const [mode, setMode] = useState<ViewMode>('last30');
  const [auditOpen, setAuditOpen] = useState(false);

  const medicineById = useMemo(() => {
    const map = new Map<string, Medicine>();
    medicines.forEach(m => map.set(m.id, m));
    return map;
  }, [medicines]);

  // Real units sold, grouped according to the selected view.
  const performanceData = useMemo(() => {
    const cutoff = new Date(startOfDay(new Date()).getTime() - 29 * 24 * 60 * 60 * 1000);
    const totals = new Map<string, number>();
    invoices.forEach(inv => {
      const d = new Date(inv.date);
      if (isNaN(d.getTime())) return;
      if (mode === 'last30' && d < cutoff) return;
      inv.items.forEach(item => {
        const med = medicineById.get(item.medicineId);
        let key: string;
        if (mode === 'brand') key = med?.brand?.trim() || 'Unknown Brand';
        else if (mode === 'category') key = med?.category || 'Unknown Category';
        else key = item.name || med?.name || 'Unknown Item';
        totals.set(key, (totals.get(key) || 0) + item.quantity);
      });
    });
    return Array.from(totals.entries())
      .map(([name, sales]) => ({ name, sales }))
      .filter(d => d.sales > 0)
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 8);
  }, [invoices, medicineById, mode]);

  const modeLabel =
    mode === 'last30' ? 'Units sold in the last 30 days, by item' :
    mode === 'brand' ? 'Units sold all time, grouped by brand' :
    mode === 'category' ? 'Units sold all time, grouped by category' :
    'Units sold all time, by item';

  // Real inventory health, matching Dashboard/App logic.
  const health = useMemo(() => {
    const today = startOfDay(new Date());
    const in30 = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
    let lowStock = 0;
    let expiring30 = 0;
    let expired = 0;
    let nearest: { medicine: string; batchNumber: string; expiry: Date } | null = null;

    medicines.forEach(med => {
      let sellableStock = 0;
      med.batches.forEach(batch => {
        if (batch.stock <= 0) return;
        const exp = parseExpiryDay(batch.expiryDate);
        if (!exp) return;
        if (exp <= today) {
          expired++;
        } else {
          sellableStock += batch.stock;
          if (exp <= in30) expiring30++;
          if (!nearest || exp < nearest.expiry) {
            nearest = { medicine: med.name, batchNumber: batch.batchNumber, expiry: exp };
          }
        }
      });
      if (sellableStock <= med.minThreshold) lowStock++;
    });
    return { lowStock, expiring30, expired, nearest };
  }, [medicines]);

  // Real metric boxes.
  const metrics = useMemo(() => {
    const today = startOfDay(new Date());
    const sixMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 6, today.getDate());
    const soldRecently = new Set<string>();
    invoices.forEach(inv => {
      const d = new Date(inv.date);
      if (isNaN(d.getTime()) || d < sixMonthsAgo) return;
      inv.items.forEach(item => soldRecently.add(item.medicineId));
    });
    const leastSelling = medicines.filter(m => !soldRecently.has(m.id)).length;

    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const lastMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const firstSeen = new Map<string, Date>();
    invoices.forEach(inv => {
      const d = new Date(inv.date);
      if (isNaN(d.getTime())) return;
      const key = (inv.customerPhone || inv.customerName || '').trim().toLowerCase();
      if (!key) return;
      const prev = firstSeen.get(key);
      if (!prev || d < prev) firstSeen.set(key, d);
    });
    let newThisMonth = 0;
    let newLastMonth = 0;
    firstSeen.forEach(d => {
      if (d >= monthStart) newThisMonth++;
      else if (d >= lastMonthStart) newLastMonth++;
    });

    const totalSales = invoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
    const avgTransaction = invoices.length > 0 ? totalSales / invoices.length : 0;
    const maxTransaction = invoices.length > 0 ? Math.max(...invoices.map(inv => inv.totalAmount)) : 0;

    return { leastSelling, newThisMonth, newLastMonth, totalCustomers: firstSeen.size, avgTransaction, maxTransaction };
  }, [medicines, invoices]);

  const topSeller = performanceData.length > 0 && (mode === 'last30' || mode === 'allTime') ? performanceData[0] : null;

  const insights: { tone: 'good' | 'warn' | 'neutral'; title: string; text: string }[] = [];
  if (topSeller) {
    insights.push({
      tone: 'good',
      title: 'Top Seller',
      text: `${topSeller.name} is the best seller with ${topSeller.sales} unit${topSeller.sales === 1 ? '' : 's'} sold ${mode === 'last30' ? 'in the last 30 days' : 'all time'}. Keep it well stocked.`
    });
  }
  if (health.lowStock > 0) {
    insights.push({
      tone: 'warn',
      title: 'Low Stock Alert',
      text: `${health.lowStock} item${health.lowStock === 1 ? ' is' : 's are'} at or below the minimum stock level. Reorder soon to avoid running out.`
    });
  }
  if (health.expired > 0) {
    insights.push({
      tone: 'warn',
      title: 'Expired Stock',
      text: `${health.expired} expired batch${health.expired === 1 ? '' : 'es'} still in stock. Remove ${health.expired === 1 ? 'it' : 'them'} from the shelf and record the return or disposal.`
    });
  } else if (health.expiring30 > 0 && health.nearest) {
    insights.push({
      tone: 'neutral',
      title: 'Expiry Watch',
      text: `${health.expiring30} batch${health.expiring30 === 1 ? '' : 'es'} expire within 30 days. Nearest: ${health.nearest.medicine} (Batch ${health.nearest.batchNumber}) on ${health.nearest.expiry.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}.`
    });
  }
  if (medicines.length > 0 && metrics.leastSelling > 0) {
    insights.push({
      tone: 'neutral',
      title: 'Slow Moving Stock',
      text: `${metrics.leastSelling} of ${medicines.length} item${medicines.length === 1 ? '' : 's'} had no sales in the last 6 months. Consider clearance or stop reordering.`
    });
  }

  // Real audit trail: sales invoices + recorded stock adjustments.
  const auditEntries = useMemo<AuditEntry[]>(() => {
    const entries: AuditEntry[] = [];
    invoices.forEach(inv => {
      const d = new Date(inv.date);
      if (isNaN(d.getTime())) return;
      const itemCount = inv.items.reduce((sum, item) => sum + item.quantity, 0);
      entries.push({
        key: `inv-${inv.id}`,
        date: d,
        title: `Sale to ${inv.customerName || 'Customer'}`,
        detail: `Invoice ${inv.id} · ${itemCount} unit${itemCount === 1 ? '' : 's'} · ${inv.paymentMethod}${inv.gstTotal ? ` · GST ₹${inv.gstTotal.toLocaleString('en-IN')}` : ''}`,
        amount: inv.totalAmount,
        kind: 'sale'
      });
    });
    medicines.forEach(med => {
      med.batches.forEach(batch => {
        (batch.adjustmentHistory || []).forEach(adj => {
          const d = new Date(adj.date);
          if (isNaN(d.getTime())) return;
          entries.push({
            key: `adj-${adj.id}`,
            date: d,
            title: `Stock adjustment: ${med.name}`,
            detail: `Batch ${batch.batchNumber} · ${adj.delta > 0 ? '+' : ''}${adj.delta} units → ${adj.newTotal} in stock${adj.reason ? ` · ${adj.reason}` : ''}${adj.user ? ` · by ${adj.user}` : ''}`,
            kind: 'stock'
          });
        });
      });
    });
    return entries.sort((a, b) => b.date.getTime() - a.date.getTime());
  }, [invoices, medicines]);

  return (
    <div className="space-y-10 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white p-6 md:p-10 rounded-[48px] border border-slate-100 shadow-sm">
           <div className="flex flex-wrap items-center justify-between gap-4 mb-10">
              <div>
                <h3 className="text-xl font-black text-slate-900 flex items-center gap-3">
                   <TrendingUp className="text-indigo-600" /> Sales Velocity (Units)
                </h3>
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-1">{modeLabel}</p>
              </div>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as ViewMode)}
                className="bg-slate-50 border-none rounded-xl text-[10px] font-black uppercase tracking-widest px-4 py-2 outline-none cursor-pointer"
              >
                 <option value="last30">Last 30 Days</option>
                 <option value="brand">By Brand</option>
                 <option value="category">By Category</option>
                 <option value="allTime">All Time</option>
              </select>
           </div>
           {performanceData.length > 0 ? (
             <div className="h-[350px]">
                <ResponsiveContainer width="100%" height="100%">
                   <BarChart data={performanceData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10, fontWeight: 900}} interval={0} angle={performanceData.length > 5 ? -20 : 0} textAnchor={performanceData.length > 5 ? 'end' : 'middle'} height={performanceData.length > 5 ? 60 : 30} />
                      <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10}} allowDecimals={false} />
                      <Tooltip
                        cursor={{fill: '#f8fafc'}}
                        formatter={(value: any) => [`${Number(value).toLocaleString('en-IN')} units`, 'Sold']}
                        contentStyle={{borderRadius: '24px', border: 'none', boxShadow: '0 25px 50px -12px rgb(0 0 0 / 0.15)', padding: '16px'}}
                      />
                      <Bar dataKey="sales" radius={[12, 12, 12, 12]} barSize={40}>
                         {performanceData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={index === 0 ? '#6366f1' : '#E2E8F0'} />
                         ))}
                      </Bar>
                   </BarChart>
                </ResponsiveContainer>
             </div>
           ) : (
             <div className="h-[350px] flex flex-col items-center justify-center text-slate-300 text-center px-6">
               <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                 <PackageX size={40} className="opacity-10" />
               </div>
               <p className="text-sm font-bold uppercase tracking-widest leading-relaxed">
                 {invoices.length === 0 ? 'No sales yet' : mode === 'last30' ? 'No sales in the last 30 days' : 'No sales to show'}
               </p>
               <p className="text-xs font-bold text-slate-400 mt-2">Sales velocity will appear here once invoices are created.</p>
             </div>
           )}
        </div>

        <div className="space-y-8">
           <div className="bg-white p-6 md:p-10 rounded-[48px] border border-slate-100 shadow-sm">
              <h3 className="text-xl font-black text-slate-900 flex items-center gap-3 mb-8">
                 <Zap className="text-indigo-600" /> Insights
              </h3>
              <div className="space-y-6">
                 {insights.length > 0 ? insights.map((insight, i) => (
                   <div key={i} className={`p-6 rounded-[32px] border flex items-start gap-4 ${
                     insight.tone === 'good' ? 'bg-indigo-50 border-indigo-100' :
                     insight.tone === 'warn' ? 'bg-rose-50 border-rose-100' :
                     'bg-slate-50 border-slate-200'
                   }`}>
                      <div className={`p-2 rounded-xl text-white mt-1 ${
                        insight.tone === 'good' ? 'bg-indigo-600' :
                        insight.tone === 'warn' ? 'bg-rose-500' : 'bg-slate-400'
                      }`}>
                         {insight.tone === 'good' ? <CheckCircle2 size={16} /> :
                          insight.tone === 'warn' ? <AlertTriangle size={16} /> : <Timer size={16} />}
                      </div>
                      <div>
                         <p className={`text-[10px] font-black uppercase tracking-widest mb-1 ${
                           insight.tone === 'good' ? 'text-indigo-900' :
                           insight.tone === 'warn' ? 'text-rose-900' : 'text-slate-500'
                         }`}>{insight.title}</p>
                         <p className={`text-xs font-bold leading-relaxed ${
                           insight.tone === 'good' ? 'text-indigo-700' :
                           insight.tone === 'warn' ? 'text-rose-700' : 'text-slate-600'
                         }`}>{insight.text}</p>
                      </div>
                   </div>
                 )) : (
                   <div className="p-6 bg-slate-50 rounded-[32px] border border-slate-200 text-center">
                     <p className="text-xs font-bold text-slate-500 leading-relaxed">
                       No insights yet. Add medicines and record sales, and stock and sales insights will appear here.
                     </p>
                   </div>
                 )}
              </div>
              <button
                onClick={() => setAuditOpen(true)}
                className="w-full mt-10 py-4 bg-slate-900 text-white font-black rounded-2xl flex items-center justify-center gap-3 hover:bg-black transition-all text-[10px] uppercase tracking-widest"
              >
                 Full Audit Log <ArrowRight size={14} />
              </button>
           </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
         <MetricBox
           label="Least Selling Items"
           value={metrics.leastSelling.toString()}
           sub={medicines.length === 0 ? 'No items yet' : 'No sales in last 6 months'}
           status={metrics.leastSelling > 0 ? 'warning' : 'success'}
         />
         <MetricBox
           label="New Customers This Month"
           value={metrics.newThisMonth.toString()}
           sub={metrics.totalCustomers === 0 ? 'No customers yet' : `${metrics.newLastMonth} last month · ${metrics.totalCustomers} total`}
           status={metrics.newThisMonth > 0 ? 'success' : 'neutral'}
         />
         <MetricBox
           label="Avg Transaction Value"
           value={invoices.length > 0 ? `₹${Math.round(metrics.avgTransaction).toLocaleString('en-IN')}` : '₹0'}
           sub={invoices.length > 0 ? `Max: ₹${metrics.maxTransaction.toLocaleString('en-IN')} · ${invoices.length} invoice${invoices.length === 1 ? '' : 's'}` : 'No sales yet'}
           status="neutral"
         />
      </div>

      {auditOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setAuditOpen(false)}>
          <div
            className="bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[32px] shadow-2xl p-6 md:p-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-8 sticky top-0 bg-white pb-4">
              <h3 className="text-xl font-black text-slate-900 flex items-center gap-3">
                <History className="text-indigo-600" /> Audit Log
              </h3>
              <button onClick={() => setAuditOpen(false)} aria-label="Close audit log" className="p-2 bg-slate-100 rounded-xl text-slate-600 hover:bg-slate-200 transition-colors">
                <X size={18} />
              </button>
            </div>
            {auditEntries.length > 0 ? (
              <div className="space-y-3">
                {auditEntries.map(entry => (
                  <div key={entry.key} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-black text-slate-900 text-sm truncate">{entry.title}</p>
                      <p className="text-[11px] font-bold text-slate-400 mt-1 break-words">{entry.detail}</p>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-2">
                        {entry.date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                        {' · '}
                        {entry.date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
                      </p>
                    </div>
                    {typeof entry.amount === 'number' && (
                      <span className="shrink-0 font-black text-emerald-600 text-sm">₹{entry.amount.toLocaleString('en-IN')}</span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-16 flex flex-col items-center justify-center text-slate-300 text-center px-6">
                <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                  <History size={40} className="opacity-10" />
                </div>
                <p className="text-sm font-bold uppercase tracking-widest leading-relaxed">No activity yet</p>
                <p className="text-xs font-bold text-slate-400 mt-2">Sales and stock adjustments will be listed here.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const MetricBox = ({ label, value, sub, status }: { label: string; value: string; sub: string; status: 'success' | 'warning' | 'neutral' }) => (
  <div className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm flex flex-col justify-between h-56">
    <div>
       <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">{label}</p>
       <h4 className="text-4xl font-black text-slate-900 tracking-tighter">{value}</h4>
    </div>
    <div className={`text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-xl w-fit ${
      status === 'success' ? 'bg-emerald-50 text-emerald-600' :
      status === 'warning' ? 'bg-rose-50 text-rose-600' :
      'bg-slate-50 text-slate-500'
    }`}>
      {sub}
    </div>
  </div>
);

export default Analytics;
