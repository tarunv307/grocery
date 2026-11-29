import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, Upload, FileText } from 'lucide-react';
import { api } from '../services/api';
import { Purchase, Supplier, Product } from '../types';
import { Card, Badge } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal, Input } from '../components/ui/Modal';

export const PurchasesPage: React.FC = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.modal === 'new_purchase') setModalOpen(true);
    };
    window.addEventListener('vani:open-modal', handler);
    return () => window.removeEventListener('vani:open-modal', handler);
  }, []);
  const [supplierId, setSupplierId] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState(`PUR-${Date.now().toString().slice(-6)}`);
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState(10);
  const [unitCost, setUnitCost] = useState(50);
  const [paidAmount, setPaidAmount] = useState(0);
  const [ocrStatus, setOcrStatus] = useState('');

  const { data: purchases = [] } = useQuery<Purchase[]>({
    queryKey: ['purchases'],
    queryFn: () => api.getPurchases(50),
  });

  const { data: suppliers = [] } = useQuery<Supplier[]>({
    queryKey: ['suppliers'],
    queryFn: api.getSuppliers,
  });

  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ['products'],
    queryFn: () => api.getProducts(),
  });

  const createMut = useMutation({
    mutationFn: () => {
      const prod = products.find((p) => p.id === productId);
      return api.createPurchase({
        supplier_id: supplierId,
        invoice_number: invoiceNumber,
        paid_amount: paidAmount,
        items: [
          {
            product_id: productId,
            product_name: prod?.name || 'Item',
            quantity,
            unit_cost: unitCost,
            gst_rate: prod?.gst_rate || 5,
          },
        ],
      });
    },
    onSuccess: () => {
      setModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
    },
  });

  const handleOcrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrStatus('Scanning bill with OCR...');
    try {
      const res = await api.ocrImport(file);
      if (res.invoice_number) setInvoiceNumber(res.invoice_number);
      if (res.total_amount) setPaidAmount(Number(res.total_amount));
      setOcrStatus(`OCR extracted (${res.items?.length || 0} line items detected)`);
      setModalOpen(true);
    } catch (err: any) {
      setOcrStatus(`OCR failed: ${err?.message}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t('pages.purchases_title')}</h2>
          <p className="text-xs text-slate-500">{t('pages.purchases_sub')}</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer min-h-[42px]">
            <Upload className="w-4 h-4 text-green-700" />
            <span>{t('pages.ocr_scan')}</span>
            <input type="file" accept="image/*,.pdf" onChange={handleOcrUpload} className="hidden" />
          </label>
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" /> {t('pages.new_purchase')}
          </Button>
        </div>
      </div>

      {ocrStatus && (
        <div className="p-3 rounded-lg bg-green-50 border border-green-200 text-xs text-green-900 flex items-center gap-2">
          <FileText className="w-4 h-4" />
          <span>{ocrStatus}</span>
        </div>
      )}

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Invoice #</th>
                <th className="px-4 py-2.5">Supplier</th>
                <th className="px-4 py-2.5 text-right">Total</th>
                <th className="px-4 py-2.5 text-right">Paid</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {purchases.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{p.invoice_number}</td>
                  <td className="px-4 py-3 text-slate-700">{p.supplier_name || p.supplier_id}</td>
                  <td className="px-4 py-3 text-right font-semibold">₹{p.total_amount.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 text-right">₹{p.paid_amount.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3">
                    <Badge variant={p.payment_status === 'PAID' ? 'green' : p.payment_status === 'PARTIAL' ? 'amber' : 'red'}>
                      {p.payment_status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {new Date(p.created_at).toLocaleDateString('en-IN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Purchase Entry">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Supplier</label>
            <select
              required
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg min-h-[42px]"
            >
              <option value="">Select Supplier</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <Input label="Supplier Invoice #" required value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} />
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Product</label>
            <select
              required
              value={productId}
              onChange={(e) => {
                setProductId(e.target.value);
                const pr = products.find((x) => x.id === e.target.value);
                if (pr) setUnitCost(pr.purchase_price);
              }}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg min-h-[42px]"
            >
              <option value="">Select Product</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input label="Qty" type="number" min={1} required value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} />
            <Input label="Unit Cost (₹)" type="number" step="0.01" required value={unitCost} onChange={(e) => setUnitCost(Number(e.target.value))} />
            <Input label="Paid Now (₹)" type="number" step="0.01" value={paidAmount} onChange={(e) => setPaidAmount(Number(e.target.value))} />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={createMut.isPending}>Save Purchase</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
