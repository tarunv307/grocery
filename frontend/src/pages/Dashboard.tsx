import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  IndianRupee, TrendingUp, Package, AlertTriangle, Users, Building2, ShoppingCart, ArrowUpRight
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip
} from 'recharts';
import { api } from '../services/api';
import { Card, StatCard, Skeleton, Badge } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { DashboardSummary, SalesChartPoint, Sale } from '../types';

const fmt = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const Dashboard: React.FC = () => {
  const { t } = useTranslation();
  const { data: summary, isLoading } = useQuery<DashboardSummary>({
    queryKey: ['dashboard-summary'],
    queryFn: api.getDashboardSummary,
  });

  const { data: chartData = [] } = useQuery<SalesChartPoint[]>({
    queryKey: ['sales-chart'],
    queryFn: () => api.getSalesChart(7),
  });

  const { data: recentSales = [] } = useQuery<Sale[]>({
    queryKey: ['recent-sales'],
    queryFn: () => api.getSales(5),
  });

  if (isLoading || !summary) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t('dashboard.title')}</h2>
          <p className="text-xs text-slate-500">{t('dashboard.subtitle')}</p>
        </div>
        <Link to="/pos">
          <Button size="md">
            <ShoppingCart className="w-4 h-4" />
            {t('dashboard.open_pos')}
          </Button>
        </Link>
      </div>

      {/* Primary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label={t('dashboard.today_sales')}
          value={fmt(summary.today_sales)}
          subtext={`Yesterday: ${fmt(summary.yesterday_sales)}`}
          icon={<IndianRupee className="w-5 h-5" />}
        />
        <StatCard
          label={t('dashboard.monthly_revenue')}
          value={fmt(summary.monthly_sales)}
          subtext={`Est. Net Profit: ${fmt(summary.net_profit)}`}
          icon={<TrendingUp className="w-5 h-5" />}
        />
        <StatCard
          label={t('dashboard.stock_valuation')}
          value={fmt(summary.total_stock_valuation)}
          subtext={`${summary.total_products} products · ${summary.low_stock_products} low`}
          icon={<Package className="w-5 h-5" />}
        />
        <StatCard
          label={t('dashboard.customer_udhaar')}
          value={fmt(summary.customer_outstanding)}
          subtext={`Supplier Payable: ${fmt(summary.supplier_payable)}`}
          icon={<Users className="w-5 h-5" />}
        />
      </div>

      {/* Collections & Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card title="7-Day Sales Trend" className="lg:col-span-2">
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#15803d" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#15803d" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip
                  formatter={(val: any) => [fmt(Number(val)), 'Sales']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0' }}
                />
                <Area
                  type="monotone"
                  dataKey="sales"
                  stroke="#15803d"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#salesGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Today's Collections & Alerts">
          <div className="space-y-4">
            <div className="space-y-2.5">
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Cash</span>
                <span className="font-semibold text-slate-900">{fmt(summary.cash_collections)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">UPI</span>
                <span className="font-semibold text-slate-900">{fmt(summary.upi_collections)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Card</span>
                <span className="font-semibold text-slate-900">{fmt(summary.card_collections)}</span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-amber-800 font-medium">
                  <AlertTriangle className="w-4 h-4" /> Low Stock Items
                </span>
                <Badge variant="amber">{summary.low_stock_products}</Badge>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-red-700 font-medium">
                  <Package className="w-4 h-4" /> Out of Stock
                </span>
                <Badge variant="red">{summary.out_of_stock_products}</Badge>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-slate-700 font-medium">
                  <Building2 className="w-4 h-4" /> Monthly Purchases
                </span>
                <span className="font-semibold">{fmt(summary.total_purchases)}</span>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Recent Invoices */}
      <Card
        title="Recent POS Invoices"
        action={
          <Link to="/sales" className="text-xs font-medium text-green-700 hover:underline inline-flex items-center gap-1">
            View all <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Invoice #</th>
                <th className="px-4 py-2.5">Customer</th>
                <th className="px-4 py-2.5">Method</th>
                <th className="px-4 py-2.5 text-right">Tax</th>
                <th className="px-4 py-2.5 text-right">Total</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentSales.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{s.invoice_number}</td>
                  <td className="px-4 py-3 text-slate-600">{s.customer_name || 'Walk-in Customer'}</td>
                  <td className="px-4 py-3">
                    <Badge variant="slate">{s.payment_method}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right text-slate-600">{fmt(s.tax_amount)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900">{fmt(s.grand_total)}</td>
                  <td className="px-4 py-3">
                    <Badge variant={s.payment_status === 'PAID' ? 'green' : 'amber'}>{s.payment_status}</Badge>
                  </td>
                </tr>
              ))}
              {recentSales.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                    No recent sales recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
