import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Printer } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { api } from '../services/api';
import { DashboardSummary, SalesChartPoint } from '../types';
import { Card, StatCard } from '../components/ui/Card';

const fmt = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const ReportsPage: React.FC = () => {
  const { t } = useTranslation();
  const { data: summary } = useQuery<DashboardSummary>({
    queryKey: ['dashboard-summary'],
    queryFn: api.getDashboardSummary,
  });
  const { data: chart = [] } = useQuery<SalesChartPoint[]>({
    queryKey: ['sales-chart-30'],
    queryFn: () => api.getSalesChart(14),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t('pages.reports_title')}</h2>
          <p className="text-xs text-slate-500">{t('pages.reports_sub')}</p>
        </div>
        <a
          href={api.getReportsPdfUrl()}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-green-700 text-white text-sm font-medium hover:bg-green-800 border border-green-700 min-h-[42px]"
        >
          <Printer className="w-4 h-4" />
          <span>{t('pages.download_pdf')}</span>
        </a>
      </div>

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label={t('dashboard.monthly_revenue')} value={fmt(summary.monthly_sales)} />
          <StatCard label="Est. Gross Profit" value={fmt(summary.gross_profit)} />
          <StatCard label={t('nav.expenses')} value={fmt(summary.total_expenses)} />
          <StatCard label="Est. Net Profit" value={fmt(summary.net_profit)} />
        </div>
      )}

      <Card title={t('dashboard.sales_trend')}>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748b' }} />
              <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
              <Tooltip formatter={(v: any) => [fmt(Number(v)), 'Revenue']} />
              <Bar dataKey="sales" fill="#15803d" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
};
