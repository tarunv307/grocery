import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../services/api';
import { CashierShift } from '../types';
import { Card, Badge, StatCard } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Modal';

export const CashManagementPage: React.FC = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [cashAmount, setCashAmount] = useState(2000);

  const { data: shift } = useQuery<CashierShift>({
    queryKey: ['cash-shift'],
    queryFn: api.getCurrentShift,
  });

  const openMut = useMutation({
    mutationFn: () => api.openShift(cashAmount),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cash-shift'] }),
  });

  const closeMut = useMutation({
    mutationFn: () => api.closeShift(cashAmount),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cash-shift'] }),
  });

  const isOpen = shift?.status === 'OPEN';

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t('pages.cash_title')}</h2>
          <p className="text-xs text-slate-500">{t('pages.cash_sub')}</p>
        </div>
        <Badge variant={isOpen ? 'green' : 'slate'}>{isOpen ? 'SHIFT OPEN' : 'SHIFT CLOSED'}</Badge>
      </div>

      {isOpen && shift ? (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <StatCard label="Opening Cash" value={`₹${shift.opening_cash || 0}`} />
          <StatCard label="Cash Sales" value={`₹${shift.cash_sales || 0}`} />
          <StatCard label="Cash Expenses" value={`₹${shift.cash_expenses || 0}`} />
          <StatCard label="Expected Closing" value={`₹${shift.expected_closing_cash || 0}`} />
        </div>
      ) : null}

      <Card title={isOpen ? 'Close Active Shift' : 'Open New Cashier Shift'}>
        <div className="max-w-sm space-y-4">
          <Input
            label={isOpen ? 'Actual Counted Cash (₹)' : 'Opening Float Cash (₹)'}
            type="number"
            min={0}
            value={cashAmount}
            onChange={(e) => setCashAmount(Number(e.target.value))}
          />
          {isOpen ? (
            <Button variant="danger" onClick={() => closeMut.mutate()} disabled={closeMut.isPending}>
              Close Shift & Reconcile
            </Button>
          ) : (
            <Button onClick={() => openMut.mutate()} disabled={openMut.isPending}>
              Open Shift
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
};
