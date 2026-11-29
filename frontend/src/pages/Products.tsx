import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, Search } from 'lucide-react';
import { api } from '../services/api';
import { Product, Category } from '../types';
import { Card, Badge } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal, Input } from '../components/ui/Modal';

export const ProductsPage: React.FC = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.modal === 'add_product') setModalOpen(true);
    };
    window.addEventListener('vani:open-modal', handler);
    return () => window.removeEventListener('vani:open-modal', handler);
  }, []);
  const [form, setForm] = useState({
    name: '',
    tamil_name: '',
    barcode: '',
    category_id: '',
    base_unit: 'kg',
    purchase_price: 0,
    mrp: 0,
    selling_price: 0,
    gst_rate: 5,
    current_stock: 0,
    min_stock_alert: 10,
  });

  const { data: products = [], isLoading } = useQuery<Product[]>({
    queryKey: ['products', search],
    queryFn: () => api.getProducts({ search }),
  });

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: api.getCategories,
  });

  const createMutation = useMutation({
    mutationFn: () => api.createProduct(form),
    onSuccess: () => {
      setModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t('pages.products_title')}</h2>
          <p className="text-xs text-slate-500">{t('pages.products_sub')}</p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="w-4 h-4" /> {t('pages.add_product')}
        </Button>
      </div>

      <Card>
        <div className="mb-4 relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, Tamil name, or barcode..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg min-h-[40px]"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Product</th>
                <th className="px-4 py-2.5">Barcode</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5 text-right">Purchase</th>
                <th className="px-4 py-2.5 text-right">Selling</th>
                <th className="px-4 py-2.5 text-right">GST</th>
                <th className="px-4 py-2.5 text-right">Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr><td colSpan={7} className="p-6 text-center text-slate-400">Loading products...</td></tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{p.name}</p>
                      {p.tamil_name && <p className="text-xs text-slate-500">{p.tamil_name}</p>}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{p.barcode || '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{p.category_name || 'General'}</td>
                    <td className="px-4 py-3 text-right">₹{p.purchase_price}</td>
                    <td className="px-4 py-3 text-right font-semibold text-green-700">₹{p.selling_price}</td>
                    <td className="px-4 py-3 text-right">{p.gst_rate}%</td>
                    <td className="px-4 py-3 text-right">
                      <Badge variant={p.current_stock <= 0 ? 'red' : p.current_stock <= p.min_stock_alert ? 'amber' : 'green'}>
                        {p.current_stock} {p.base_unit}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add New Product">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-3"
        >
          <Input label="Product Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input label="Tamil Name" value={form.tamil_name} onChange={(e) => setForm({ ...form, tamil_name: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Barcode" value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} />
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg min-h-[42px]"
              >
                <option value="">Select Category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input label="Purchase (₹)" type="number" step="0.01" required value={form.purchase_price} onChange={(e) => setForm({ ...form, purchase_price: Number(e.target.value) })} />
            <Input label="MRP (₹)" type="number" step="0.01" required value={form.mrp} onChange={(e) => setForm({ ...form, mrp: Number(e.target.value) })} />
            <Input label="Selling (₹)" type="number" step="0.01" required value={form.selling_price} onChange={(e) => setForm({ ...form, selling_price: Number(e.target.value) })} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input label="Unit" value={form.base_unit} onChange={(e) => setForm({ ...form, base_unit: e.target.value })} />
            <Input label="GST (%)" type="number" value={form.gst_rate} onChange={(e) => setForm({ ...form, gst_rate: Number(e.target.value) })} />
            <Input label="Opening Stock" type="number" value={form.current_stock} onChange={(e) => setForm({ ...form, current_stock: Number(e.target.value) })} />
          </div>
          <div className="pt-3 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={createMutation.isPending}>Save Product</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
