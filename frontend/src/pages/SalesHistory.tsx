import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Printer } from 'lucide-react';
import { api } from '../services/api';
import { Sale } from '../types';
import { Card, Badge } from '../components/ui/Card';

export const SalesHistoryPage: React.FC = () => {
  const { t } = useTranslation();
  const { data: sales = [] } = useQuery<Sale[]>({
    queryKey: ['sales-history'],
    queryFn: () => api.getSales(50),
  });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">{t('pages.sales_title')}</h2>
        <p className="text-xs text-slate-500">{t('pages.sales_sub')}</p>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Invoice #</th>
                <th className="px-4 py-2.5">Customer</th>
                <th className="px-4 py-2.5">Payment</th>
                <th className="px-4 py-2.5 text-right">Subtotal</th>
                <th className="px-4 py-2.5 text-right">GST</th>
                <th className="px-4 py-2.5 text-right">Grand Total</th>
                <th className="px-4 py-2.5 text-right">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sales.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{s.invoice_number}</td>
                  <td className="px-4 py-3 text-slate-600">{s.customer_name || 'Walk-in Customer'}</td>
                  <td className="px-4 py-3"><Badge variant="slate">{s.payment_method}</Badge></td>
                  <td className="px-4 py-3 text-right">₹{s.subtotal.toFixed(2)}</td>
                  <td className="px-4 py-3 text-right">₹{s.tax_amount.toFixed(2)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-green-700">₹{s.grand_total.toFixed(2)}</td>
                  <td className="px-4 py-3 text-right">
                    <a
                      href={api.getInvoicePdfUrl(s.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Printer className="w-3.5 h-3.5" /> PDF
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
