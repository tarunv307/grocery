import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../services/api';
import { StockMovement } from '../types';
import { Card, Badge } from '../components/ui/Card';

export const StockMovementsPage: React.FC = () => {
  const { t } = useTranslation();
  const { data: movements = [] } = useQuery<StockMovement[]>({
    queryKey: ['stock-movements'],
    queryFn: () => api.getStockMovements(50),
  });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">{t('pages.stock_mov_title')}</h2>
        <p className="text-xs text-slate-500">{t('pages.stock_mov_sub')}</p>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Product</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5 text-right">Quantity</th>
                <th className="px-4 py-2.5">Reference</th>
                <th className="px-4 py-2.5">Notes</th>
                <th className="px-4 py-2.5">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{m.product_name}</td>
                  <td className="px-4 py-3">
                    <Badge variant={m.quantity > 0 ? 'green' : 'amber'}>{m.movement_type}</Badge>
                  </td>
                  <td className={`px-4 py-3 text-right font-semibold ${m.quantity > 0 ? 'text-green-700' : 'text-red-700'}`}>
                    {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{m.reference_id || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{m.notes || '—'}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{new Date(m.created_at).toLocaleString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
