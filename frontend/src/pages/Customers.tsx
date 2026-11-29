import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, IndianRupee } from 'lucide-react';
import { api } from '../services/api';
import { Customer } from '../types';
import { Card, Badge } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal, Input } from '../components/ui/Modal';

export const CustomersPage: React.FC = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.modal === 'add_customer') setAddOpen(true);
    };
    window.addEventListener('vani:open-modal', handler);
    return () => window.removeEventListener('vani:open-modal', handler);
  }, []);
  const [payTarget, setPayTarget] = useState<Customer | null>(null);
  const [ledgerTarget, setLedgerTarget] = useState<Customer | null>(null);
  const [form, setForm] = useState({ name: '', phone: '', address: '', credit_limit: 5000 });
  const [payAmt, setPayAmt] = useState(0);
  const [payMethod, setPayMethod] = useState('CASH');

  const { data: customers = [] } = useQuery<Customer[]>({
    queryKey: ['customers'],
    queryFn: api.getCustomers,
  });

  const { data: ledgerEntries = [] } = useQuery<any[]>({
    queryKey: ['customer-ledger', ledgerTarget?.id],
    queryFn: () => api.getCustomerLedger(ledgerTarget!.id),
    enabled: !!ledgerTarget,
  });

  const createMut = useMutation({
    mutationFn: () => api.createCustomer(form),
    onSuccess: () => {
      setAddOpen(false);
      setForm({ name: '', phone: '', address: '', credit_limit: 5000 });
      queryClient.invalidateQueries({ queryKey: ['customers'] });
    },
  });

  const payMut = useMutation({
    mutationFn: () =>
      api.recordCustomerPayment(payTarget!.id, {
        amount: payAmt,
        payment_method: payMethod,
      }),
    onSuccess: () => {
      setPayTarget(null);
      setPayAmt(0);
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t('pages.customers_title')}</h2>
          <p className="text-xs text-slate-500">{t('pages.customers_sub')}</p>
        </div>
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="w-4 h-4" /> {t('pages.add_customer')}
        </Button>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Customer</th>
                <th className="px-4 py-2.5">Phone</th>
                <th className="px-4 py-2.5 text-right">Credit Limit</th>
                <th className="px-4 py-2.5 text-right">Outstanding</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {customers.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{c.name}</td>
                  <td className="px-4 py-3 text-slate-600">{c.phone || '—'}</td>
                  <td className="px-4 py-3 text-right">₹{c.credit_limit.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 text-right">
                    <Badge variant={c.outstanding_balance > 0 ? 'red' : 'green'}>
                      ₹{c.outstanding_balance.toLocaleString('en-IN')}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <Button size="sm" variant="outline" onClick={() => setLedgerTarget(c)}>
                      Ledger
                    </Button>
                    {c.outstanding_balance > 0 && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setPayTarget(c);
                          setPayAmt(c.outstanding_balance);
                        }}
                      >
                        <IndianRupee className="w-3.5 h-3.5" /> Collect
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Customer">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="space-y-3"
        >
          <Input label="Customer Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <Input label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          <Input label="Credit Limit (₹)" type="number" value={form.credit_limit} onChange={(e) => setForm({ ...form, credit_limit: Number(e.target.value) })} />
          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={createMut.isPending}>Save</Button>
          </div>
        </form>
      </Modal>

      <Modal open={!!payTarget} onClose={() => setPayTarget(null)} title={`Collect Payment: ${payTarget?.name}`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            payMut.mutate();
          }}
          className="space-y-3"
        >
          <Input label="Amount (₹)" type="number" min={1} step="0.01" required value={payAmt} onChange={(e) => setPayAmt(Number(e.target.value))} />
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Method</label>
            <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg min-h-[42px]">
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
            </select>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPayTarget(null)}>Cancel</Button>
            <Button type="submit" disabled={payMut.isPending}>Record Payment</Button>
          </div>
        </form>
      </Modal>

      <Modal open={!!ledgerTarget} onClose={() => setLedgerTarget(null)} title={`Ledger: ${ledgerTarget?.name}`}>
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {ledgerEntries.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">No ledger entries yet.</p>
          ) : (
            ledgerEntries.map((entry: any) => (
              <div key={entry.id} className="p-2.5 border border-slate-200 rounded-lg flex justify-between text-xs">
                <div>
                  <span className="font-semibold">{entry.entry_type}</span>
                  <p className="text-slate-500">{entry.notes}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">₹{entry.amount}</p>
                  <p className="text-slate-400">Bal: ₹{entry.balance_after}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
};
