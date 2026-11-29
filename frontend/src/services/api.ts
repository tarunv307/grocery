const API_ORIGIN = (import.meta as any).env?.VITE_API_URL || '';
const API_BASE = `${API_ORIGIN}/api/v1`;

export function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem('grocery_erp_token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('grocery_erp_token');
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> || {}),
  };
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `API error ${res.status}`;
    try {
      const err = await res.json();
      message = err.detail || err.message || message;
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }

  return res.json();
}

export const api = {
  // Auth
  login: (username: string, password: string) =>
    request<{ access_token: string; refresh_token: string; user: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  updateUserLanguage: (language: string) =>
    request<{ status: string; language: string }>('/auth/language', {
      method: 'PUT',
      body: JSON.stringify({ language }),
    }),

  // Dashboard
  getDashboardSummary: () => request<any>('/dashboard/summary'),
  getSalesChart: (days = 7) => request<any[]>(`/dashboard/sales-chart?days=${days}`),

  // Categories & Products
  getCategories: () => request<any[]>('/categories'),
  createCategory: (data: any) =>
    request<any>('/categories', { method: 'POST', body: JSON.stringify(data) }),

  getProducts: (params?: { search?: string; category_id?: string; low_stock_only?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.category_id) qs.set('category_id', params.category_id);
    if (params?.low_stock_only) qs.set('low_stock_only', 'true');
    const q = qs.toString() ? `?${qs.toString()}` : '';
    return request<any[]>(`/products${q}`);
  },
  createProduct: (data: any) =>
    request<any>('/products', { method: 'POST', body: JSON.stringify(data) }),
  updateProduct: (id: string, data: any) =>
    request<any>(`/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  getProductByBarcode: (code: string) => request<any>(`/products/barcode/${code}`),

  // Inventory
  getInventoryStock: () => request<any[]>('/inventory/stock'),
  getStockMovements: (limit = 50) => request<any[]>(`/inventory/movements?limit=${limit}`),
  adjustStock: (data: { product_id: string; adjustment_type: 'ADD' | 'SUBTRACT' | 'WASTAGE'; quantity: number; notes?: string }) =>
    request<any>('/inventory/adjustments', { method: 'POST', body: JSON.stringify(data) }),

  // Sales / POS
  getSales: (limit = 30) => request<any[]>(`/sales?limit=${limit}`),
  createSale: (data: any) =>
    request<any>('/sales', { method: 'POST', body: JSON.stringify(data) }),
  getInvoicePdfUrl: (id: string) => `${API_BASE}/sales/${id}/invoice-pdf`,
  getReportsPdfUrl: () => `${API_BASE}/reports/pdf`,

  // Suppliers & Purchases
  getSuppliers: () => request<any[]>('/suppliers'),
  createSupplier: (data: any) =>
    request<any>('/suppliers', { method: 'POST', body: JSON.stringify(data) }),
  getPurchases: (limit = 30) => request<any[]>(`/purchases?limit=${limit}`),
  createPurchase: (data: any) =>
    request<any>('/purchases', { method: 'POST', body: JSON.stringify(data) }),

  // Customers
  getCustomers: () => request<any[]>('/customers'),
  createCustomer: (data: any) =>
    request<any>('/customers', { method: 'POST', body: JSON.stringify(data) }),
  recordCustomerPayment: (id: string, data: { amount: number; payment_method: string; notes?: string }) =>
    request<any>(`/customers/${id}/payments`, { method: 'POST', body: JSON.stringify(data) }),
  getCustomerLedger: (id: string) => request<any[]>(`/customers/${id}/ledger`),

  // Expenses & Cash
  getExpenses: (limit = 50) => request<any[]>(`/expenses?limit=${limit}`),
  createExpense: (data: any) =>
    request<any>('/expenses', { method: 'POST', body: JSON.stringify(data) }),
  getCurrentShift: () => request<any>('/cash/shift'),
  openShift: (opening_cash: number) =>
    request<any>('/cash/shift/open', { method: 'POST', body: JSON.stringify({ opening_cash }) }),
  closeShift: (actual_closing_cash: number) =>
    request<any>('/cash/shift/close', { method: 'POST', body: JSON.stringify({ actual_closing_cash }) }),

  // AI Voice & OCR
  voiceTurn: (audioBlob: Blob, sessionId = 'default', uiLang = 'en') => {
    const fd = new FormData();
    fd.append('file', audioBlob, 'voice.webm');
    fd.append('session_id', sessionId);
    fd.append('ui_lang', uiLang);
    return request<any>('/ai/voice_turn', { method: 'POST', body: fd });
  },
  aiChat: (message: string, sessionId = 'default', uiLang = 'en') =>
    request<any>('/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message, session_id: sessionId, ui_lang: uiLang }),
    }),
  voiceConfirm: (answer: string, payload: Record<string, any>) =>
    request<any>('/ai/confirm', { method: 'POST', body: JSON.stringify({ answer, payload }) }),
  ocrImport: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<any>('/ai/ocr_import', { method: 'POST', body: fd });
  },

  // System & Audit
  getAuditLogs: (limit = 50) => request<any[]>(`/audit-logs?limit=${limit}`),
  getNotifications: () => request<any[]>('/notifications'),
};
