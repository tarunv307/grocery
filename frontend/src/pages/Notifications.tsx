import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Bell } from 'lucide-react';
import { api } from '../services/api';
import { NotificationItem } from '../types';
import { Card, Badge } from '../components/ui/Card';

export const NotificationsPage: React.FC = () => {
  const { t } = useTranslation();
  const { data: items = [] } = useQuery<NotificationItem[]>({
    queryKey: ['notifications'],
    queryFn: api.getNotifications,
  });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">{t('pages.notif_title')}</h2>
        <p className="text-xs text-slate-500">{t('pages.notif_sub')}</p>
      </div>

      <div className="space-y-3">
        {items.map((n) => (
          <Card key={n.id}>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                </div>
              </div>
              <Badge variant="amber">{n.type}</Badge>
            </div>
          </Card>
        ))}
        {items.length === 0 && (
          <Card>
            <p className="text-center text-sm text-slate-400 py-6">No active notifications.</p>
          </Card>
        )}
      </div>
    </div>
  );
};
