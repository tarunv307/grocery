import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../services/api';
import { InventoryItem } from '../types';
import { Card, Badge } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal, Input } from '../components/ui/Modal';

export const InventoryPage: React.FC = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<InventoryItem | null>(null);
  const [adjType, setAdjType] = useState<'ADD' | 'SUBTRACT' | 'WASTAGE'>('ADD');
  const [qty, setQty] = useState(1);
  const [notes, setNotes] = useState('');

  const { data: stock = [] } = useQuery<InventoryItem[]>({
    queryKey: ['inventory-stock'],
    queryFn: api.getInventoryStock,
  });

  const adjMut = useMutation({
    mutationFn: () =>
      api.adjustStock({
        product_id: selected!.id,
        adjustment_type: adjType,
        quantity: qty,
        notes,
      }),
    onSuccess: () => {
      setSelected(null);
      setQty(1);
      setNotes('');
      queryClient.invalidateQueries({ queryKey: ['inventory-stock'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
  });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">{t('pages.inventory_title')}</h2>
        <p className="text-xs text-slate-500">{t('pages.inventory_sub')}</p>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Product</th>
                <th className="px-4 py-2.5 text-right">Stock</th>
                <th className="px-4 py-2.5 text-right">Min Alert</th>
                <th className="px-4 py-2.5 text-right">Valuation</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stock.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{item.name}</p>
                    {item.tamil_name && <p className="text-xs text-slate-500">{item.tamil_name}</p>}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold">
                    {item.current_stock} {item.base_unit}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-500">{item.min_stock_alert}</td>
                  <td className="px-4 py-3 text-right">₹{item.valuation.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        item.status === 'OUT_OF_STOCK'
                          ? 'red'
                          : item.status === 'LOW_STOCK'
                          ? 'amber'
                          : 'green'
                      }
                    >
                      {item.status.replace(/_/g, ' ')}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="outline" onClick={() => setSelected(item)}>
                      {t('pages.adjust_stock')}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={!!selected} onClose={() => setSelected(null)} title={`Adjust Stock: ${selected?.name}`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            adjMut.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Adjustment Type</label>
            <select
              value={adjType}
              onChange={(e) => setAdjType(e.target.value as any)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg min-h-[42px]"
            >
              <option value="ADD">Add Stock (+)</option>
              <option value="SUBTRACT">Remove Stock (-)</option>
              <option value="WASTAGE">Damaged / Wastage (-)</option>
            </select>
          </div>
          <Input label="Quantity" type="number" min={0.1} step="0.1" required value={qty} onChange={(e) => setQty(Number(e.target.value))} />
          <Input label="Reason / Notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Physical count correction" />
          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSelected(null)}>Cancel</Button>
            <Button type="submit" disabled={adjMut.isPending}>Apply Adjustment</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
