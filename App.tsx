
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  LayoutDashboard, 
  Package, 
  Receipt, 
  AlertTriangle, 
  Settings, 
  Search, 
  Plus, 
  Menu, 
  X,
  TrendingUp,
  Clock,
  ShoppingCart,
  Zap,
  ClipboardList,
  Wallet,
  BarChart3,
  Users,
  Cloud,
  FileBarChart,
  Moon,
  Sun
} from 'lucide-react';
import { Medicine, Category, Invoice, DashboardStats, Batch, ReturnLog, Expense, Transaction, Customer, SupplierDue } from './types';
import Dashboard from './components/Dashboard';
import Inventory from './components/Inventory';
import Billing from './components/Billing';
import ExpiryTracker from './components/ExpiryTracker';
import Procurement from './components/Procurement';
import Accounting from './components/Accounting';
import Analytics from './components/Analytics';
import Customers from './components/Customers';
import ShopSettingsModal from './components/ShopSettingsModal';
import CloudLoginModal from './components/CloudLoginModal';
import Reports from './components/Reports';
import { cloudConfigured, getSession, onAuthChange, pullState, pushState } from './services/cloudSync';
import { ShopSettings } from './types';

// No demo data: a new shop starts empty and adds its own medicines.
const INITIAL_MEDICINES: Medicine[] = [];

const INITIAL_CUSTOMERS: Customer[] = [];

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<any>(() => new URLSearchParams(window.location.search).get('tab') || 'dashboard');
  const load = <T,>(key: string, fallback: T): T => { try { const v = localStorage.getItem('trustmeds:'+key); return v ? JSON.parse(v) : fallback; } catch { return fallback; } };
  const [medicines, setMedicines] = useState<Medicine[]>(() => load('medicines', INITIAL_MEDICINES));
  const [customers, setCustomers] = useState<Customer[]>(() => load('customers', INITIAL_CUSTOMERS));
  const [invoices, setInvoices] = useState<Invoice[]>(() => load('invoices', []));
  const [expenses, setExpenses] = useState<Expense[]>(() => load('expenses', []));
  const [returnLogs, setReturnLogs] = useState<ReturnLog[]>(() => load('returnLogs', []));
  const [suppliers, setSuppliers] = useState<SupplierDue[]>(() => load('suppliers', []));
  const [dark, setDark] = useState(() => { try { return localStorage.getItem('trustmeds:dark') === '1'; } catch { return false; } });
  const [globalQ, setGlobalQ] = useState('');
  const [shopSettings, setShopSettings] = useState<ShopSettings>(() => load('shopSettings', { shopName: 'TrustMeds', ownerName: '', address: '', phone: '', gstin: '', drugLicence: '', logoDataUrl: '', signatureDataUrl: '' }));
  const [showShopSettings, setShowShopSettings] = useState(false);
  const [showCloud, setShowCloud] = useState(false);
  const [cloudUser, setCloudUser] = useState<{id:string;email?:string}|null>(null);
  const [syncStatus, setSyncStatus] = useState(cloudConfigured ? 'Not logged in — data saved in this browser only' : 'Cloud not set up — data saved in this browser only');
  const ownerDisplayName = (shopSettings.ownerName || '').trim()
    || (cloudUser?.email ? cloudUser.email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : '')
    || 'Business Owner';
  const ownerInitials = ownerDisplayName.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'BO';
  const applyingRemote = useRef(false);
  useEffect(() => {
    if (!cloudConfigured) return;
    getSession().then(s => setCloudUser(s?.user ?? null));
    return onAuthChange(s => setCloudUser(s?.user ?? null));
  }, []);
  // On login: pull cloud data (cloud wins if present), otherwise upload local data.
  useEffect(() => {
    if (!cloudUser) return;
    (async () => {
      try {
        setSyncStatus('Syncing…');
        const remote: any = await pullState(cloudUser.id);
        if (remote) {
          applyingRemote.current = true;
          if (Array.isArray(remote.medicines)) setMedicines(remote.medicines);
          if (Array.isArray(remote.customers)) setCustomers(remote.customers);
          if (Array.isArray(remote.invoices)) setInvoices(remote.invoices);
          if (Array.isArray(remote.expenses)) setExpenses(remote.expenses);
          if (Array.isArray(remote.returnLogs)) setReturnLogs(remote.returnLogs);
          if (remote.shopSettings) setShopSettings(remote.shopSettings);
          if (Array.isArray(remote.suppliers)) setSuppliers(remote.suppliers);
          setTimeout(() => { applyingRemote.current = false; }, 500);
          setSyncStatus('Synced ✓ (downloaded from cloud)');
        } else {
          await pushState(cloudUser.id, { medicines, customers, invoices, expenses, returnLogs, shopSettings, suppliers } as any);
          setSyncStatus('Synced ✓ (uploaded to cloud)');
        }
      } catch (e:any) { setSyncStatus('Sync failed: ' + (e?.message || 'check connection')); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudUser?.id]);
  // Debounced push on any data change while logged in.
  useEffect(() => {
    if (!cloudUser || applyingRemote.current) return;
    const t = setTimeout(() => {
      pushState(cloudUser.id, { medicines, customers, invoices, expenses, returnLogs, shopSettings, suppliers } as any)
        .then(() => setSyncStatus('Synced ✓ ' + new Date().toLocaleTimeString()))
        .catch((e:any) => setSyncStatus('Sync failed: ' + (e?.message || 'offline?')));
    }, 1200);
    return () => clearTimeout(t);
  }, [cloudUser, medicines, customers, invoices, expenses, returnLogs, shopSettings, suppliers]);
  useEffect(() => { try { localStorage.setItem('trustmeds:shopSettings', JSON.stringify(shopSettings)); } catch {} }, [shopSettings]);
  useEffect(() => { try {
    localStorage.setItem('trustmeds:medicines', JSON.stringify(medicines));
    localStorage.setItem('trustmeds:customers', JSON.stringify(customers));
    localStorage.setItem('trustmeds:invoices', JSON.stringify(invoices));
    localStorage.setItem('trustmeds:expenses', JSON.stringify(expenses));
    localStorage.setItem('trustmeds:returnLogs', JSON.stringify(returnLogs));
    localStorage.setItem('trustmeds:suppliers', JSON.stringify(suppliers));
    localStorage.setItem('trustmeds:dark', dark ? '1' : '0');
  } catch {} }, [medicines, customers, invoices, expenses, returnLogs, suppliers, dark]);
  const exportCSV = () => {
    const rows = [['Name','Generic','Brand','Category','Manufacturer','Price','Stock','MinThreshold','Barcode'],
      ...medicines.map(m=>[m.name,m.genericName||'',m.brand||'',m.category,m.manufacturer||'',m.price,m.batches.reduce((a,b)=>a+b.stock,0),m.minThreshold,m.barcode||''])];
    const csv = rows.map(r=>r.map(c=>`"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
    const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'})); a.download='trustmeds-inventory.csv'; a.click(); URL.revokeObjectURL(a.href);
  };
  const importCSV = (file: File) => { file.text().then(text=>{
    const lines=text.trim().split(/\r?\n/).slice(1).filter(Boolean);
    const imported: Medicine[] = lines.map((line,i)=>{ const c=line.split(',').map(x=>x.replace(/^"|"$/g,'').trim());
      return { id:'imp-'+Date.now()+'-'+i, name:c[0]||'Unknown', genericName:c[1]||'', brand:c[2]||'', department:'Pharmacy', category:(c[3] as Category)||Category.GENERAL, manufacturer:c[4]||'', price:Number(c[5])||0, minThreshold:Number(c[7])||10, barcode:c[8]||'', batches:[{id:'b-'+Date.now()+'-'+i,batchNumber:'IMPORT',expiryDate:new Date(Date.now()+365*864e5).toISOString().slice(0,10),stock:Number(c[6])||0,purchasePrice:0}] } as Medicine; });
    if(imported.length) setMedicines(prev=>[...prev,...imported]);
  }); };
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const getTotalStock = (med: Medicine) => med.batches.reduce((sum, b) => sum + b.stock, 0);

  const stats: DashboardStats = useMemo(() => {
    const today = new Date();
    let stockValue = 0;
    let expiring90 = 0;
    let expiring30 = 0;
    let lowStock = 0;

    medicines.forEach(med => {
      const sellable = med.batches.filter(b => new Date(b.expiryDate) >= today);
      const totalStock = sellable.reduce((a, b) => a + b.stock, 0);
      stockValue += med.price * totalStock;
      if (totalStock <= med.minThreshold) lowStock++;
      med.batches.forEach(batch => {
        if (batch.stock <= 0) return;
        const expDate = new Date(batch.expiryDate);
        if (expDate > today && expDate <= new Date(today.getTime() + 90*24*60*60*1000)) expiring90++;
        if (expDate > today && expDate <= new Date(today.getTime() + 30*24*60*60*1000)) expiring30++;
      });
    });

    const todaySales = invoices
        .filter(inv => new Date(inv.date).toDateString() === today.toDateString())
        .reduce((acc, inv) => acc + inv.totalAmount, 0);

    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const monthInvoices = invoices.filter(inv => new Date(inv.date) >= monthStart);
    const monthSales = monthInvoices.reduce((a, i) => a + i.totalAmount, 0);
    const monthCogs = monthInvoices.reduce((a, inv) => a + inv.items.reduce((x, it) => {
      const med = medicines.find(m => m.id === it.medicineId);
      const pp = med && med.batches.length ? med.batches.reduce((s2, b) => s2 + b.purchasePrice, 0) / med.batches.length : 0;
      return x + pp * it.quantity;
    }, 0), 0);
    const totalExpenses = expenses.filter(e => new Date(e.date) >= monthStart).reduce((acc, exp) => acc + exp.amount, 0);

    return {
      totalStockValue: stockValue,
      expiringSoonCount: expiring90,
      expiringWithin30DaysCount: expiring30,
      outOfStockCount: lowStock,
      todaySales,
      monthlyProfit: monthSales - monthCogs - totalExpenses
    };
  }, [medicines, invoices, expenses]);

  const updateMedicine = (updatedMed: Medicine) => {
    setMedicines(medicines.map(m => m.id === updatedMed.id ? updatedMed : m));
  };

  const createInvoice = (invoice: Invoice) => {
    setInvoices([invoice, ...invoices]);
    const updatedMeds = medicines.map(med => {
      const soldItem = invoice.items.find(item => item.medicineId === med.id);
      if (soldItem) {
        let remainingToDeduct = soldItem.quantity;
        const sortedBatches = [...med.batches].sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());
        const todayStr = new Date().toISOString().slice(0, 10);
        const newBatches = sortedBatches.map(batch => {
          if (remainingToDeduct <= 0 || batch.expiryDate < todayStr) return batch; // expired stock is never sold
          if (batch.stock >= remainingToDeduct) {
            const updated = { ...batch, stock: batch.stock - remainingToDeduct };
            remainingToDeduct = 0;
            return updated;
          } else {
            remainingToDeduct -= batch.stock;
            return { ...batch, stock: 0 };
          }
        });
        return { ...med, batches: newBatches };
      }
      return med;
    });
    setMedicines(updatedMeds);
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} /> },
    { id: 'inventory', label: 'Inventory Master', icon: <Package size={20} /> },
    { id: 'billing', label: 'Billing/POS', icon: <Receipt size={20} /> },
    { id: 'customers', label: 'Patient Master', icon: <Users size={20} /> },
    { id: 'accounting', label: 'Accounting/GST', icon: <Wallet size={20} /> },
    { id: 'analytics', label: 'Analytics', icon: <BarChart3 size={20} /> },
    { id: 'expiry', label: 'Expiry Tracker', icon: <Clock size={20} /> },
    { id: 'procurement', label: 'Procurement', icon: <ClipboardList size={20} /> },
    { id: 'reports', label: 'Reports & Tools', icon: <FileBarChart size={20} /> },
  ];

  return (
    <div className={`flex h-screen overflow-hidden ${dark ? 'tm-dark' : ''}`}>
      <aside className={`${isSidebarOpen ? 'w-20 md:w-64' : 'w-20 md:w-24'} tm-sidebar bg-[#0F172A] transition-all duration-500 flex flex-col no-print`}>
        <div className="p-8 flex items-center gap-4">
          {shopSettings.logoDataUrl
            ? <img src={shopSettings.logoDataUrl} alt="Shop logo" className="h-12 w-12 object-contain bg-white rounded-2xl shadow-xl tm-icon3d" />
            : <div className="tm-logo bg-emerald-500 p-3 rounded-2xl shadow-xl shadow-emerald-500/30"><Zap className="text-white" size={24} fill="white" /></div>}
          {isSidebarOpen && <span className="hidden md:inline text-white font-black text-2xl tracking-tighter drop-shadow">{shopSettings.shopName || 'TrustMeds'}</span>}
        </div>

        <nav className="flex-1 px-4 mt-8 space-y-2">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id as any)}
              className={`tm-nav w-full flex items-center gap-4 p-4 rounded-2xl transition-all ${
                activeTab === item.id 
                ? 'tm-nav-active bg-emerald-600 text-white shadow-2xl shadow-emerald-600/40 translate-x-1' 
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {item.icon}
              {isSidebarOpen && <span className="hidden md:inline font-bold text-sm tracking-wide">{item.label}</span>}
            </button>
          ))}
        </nav>

        <div className="p-6 border-t border-slate-800 flex flex-col gap-4">
           <button onClick={() => setShowCloud(true)} title={syncStatus} className={`flex items-center gap-3 px-4 py-2 rounded-xl border ${cloudUser && isOnline ? 'border-emerald-900/50 bg-emerald-950/20 text-emerald-400' : 'border-slate-700 bg-slate-800/50 text-slate-300'}`}>
              <Cloud size={16} />
              <span className="text-[10px] font-black uppercase tracking-widest">{!isOnline ? 'Offline' : cloudUser ? 'Synced' : 'Login'}</span>
           </button>
           <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-4 text-slate-500 hover:text-white rounded-xl flex items-center justify-center">
            {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
           </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="tm-header min-h-20 bg-white/80 backdrop-blur-md border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-10 no-print z-10">
          <div className="flex items-center gap-8">
            <h1 className="text-2xl font-black text-slate-900 capitalize tracking-tight">{activeTab.replace('-', ' ')}</h1>
            <div className="hidden lg:flex items-center gap-2 px-4 py-2 bg-slate-100 rounded-full text-[10px] font-black text-slate-500 uppercase tracking-widest border border-slate-200">
               <Users size={12} />
               Admin Session • TrustMeds Central
            </div>
          </div>
          <div className="flex items-center gap-3 md:gap-6">
            {stats.outOfStockCount>0 && <button onClick={()=>setActiveTab('inventory')} className="flex items-center gap-2 px-4 py-2 bg-rose-50 text-rose-600 rounded-full text-[10px] font-black uppercase tracking-widest border border-rose-200"><AlertTriangle size={12}/>{stats.outOfStockCount} low stock</button>}
            <button onClick={()=>setShowCloud(true)} className="tm-btn px-4 py-2 bg-emerald-600 text-white rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg shadow-emerald-600/30">{cloudUser ? 'Cloud Synced' : 'Cloud Login'}</button>
            <button onClick={()=>setDark(!dark)} title="Dark mode" className="tm-btn p-2.5 bg-slate-900 text-white rounded-full">{dark ? <Sun size={16}/> : <Moon size={16}/>}</button>
            <button onClick={()=>setShowShopSettings(true)} className="tm-btn px-4 py-2 bg-slate-900 text-white rounded-full text-[10px] font-black uppercase tracking-widest">Shop Settings</button>
            <button onClick={exportCSV} className="tm-btn hidden sm:inline-block px-4 py-2 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-black uppercase tracking-widest border border-emerald-200">Export CSV</button>
            <label className="tm-btn hidden sm:inline-block px-4 py-2 bg-slate-100 text-slate-600 rounded-full text-[10px] font-black uppercase tracking-widest border border-slate-200 cursor-pointer">Import CSV<input type="file" accept=".csv" className="hidden" onChange={e=>{const f=e.target.files?.[0]; if(f) importCSV(f); e.target.value='';}} /></label>
            <div className="relative hidden xl:block">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" size={18} />
              <input type="text" value={globalQ} onChange={e=>setGlobalQ(e.target.value)} placeholder="Medicine search — name / generic / brand..." className="pl-12 pr-6 py-3 bg-slate-50 rounded-2xl text-xs font-bold border-none focus:ring-2 focus:ring-emerald-500 w-52 2xl:w-72 transition-all" />
              {globalQ.trim().length > 1 && (
                <div className="absolute right-0 top-full mt-2 w-96 max-h-80 overflow-y-auto bg-white rounded-3xl shadow-2xl border border-slate-100 p-2 z-50">
                  {medicines.filter(m => (m.name+' '+m.genericName+' '+m.brand+' '+(m.barcode||'')).toLowerCase().includes(globalQ.toLowerCase())).slice(0,12).map(m => {
                    const stock = m.batches.reduce((a,b)=>a+b.stock,0);
                    return <button key={m.id} onClick={()=>{setActiveTab('inventory'); setGlobalQ('');}} className="w-full text-left px-4 py-3 rounded-2xl hover:bg-emerald-50 flex justify-between gap-3">
                      <span className="text-sm font-black text-slate-800">{m.name}<span className="block text-[10px] font-bold text-slate-400">{m.genericName} · {m.brand}</span></span>
                      <span className={`text-xs font-black ${stock<=m.minThreshold?'text-rose-600':'text-emerald-600'}`}>Stock {stock}<span className="block text-slate-400">₹{m.price}</span></span>
                    </button>;
                  })}
                  {medicines.filter(m => (m.name+' '+m.genericName+' '+m.brand).toLowerCase().includes(globalQ.toLowerCase())).length===0 &&
                    <p className="px-4 py-3 text-sm font-bold text-slate-400">No medicine found</p>}
                </div>)}
            </div>
            <button onClick={()=>setShowShopSettings(true)} title="Business owner — click to edit in Shop Settings" className="flex items-center gap-3 pl-6 border-l border-slate-100 text-left">
              <div className="text-right hidden sm:block">
                <p className="text-[10px] font-black text-slate-700 uppercase leading-none max-w-[160px] truncate">{ownerDisplayName}</p>
                <p className="text-[9px] font-bold text-emerald-500 uppercase mt-1">Business Owner</p>
              </div>
              <div className="tm-avatar h-12 w-12 bg-slate-900 rounded-2xl flex items-center justify-center text-white font-black text-lg border-2 border-slate-100 shadow-sm">
                {ownerInitials}
              </div>
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 md:p-10 custom-scrollbar">
          {activeTab === 'dashboard' && <Dashboard stats={stats} medicines={medicines} invoices={invoices} />}
          {activeTab === 'inventory' && <Inventory medicines={medicines} onUpdate={updateMedicine} onAdd={(m)=>setMedicines([...medicines, m])} onDelete={(id)=>setMedicines(medicines.filter(x=>x.id!==id))} />}
          {activeTab === 'billing' && <Billing medicines={medicines} onInvoiceCreated={createInvoice} shopSettings={shopSettings} />}
          {activeTab === 'accounting' && <Accounting expenses={expenses} setExpenses={setExpenses} invoices={invoices} />}
          {activeTab === 'analytics' && <Analytics medicines={medicines} invoices={invoices} />}
          {activeTab === 'expiry' && <ExpiryTracker medicines={medicines} onUpdateMedicine={updateMedicine} onAddReturnLog={(log)=>setReturnLogs(prev=>[log,...prev])} returnLogs={returnLogs} />}
          {activeTab === 'procurement' && <Procurement medicines={medicines} />}
          {activeTab === 'reports' && <Reports medicines={medicines} invoices={invoices} customers={customers} expenses={expenses} shopSettings={shopSettings}
            suppliers={suppliers} setSuppliers={setSuppliers}
            onMarkDuePaid={(id)=>setInvoices(prev=>prev.map(i=>i.id===id?{...i,paidAmount:i.totalAmount,dueAmount:0}:i))}
            getBackup={()=>({ medicines, customers, invoices, expenses, returnLogs, shopSettings, suppliers, exportedAt:new Date().toISOString() })}
            onRestore={(d)=>{ if(Array.isArray(d.medicines))setMedicines(d.medicines); if(Array.isArray(d.customers))setCustomers(d.customers);
              if(Array.isArray(d.invoices))setInvoices(d.invoices); if(Array.isArray(d.expenses))setExpenses(d.expenses);
              if(Array.isArray(d.returnLogs))setReturnLogs(d.returnLogs); if(Array.isArray(d.suppliers))setSuppliers(d.suppliers);
              if(d.shopSettings)setShopSettings(d.shopSettings); }} />}
          {activeTab === 'customers' && <Customers customers={customers} onAdd={(c)=>setCustomers([...customers, c])} onUpdate={(c)=>setCustomers(customers.map(x=>x.id===c.id?c:x))} onDelete={(id)=>setCustomers(customers.filter(x=>x.id!==id))} />}
        </div>
      </main>
      {showCloud && <CloudLoginModal userEmail={cloudUser?.email ?? null} syncStatus={syncStatus} onClose={()=>setShowCloud(false)} />}
      {showShopSettings && <ShopSettingsModal settings={shopSettings} onSave={setShopSettings} onClose={()=>setShowShopSettings(false)} />}
    </div>
  );
};

export default App;
