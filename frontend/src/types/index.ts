export interface User {
  id: string;
  username: string;
  full_name: string;
  role: 'OWNER' | 'MANAGER' | 'CASHIER';
  store_id?: string;
  language?: string;
}

export interface DashboardSummary {
  today_sales: number;
  yesterday_sales: number;
  monthly_sales: number;
  gross_profit: number;
  net_profit: number;
  total_expenses: number;
  total_purchases: number;
  cash_collections: number;
  upi_collections: number;
  card_collections: number;
  customer_outstanding: number;
  supplier_payable: number;
  total_products: number;
  low_stock_products: number;
  out_of_stock_products: number;
  near_expiry_products: number;
  total_stock_valuation: number;
}

export interface SalesChartPoint {
  date: string;
  sales: number;
  orders: number;
}

export interface Category {
  id: string;
  name: string;
  tamil_name?: string;
  description?: string;
}

export interface Product {
  id: string;
  name: string;
  tamil_name?: string;
  sku?: string;
  barcode?: string;
  category_id?: string;
  category_name?: string;
  base_unit: string;
  purchase_price: number;
  mrp: number;
  selling_price: number;
  wholesale_price?: number;
  gst_rate: number;
  hsn_code?: string;
  current_stock: number;
  min_stock_alert: number;
  is_active: boolean;
}

export interface InventoryItem {
  id: string;
  name: string;
  tamil_name?: string;
  barcode?: string;
  current_stock: number;
  base_unit: string;
  min_stock_alert: number;
  purchase_price: number;
  valuation: number;
  status: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
}

export interface StockMovement {
  id: string;
  product_id: string;
  product_name: string;
  movement_type: string;
  quantity: number;
  reference_id?: string;
  notes?: string;
  created_at: string;
}

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  credit_limit: number;
  outstanding_balance: number;
  loyalty_points: number;
}

export interface Supplier {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  gstin?: string;
  outstanding_balance: number;
}

export interface SaleItemOut {
  id: string;
  product_id: string;
  product_name: string;
  quantity: number;
  unit: string;
  unit_price: number;
  gst_rate: number;
  tax_amount: number;
  line_total: number;
}

export interface Sale {
  id: string;
  invoice_number: string;
  customer_id?: string;
  customer_name?: string;
  subtotal: number;
  tax_amount: number;
  discount_amount: number;
  grand_total: number;
  paid_amount: number;
  payment_method: 'CASH' | 'UPI' | 'CARD' | 'CREDIT';
  payment_status: string;
  created_at: string;
  items: SaleItemOut[];
}

export interface Purchase {
  id: string;
  supplier_id: string;
  supplier_name?: string;
  invoice_number: string;
  total_amount: number;
  paid_amount: number;
  payment_status: string;
  created_at: string;
}

export interface Expense {
  id: string;
  title: string;
  amount: number;
  payment_method: string;
  notes?: string;
  created_at: string;
}

export interface CashierShift {
  id?: string;
  cashier_name?: string;
  opening_cash?: number;
  cash_sales?: number;
  cash_expenses?: number;
  expected_closing_cash?: number;
  actual_closing_cash?: number;
  variance?: number;
  status: 'OPEN' | 'CLOSED';
  opened_at?: string;
  closed_at?: string;
}

export interface AuditLog {
  id: string;
  username?: string;
  action: string;
  entity?: string;
  entity_id?: string;
  details?: string;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  is_read?: boolean;
  created_at: string;
}

export interface VoiceUIAction {
  type: 'NAVIGATE' | 'OPEN_MODAL' | 'CHANGE_LANGUAGE';
  route?: string;
  modal?: string;
  lang?: string;
}

export interface VoiceTurnResponse {
  transcript: string;
  intent: string;
  confidence: number;
  requires_confirmation: boolean;
  staged_action?: Record<string, any>;
  ui_actions?: VoiceUIAction[];
  detected_language?: string;
  reply_text: string;
  reply_audio_b64: string;
  metrics: {
    asr_ms: number;
    tts_ms: number;
    total_ms: number;
  };
}
