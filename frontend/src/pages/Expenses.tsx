import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { api } from '../services/api';
import { Expense } from '../types';
import { Card, Badge } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal, Input } from '../components/ui/Modal';

export const ExpensesPage: React.FC = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.modal === 'add_expense') setOpen(true);
    };
    window.addEventListener('vani:open-modal', handler);
    return () => window.removeEventListener('vani:open-modal', handler);
  }, []);
  const [form, setForm] = useState({ title: '', amount: 0, payment_method: 'CASH', notes: '' });

  const { data: expenses = [] } = useQuery<Expense[]>({
    queryKey: ['expenses'],
    queryFn: () => api.getExpenses(50),
  });

  const createMut = useMutation({
    mutationFn: () => api.createExpense(form),
    onSuccess: () => {
      setOpen(false);
      setForm({ title: '', amount: 0, payment_method: 'CASH', notes: '' });
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t('pages.expenses_title')}</h2>
          <p className="text-xs text-slate-500">{t('pages.expenses_sub')}</p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="w-4 h-4" /> {t('pages.add_expense')}
        </Button>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Title</th>
                <th className="px-4 py-2.5">Method</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
                <th className="px-4 py-2.5">Notes</th>
                <th className="px-4 py-2.5">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {expenses.map((ex) => (
                <tr key={ex.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{ex.title}</td>
                  <td className="px-4 py-3"><Badge variant="slate">{ex.payment_method}</Badge></td>
                  <td className="px-4 py-3 text-right font-semibold text-red-700">₹{ex.amount.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 text-slate-600">{ex.notes || '—'}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{new Date(ex.created_at).toLocaleDateString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Record Expense">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="space-y-3"
        >
          <Input label="Expense Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Input label="Amount (₹)" type="number" min={1} required value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Payment Mode</label>
            <select value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg min-h-[42px]">
              <option value="CASH">Cash Drawer</option>
              <option value="UPI">UPI</option>
              <option value="BANK">Bank Transfer</option>
            </select>
          </div>
          <Input label="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={createMut.isPending}>Save Expense</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
