import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Search, Plus, Minus, Trash2, Printer, CheckCircle2, ShoppingBag } from 'lucide-react';
import { api } from '../services/api';
import { Product, Customer, Sale } from '../types';
import { Card, Badge } from '../components/ui/Card';
import { Button } from '../components/ui/Button';

interface CartItem {
  product: Product;
  quantity: number;
}

export const POSBilling: React.FC = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerId, setCustomerId] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI' | 'CARD' | 'CREDIT'>('CASH');
  const [discount, setDiscount] = useState<number>(0);
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ['products'],
    queryFn: () => api.getProducts(),
  });

  const { data: customers = [] } = useQuery<Customer[]>({
    queryKey: ['customers'],
    queryFn: api.getCustomers,
  });

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.tamil_name && p.tamil_name.toLowerCase().includes(q)) ||
        (p.barcode && p.barcode.toLowerCase().includes(q))
    );
  }, [products, search]);

  const addToCart = (product: Product) => {
    setErrorMsg('');
    if (product.current_stock <= 0) {
      setErrorMsg(`${product.name} is out of stock.`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        if (existing.quantity + 1 > product.current_stock) {
          setErrorMsg(`Only ${product.current_stock} ${product.base_unit} available for ${product.name}`);
          return prev;
        }
        return prev.map((c) =>
          c.product.id === product.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.product.id !== id) return c;
          const nextQty = c.quantity + delta;
          if (nextQty > c.product.current_stock) return c;
          return { ...c, quantity: nextQty };
        })
        .filter((c) => c.quantity > 0)
    );
  };

  const handleBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && search.trim()) {
      const exact = products.find((p) => p.barcode === search.trim());
      if (exact) {
        addToCart(exact);
        setSearch('');
      }
    }
  };

  const totals = useMemo(() => {
    let subtotal = 0;
    let tax = 0;
    for (const item of cart) {
      const lineBase = item.product.selling_price * item.quantity;
      const lineTax = lineBase * (item.product.gst_rate / 100);
      subtotal += lineBase;
      tax += lineTax;
    }
    const grandTotal = Math.max(0, subtotal + tax - discount);
    return { subtotal, tax, grandTotal };
  }, [cart, discount]);

  const checkoutMutation = useMutation({
    mutationFn: () =>
      api.createSale({
        idempotency_key: `pos_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        customer_id: customerId || null,
        payment_method: paymentMethod,
        discount_amount: discount,
        paid_amount: paymentMethod === 'CREDIT' ? 0 : Number(totals.grandTotal.toFixed(2)),
        items: cart.map((c) => ({
          product_id: c.product.id,
          quantity: c.quantity,
          unit_price: c.product.selling_price,
        })),
      }),
    onSuccess: (sale: Sale) => {
      setLastSale(sale);
      setCart([]);
      setDiscount(0);
      setErrorMsg('');
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['recent-sales'] });
      queryClient.invalidateQueries({ queryKey: ['customers'] });
    },
    onError: (err: any) => {
      setErrorMsg(err?.message || 'Checkout failed');
    },
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Product Catalog */}
      <div className="lg:col-span-7 space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleBarcodeEnter}
            placeholder="Scan barcode or search product (English / தமிழ்)..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-600 min-h-[44px]"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[68vh] overflow-y-auto pr-1">
          {filteredProducts.map((p) => (
            <button
              key={p.id}
              onClick={() => addToCart(p)}
              disabled={p.current_stock <= 0}
              className="text-left bg-white border border-slate-200 rounded-lg p-3 hover:border-green-600 hover:shadow-xs transition-all disabled:opacity-50 cursor-pointer flex flex-col justify-between gap-2"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900 line-clamp-2">{p.name}</p>
                {p.tamil_name && <p className="text-xs text-slate-500 truncate">{p.tamil_name}</p>}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-sm font-bold text-green-700">₹{p.selling_price}</span>
                <Badge variant={p.current_stock <= p.min_stock_alert ? 'amber' : 'green'}>
                  {p.current_stock} {p.base_unit}
                </Badge>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Right: Billing Cart */}
      <div className="lg:col-span-5 space-y-4">
        <Card title={t('pos.current_bill')} className="sticky top-4">
          {errorMsg && (
            <div className="mb-3 p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          {lastSale && (
            <div className="mb-4 p-3 rounded-lg bg-green-50 border border-green-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-green-900">
                <CheckCircle2 className="w-4 h-4 text-green-700 shrink-0" />
                <div>
                  <p className="font-semibold">Bill Saved: {lastSale.invoice_number}</p>
                  <p>Total: ₹{lastSale.grand_total.toFixed(2)}</p>
                </div>
              </div>
              <a
                href={api.getInvoicePdfUrl(lastSale.id)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-green-700 text-white text-xs font-medium hover:bg-green-800"
              >
                <Printer className="w-3.5 h-3.5" /> PDF
              </a>
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('pos.customer')}</label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg min-h-[40px]"
              >
                <option value="">{t('pos.walk_in')}</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.outstanding_balance > 0 ? `(Due: ₹${c.outstanding_balance})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {cart.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs flex flex-col items-center gap-2">
                  <ShoppingBag className="w-6 h-6" />
                  <span>{t('pos.empty_cart')}</span>
                </div>
              ) : (
                cart.map((item) => (
                  <div key={item.product.id} className="p-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-900 truncate">{item.product.name}</p>
                      <p className="text-[11px] text-slate-500">
                        ₹{item.product.selling_price} × {item.quantity} (GST {item.product.gst_rate}%)
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => updateQty(item.product.id, -1)}
                        className="p-1.5 rounded border border-slate-200 hover:bg-slate-100 cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-7 text-center text-xs font-semibold">{item.quantity}</span>
                      <button
                        onClick={() => updateQty(item.product.id, 1)}
                        className="p-1.5 rounded border border-slate-200 hover:bg-slate-100 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => updateQty(item.product.id, -item.quantity)}
                        className="p-1.5 rounded text-red-600 hover:bg-red-50 cursor-pointer ml-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('pos.payment_mode')}</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as any)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg min-h-[40px]"
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="CARD">Card</option>
                  <option value="CREDIT">Credit (Udhaar)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('pos.discount')}</label>
                <input
                  type="number"
                  min={0}
                  value={discount}
                  onChange={(e) => setDiscount(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg min-h-[40px]"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>{t('pos.subtotal')}</span>
                <span>₹{totals.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>{t('pos.gst_tax')}</span>
                <span>₹{totals.tax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-slate-900 pt-1.5 border-t border-slate-100">
                <span>{t('pos.grand_total')}</span>
                <span className="text-green-700">₹{totals.grandTotal.toFixed(2)}</span>
              </div>
            </div>

            <Button
              size="lg"
              className="w-full"
              disabled={cart.length === 0 || checkoutMutation.isPending}
              onClick={() => checkoutMutation.mutate()}
            >
              {checkoutMutation.isPending ? t('pos.processing') : `${t('pos.complete_sale')} · ₹${totals.grandTotal.toFixed(2)}`}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
};
