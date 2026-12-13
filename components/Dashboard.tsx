import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  Package,
  AlertCircle,
  ArrowRight,
  Clock,
  CalendarCheck,
  PhoneCall,
  UserCheck,
  CalendarX2
} from 'lucide-react';
import { DashboardStats, Medicine, Invoice } from '../types';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface DashboardProps {
  stats: DashboardStats;
  medicines: Medicine[];
  invoices: Invoice[];
}

type Period = 'weekly' | 'monthly';

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Parse an expiry date (usually YYYY-MM-DD) as a local calendar day. */
const parseExpiryDay = (value: string): Date | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || '');
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : startOfDay(d);
};

const Dashboard: React.FC<DashboardProps> = ({ medicines, invoices }) => {
  const [period, setPeriod] = useState<Period>('weekly');
  const [showAllRefills, setShowAllRefills] = useState(false);

  // KPIs computed from real data, matching App logic:
  // expiry counts = batches with stock > 0, expiry > today and <= today + 30 / + 90 days;
  // expired (expiry <= today, stock > 0) counted separately;
  // low stock = sellable (non-expired) stock <= minThreshold.
  const kpis = useMemo(() => {
    const today = startOfDay(new Date());
    const in30 = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
    const in90 = new Date(today.getTime() + 90 * 24 * 60 * 60 * 1000);
    let stockValue = 0;
    let lowStock = 0;
    let expiring30 = 0;
    let expiring90 = 0;
    let expired = 0;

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
          if (exp <= in90) expiring90++;
        }
      });
      stockValue += med.price * sellableStock;
      if (sellableStock <= med.minThreshold) lowStock++;
    });

    const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
    let todaySales = 0;
    let yesterdaySales = 0;
    let todayInvoiceCount = 0;
    invoices.forEach(inv => {
      const d = new Date(inv.date);
      if (isNaN(d.getTime())) return;
      const day = startOfDay(d).getTime();
      if (day === today.getTime()) { todaySales += inv.totalAmount; todayInvoiceCount++; }
      if (day === yesterday.getTime()) yesterdaySales += inv.totalAmount;
    });

    return { stockValue, lowStock, expiring30, expiring90, expired, todaySales, yesterdaySales, todayInvoiceCount };
  }, [medicines, invoices]);

  const todaySalesBadge = kpis.yesterdaySales > 0
    ? `${kpis.todaySales >= kpis.yesterdaySales ? '+' : ''}${(((kpis.todaySales - kpis.yesterdaySales) / kpis.yesterdaySales) * 100).toFixed(1)}% vs yesterday`
    : kpis.todayInvoiceCount > 0
      ? `${kpis.todayInvoiceCount} invoice${kpis.todayInvoiceCount === 1 ? '' : 's'} today`
      : 'No sales yet';

  // Real sales series: Weekly = last 7 days by day, Monthly = last 6 months by month.
  const chartData = useMemo(() => {
    const today = startOfDay(new Date());
    if (period === 'weekly') {
      return Array.from({ length: 7 }, (_, i) => {
        const day = new Date(today.getTime() - (6 - i) * 24 * 60 * 60 * 1000);
        const sales = invoices
          .filter(inv => {
            const d = new Date(inv.date);
            return !isNaN(d.getTime()) && startOfDay(d).getTime() === day.getTime();
          })
          .reduce((sum, inv) => sum + inv.totalAmount, 0);
        return {
          name: day.toLocaleDateString('en-IN', { weekday: 'short' }),
          label: day.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }),
          sales
        };
      });
    }
    return Array.from({ length: 6 }, (_, i) => {
      const monthStart = new Date(today.getFullYear(), today.getMonth() - (5 - i), 1);
      const nextMonth = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1);
      const sales = invoices
        .filter(inv => {
          const d = new Date(inv.date);
          return !isNaN(d.getTime()) && d >= monthStart && d < nextMonth;
        })
        .reduce((sum, inv) => sum + inv.totalAmount, 0);
      const label = monthStart.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
      return { name: monthStart.toLocaleDateString('en-IN', { month: 'short' }), label, sales };
    });
  }, [invoices, period]);

  const periodTotal = chartData.reduce((sum, d) => sum + d.sales, 0);

  // Logic for Refill Pipeline (Chronic Patients)
  const allRefills = useMemo(() => invoices
    .filter(inv => inv.isChronic && inv.treatmentDuration)
    .map(inv => {
      const invoiceDate = new Date(inv.date);
      const refillDate = new Date(invoiceDate);
      refillDate.setDate(invoiceDate.getDate() + (inv.treatmentDuration || 0));
      const diffDays = Math.ceil((startOfDay(refillDate).getTime() - startOfDay(new Date()).getTime()) / (1000 * 60 * 60 * 24));
      return { ...inv, refillDate, diffDays };
    })
    .sort((a, b) => a.diffDays - b.diffDays), [invoices]);

  // Default: only running out in the next 7 days (including already ran out)
  const dueRefills = allRefills.filter(item => item.diffDays <= 7);
  const visibleRefills = showAllRefills ? allRefills : dueRefills;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <StatCard
          title="Stock Value"
          value={`₹${kpis.stockValue.toLocaleString('en-IN')}`}
          icon={<Package className="text-blue-600" size={24} />}
          trend={`${medicines.length} item${medicines.length === 1 ? '' : 's'}`}
          color="bg-blue-50"
        />
        <StatCard
          title="Low Stock"
          value={kpis.lowStock.toString()}
          icon={<AlertCircle className="text-red-600" size={24} />}
          trend={kpis.lowStock > 0 ? 'Critical' : 'All OK'}
          color="bg-red-50"
        />
        <StatCard
          title="Today's Sales"
          value={`₹${kpis.todaySales.toLocaleString('en-IN')}`}
          icon={<TrendingUp className="text-emerald-600" size={24} />}
          trend={todaySalesBadge}
          color="bg-emerald-50"
        />
        <StatCard
          title="Near Expiry (90d)"
          value={kpis.expiring90.toString()}
          icon={<AlertCircle className="text-amber-600" size={24} />}
          trend={kpis.expiring90 > 0 ? 'Monitor' : 'Clear'}
          color="bg-amber-50"
        />
        <StatCard
          title="Expiring Soon (30d)"
          value={kpis.expiring30.toString()}
          icon={<Clock className="text-rose-600" size={24} />}
          trend={kpis.expiring30 > 0 ? 'Urgent' : 'Clear'}
          color="bg-rose-50"
        />
        <StatCard
          title="Expired Batches"
          value={kpis.expired.toString()}
          icon={<CalendarX2 className="text-slate-600" size={24} />}
          trend={kpis.expired > 0 ? 'Remove' : 'Clear'}
          color="bg-slate-100"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Sales Chart */}
        <div className="tm-chart lg:col-span-2 bg-white p-6 md:p-10 rounded-[48px] shadow-sm border border-slate-100 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-10">
            <div>
              <h3 className="text-xl font-black text-slate-900 tracking-tight">Financial Velocity</h3>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-1">
                {period === 'weekly' ? 'Last 7 days' : 'Last 6 months'} · Total ₹{periodTotal.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="flex bg-slate-100 p-1 rounded-xl">
               <button
                 onClick={() => setPeriod('weekly')}
                 className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest ${period === 'weekly' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400'}`}
               >Weekly</button>
               <button
                 onClick={() => setPeriod('monthly')}
                 className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest ${period === 'monthly' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400'}`}
               >Monthly</button>
            </div>
          </div>
          {periodTotal > 0 ? (
            <div className="h-[350px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35}/>
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10, fontWeight: 700}} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10}} />
                  <Tooltip
                    formatter={(value: any) => [`₹${Number(value).toLocaleString('en-IN')}`, "Sales"]}
                    labelFormatter={(_label: any, payload: any) => payload?.[0]?.payload?.label ?? _label}
                    contentStyle={{borderRadius: '24px', border: 'none', boxShadow: '0 25px 50px -12px rgb(0 0 0 / 0.15)', padding: '16px'}}
                  />
                  <Area type="monotone" dataKey="sales" stroke="#6366f1" strokeWidth={4} dot={{r:4,fill:"#6366f1",stroke:"#fff",strokeWidth:2}} activeDot={{r:6}} fillOpacity={1} fill="url(#colorSales)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[350px] w-full flex flex-col items-center justify-center text-slate-300 text-center px-6">
              <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                <TrendingUp size={40} className="opacity-10" />
              </div>
              <p className="text-sm font-bold uppercase tracking-widest leading-relaxed">
                {invoices.length === 0 ? 'No sales yet' : `No sales in the ${period === 'weekly' ? 'last 7 days' : 'last 6 months'}`}
              </p>
              <p className="text-xs font-bold text-slate-400 mt-2">Sales will appear here once invoices are created.</p>
            </div>
          )}
        </div>

        {/* Refill Pipeline Widget */}
        <div className="bg-white p-6 md:p-10 rounded-[48px] shadow-sm border border-slate-100 flex flex-col">
          <div className="flex items-center justify-between mb-8">
             <h3 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-3">
               <CalendarCheck className="text-indigo-600" size={24} />
               Refill Pipeline
             </h3>
             <span className="bg-indigo-50 text-indigo-600 px-3 py-1 rounded-full text-[10px] font-black uppercase">{dueRefills.length} Due</span>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto pr-2 custom-scrollbar max-h-[420px]">
            {visibleRefills.length > 0 ? visibleRefills.map((item) => (
              <div key={item.id} className="p-5 bg-slate-50 rounded-[32px] border border-transparent hover:border-indigo-100 transition-all group">
                <div className="flex justify-between items-start mb-4">
                   <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-white flex items-center justify-center text-indigo-600 border border-slate-100 shadow-sm">
                         <UserCheck size={20} />
                      </div>
                      <div>
                         <p className="font-black text-slate-900 text-sm leading-none mb-1">{item.customerName}</p>
                         <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{item.customerPhone}</p>
                      </div>
                   </div>
                   <div className={`px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-tighter ${
                      item.diffDays <= 0 ? 'bg-rose-100 text-rose-600' :
                      item.diffDays <= 3 ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'
                   }`}>
                      {item.diffDays <= 0 ? 'Out of Meds' : `Refill in ${item.diffDays}d`}
                   </div>
                </div>
                <div className="flex items-center justify-between pt-4 border-t border-slate-200/50">
                   <div className="text-[9px] font-bold text-slate-400">
                      Expected Refill: <span className="text-slate-600">{item.refillDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                   </div>
                   {item.customerPhone ? (
                     <a href={`tel:${item.customerPhone}`} aria-label={`Call ${item.customerName}`} className="p-2 bg-indigo-600 text-white rounded-xl shadow-lg shadow-indigo-200 hover:scale-110 transition-transform">
                        <PhoneCall size={14} />
                     </a>
                   ) : null}
                </div>
              </div>
            )) : (
              <div className="h-full flex flex-col items-center justify-center text-slate-300 text-center px-6 py-10">
                <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                   <CalendarCheck size={40} className="opacity-10" />
                </div>
                <p className="text-sm font-bold uppercase tracking-widest leading-relaxed">
                  {allRefills.length === 0 ? 'No Chronic Refills Yet' : 'No Chronic Refills Pending Action'}
                </p>
              </div>
            )}
          </div>

          <button
            onClick={() => setShowAllRefills(v => !v)}
            disabled={allRefills.length === 0}
            className="w-full mt-8 py-4 bg-slate-900 text-white font-black rounded-2xl text-[10px] uppercase tracking-[0.3em] hover:bg-black transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
             {showAllRefills ? 'Show Due Only' : `Full Care Management (${allRefills.length})`} <ArrowRight size={14} className="inline ml-2" />
          </button>
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ title, value, icon, trend, color }: { title: string, value: string, icon: React.ReactNode, trend: string, color: string }) => (
  <div className="tm-stat bg-white p-8 rounded-[44px] shadow-sm border border-slate-100 transition-all hover:shadow-xl group">
    <div className="flex justify-between items-start mb-6">
      <div className={`${color} tm-icon3d p-4 rounded-2xl shadow-inner`}>
        {icon}
      </div>
      <span className={`text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-tighter ${
        trend.startsWith('+') || trend === 'All OK' || trend === 'Clear' ? 'bg-emerald-50 text-emerald-600' :
        trend.startsWith('-') || trend === 'Critical' || trend === 'Urgent' || trend === 'Remove' ? 'bg-rose-100 text-rose-600' :
        'bg-slate-100 text-slate-600'
      }`}>
        {trend}
      </span>
    </div>
    <p className="text-slate-400 font-black text-[10px] uppercase tracking-widest mb-1">{title}</p>
    <h4 className="text-3xl font-black text-slate-900 tracking-tighter">{value}</h4>
  </div>
);

export default Dashboard;
