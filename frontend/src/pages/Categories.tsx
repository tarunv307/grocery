import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { api } from '../services/api';
import { Category } from '../types';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal, Input } from '../components/ui/Modal';

export const CategoriesPage: React.FC = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [tamilName, setTamilName] = useState('');
  const [description, setDescription] = useState('');

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: api.getCategories,
  });

  const createMut = useMutation({
    mutationFn: () => api.createCategory({ name, tamil_name: tamilName, description }),
    onSuccess: () => {
      setOpen(false);
      setName('');
      setTamilName('');
      setDescription('');
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t('pages.categories_title')}</h2>
          <p className="text-xs text-slate-500">{t('pages.categories_sub')}</p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="w-4 h-4" /> {t('pages.add_category')}
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map((c) => (
          <Card key={c.id}>
            <p className="text-base font-semibold text-slate-900">{c.name}</p>
            {c.tamil_name && <p className="text-xs text-green-700 mt-0.5">{c.tamil_name}</p>}
            <p className="text-xs text-slate-500 mt-2">{c.description || 'Grocery department'}</p>
          </Card>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="New Category">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="space-y-3"
        >
          <Input label="Category Name" required value={name} onChange={(e) => setName(e.target.value)} />
          <Input label="Tamil Name" value={tamilName} onChange={(e) => setTamilName(e.target.value)} />
          <Input label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={createMut.isPending}>Save</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
