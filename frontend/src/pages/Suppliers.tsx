import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { api } from '../services/api';
import { Supplier } from '../types';
import { Card, Badge } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal, Input } from '../components/ui/Modal';

export const SuppliersPage: React.FC = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.modal === 'add_supplier') setOpen(true);
    };
    window.addEventListener('vani:open-modal', handler);
    return () => window.removeEventListener('vani:open-modal', handler);
  }, []);
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', gstin: '' });

  const { data: suppliers = [] } = useQuery<Supplier[]>({
    queryKey: ['suppliers'],
    queryFn: api.getSuppliers,
  });

  const createMut = useMutation({
    mutationFn: () => api.createSupplier(form),
    onSuccess: () => {
      setOpen(false);
      setForm({ name: '', phone: '', email: '', address: '', gstin: '' });
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t('pages.suppliers_title')}</h2>
          <p className="text-xs text-slate-500">{t('pages.suppliers_sub')}</p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="w-4 h-4" /> {t('pages.add_supplier')}
        </Button>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Supplier Name</th>
                <th className="px-4 py-2.5">Phone</th>
                <th className="px-4 py-2.5">GSTIN</th>
                <th className="px-4 py-2.5 text-right">Payable Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {suppliers.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{s.name}</td>
                  <td className="px-4 py-3 text-slate-600">{s.phone || '—'}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{s.gstin || '—'}</td>
                  <td className="px-4 py-3 text-right">
                    <Badge variant={s.outstanding_balance > 0 ? 'amber' : 'green'}>
                      ₹{s.outstanding_balance.toLocaleString('en-IN')}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="New Supplier">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="space-y-3"
        >
          <Input label="Supplier Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <Input label="GSTIN" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} />
          <Input label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={createMut.isPending}>Save Supplier</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
