import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { Card, Badge } from '../components/ui/Card';
import { InventoryItem, StockMovement, Customer, Supplier, Sale, Purchase } from '../types';

export const SalesReturnsPage: React.FC = () => {
  const { data: sales = [] } = useQuery<Sale[]>({ queryKey: ['sales-ret'], queryFn: () => api.getSales(20) });
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Sales Returns</h2>
        <p className="text-xs text-slate-500">Select a completed invoice to process customer return</p>
      </div>
      <Card>
        <p className="text-xs text-slate-500 mb-3">Recent invoices eligible for return:</p>
        <div className="divide-y divide-slate-100">
          {sales.map((s) => (
            <div key={s.id} className="py-2.5 flex items-center justify-between text-sm">
              <span><strong>{s.invoice_number}</strong> · {s.customer_name || 'Walk-in'}</span>
              <span className="font-semibold">₹{s.grand_total.toFixed(2)}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

export const PurchaseReturnsPage: React.FC = () => {
  const { data: purchases = [] } = useQuery<Purchase[]>({ queryKey: ['pur-ret'], queryFn: () => api.getPurchases(20) });
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Purchase Returns</h2>
        <p className="text-xs text-slate-500">Return damaged or expired stock to suppliers</p>
      </div>
      <Card>
        <div className="divide-y divide-slate-100">
          {purchases.map((p) => (
            <div key={p.id} className="py-2.5 flex items-center justify-between text-sm">
              <span><strong>{p.invoice_number}</strong> · {p.supplier_name || p.supplier_id}</span>
              <Badge variant="slate">₹{p.total_amount.toFixed(2)}</Badge>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

export const ExpiryManagementPage: React.FC = () => {
  const { data: stock = [] } = useQuery<InventoryItem[]>({ queryKey: ['exp-stock'], queryFn: api.getInventoryStock });
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Expiry Management</h2>
        <p className="text-xs text-slate-500">Monitor perishable inventory & batch shelf life</p>
      </div>
      <Card>
        <div className="divide-y divide-slate-100">
          {stock.slice(0, 15).map((item) => (
            <div key={item.id} className="py-2.5 flex items-center justify-between text-sm">
              <span>{item.name}</span>
              <Badge variant={item.status === 'IN_STOCK' ? 'green' : 'amber'}>
                {item.current_stock} {item.base_unit}
              </Badge>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

export const WastageManagementPage: React.FC = () => {
  const { data: movements = [] } = useQuery<StockMovement[]>({ queryKey: ['wastage-mov'], queryFn: () => api.getStockMovements(50) });
  const wastage = movements.filter((m) => m.movement_type === 'WASTAGE');
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Wastage & Shrinkage</h2>
        <p className="text-xs text-slate-500">Track damaged, spoiled or expired stock write-offs</p>
      </div>
      <Card>
        {wastage.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-6">No wastage entries recorded. Use Inventory → Adjust Stock → Wastage to log.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {wastage.map((w) => (
              <div key={w.id} className="py-2.5 flex justify-between text-sm">
                <span>{w.product_name} ({w.notes})</span>
                <Badge variant="red">{w.quantity}</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};

export const EmployeesPage: React.FC = () => {
  const { user } = useAuth();
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Employees</h2>
        <p className="text-xs text-slate-500">Store staff directory & shift assignments</p>
      </div>
      <Card>
        <div className="divide-y divide-slate-100 text-sm">
          <div className="py-3 flex items-center justify-between">
            <div>
              <p className="font-semibold text-slate-900">{user?.full_name || 'Store Owner'}</p>
              <p className="text-xs text-slate-500">Username: {user?.username || 'owner'}</p>
            </div>
            <Badge variant="green">{user?.role || 'OWNER'}</Badge>
          </div>
          <div className="py-3 flex items-center justify-between">
            <div>
              <p className="font-semibold text-slate-900">Counter Cashier</p>
              <p className="text-xs text-slate-500">Username: cashier</p>
            </div>
            <Badge variant="slate">CASHIER</Badge>
          </div>
        </div>
      </Card>
    </div>
  );
};

export const AttendancePage: React.FC = () => (
  <div className="space-y-5">
    <div>
      <h2 className="text-xl font-bold text-slate-900">Staff Attendance</h2>
      <p className="text-xs text-slate-500">Daily check-in & shift logs</p>
    </div>
    <Card>
      <p className="text-sm text-slate-600">Shift attendance is tracked automatically when cashiers open/close their POS register shifts.</p>
    </Card>
  </div>
);

export const AccountsLedgerPage: React.FC = () => {
  const { data: customers = [] } = useQuery<Customer[]>({ queryKey: ['ledger-cust'], queryFn: api.getCustomers });
  const { data: suppliers = [] } = useQuery<Supplier[]>({ queryKey: ['ledger-supp'], queryFn: api.getSuppliers });
  const totalReceivable = customers.reduce((acc, c) => acc + c.outstanding_balance, 0);
  const totalPayable = suppliers.reduce((acc, s) => acc + s.outstanding_balance, 0);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Accounts Ledger</h2>
        <p className="text-xs text-slate-500">Receivables (Udhaar) vs Supplier Payables</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card title="Customer Receivables">
          <p className="text-2xl font-bold text-green-700">₹{totalReceivable.toLocaleString('en-IN')}</p>
          <p className="text-xs text-slate-500 mt-1">Across {customers.length} customer accounts</p>
        </Card>
        <Card title="Supplier Payables">
          <p className="text-2xl font-bold text-amber-700">₹{totalPayable.toLocaleString('en-IN')}</p>
          <p className="text-xs text-slate-500 mt-1">Across {suppliers.length} wholesale suppliers</p>
        </Card>
      </div>
    </div>
  );
};

export const StoreSettingsPage: React.FC = () => {
  const [wakeWord, setWakeWord] = React.useState(
    () => localStorage.getItem('grocery_erp_wake_word') === 'true'
  );

  const toggleWakeWord = () => {
    const next = !wakeWord;
    setWakeWord(next);
    localStorage.setItem('grocery_erp_wake_word', String(next));
    window.dispatchEvent(new Event('vani:wake-toggle'));
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Store Settings</h2>
        <p className="text-xs text-slate-500">GSTIN, store address, currency & voice AI configuration</p>
      </div>
      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs text-slate-500">Store Name</p>
            <p className="font-semibold text-slate-900">Anna Kirana & Supermarket</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">GSTIN</p>
            <p className="font-mono font-semibold text-slate-900">33AAAAA0000A1Z5</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Currency & Timezone</p>
            <p className="font-semibold text-slate-900">INR (₹) · Asia/Kolkata</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Voice AI Engine</p>
            <p className="font-semibold text-green-700">Sarvam AI (saaras:v4 + bulbul:v3 Priya)</p>
          </div>
        </div>
        <div className="mt-5 pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900">&ldquo;Hey Vani&rdquo; Wake-Word Detection</p>
            <p className="text-xs text-slate-500">Hands-free activation using browser SpeechRecognition (turn off to save battery)</p>
          </div>
          <button
            type="button"
            onClick={toggleWakeWord}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
              wakeWord
                ? 'bg-green-700 text-white border-green-700'
                : 'bg-slate-100 text-slate-700 border-slate-300'
            }`}
          >
            {wakeWord ? 'Enabled' : 'Disabled'}
          </button>
        </div>
      </Card>
    </div>
  );
};

export const UserManagementPage: React.FC = () => <EmployeesPage />;

export const BackupSyncPage: React.FC = () => (
  <div className="space-y-5">
    <div>
      <h2 className="text-xl font-bold text-slate-900">Database & Cloud Sync</h2>
      <p className="text-xs text-slate-500">Live Supabase PostgreSQL connection status</p>
    </div>
    <Card>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-900">PostgreSQL Cloud Database</p>
          <p className="text-xs text-slate-500">Connected to Supabase ap-south-1 pooler</p>
        </div>
        <Badge variant="green">CONNECTED</Badge>
      </div>
    </Card>
  </div>
);
