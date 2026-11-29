import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../services/api';
import { AuditLog } from '../types';
import { Card, Badge } from '../components/ui/Card';

export const AuditLogsPage: React.FC = () => {
  const { t } = useTranslation();
  const { data: logs = [] } = useQuery<AuditLog[]>({
    queryKey: ['audit-logs'],
    queryFn: () => api.getAuditLogs(50),
  });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">{t('pages.audit_title')}</h2>
        <p className="text-xs text-slate-500">{t('pages.audit_sub')}</p>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">User</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Entity</th>
                <th className="px-4 py-2.5">Details</th>
                <th className="px-4 py-2.5">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{l.username || 'system'}</td>
                  <td className="px-4 py-3"><Badge variant="slate">{l.action}</Badge></td>
                  <td className="px-4 py-3 text-slate-600">{l.entity || '—'}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{l.details || '—'}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{new Date(l.created_at).toLocaleString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
