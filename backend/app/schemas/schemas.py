from typing import List, Optional, Dict, Any
from datetime import datetime
from pydantic import BaseModel, Field

# -----------------------------------------------------------------------------
# AUTH
# -----------------------------------------------------------------------------
class LoginRequest(BaseModel):
    username: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: Dict[str, Any]

class UserResponse(BaseModel):
    id: str
    username: str
    full_name: str
    email: Optional[str] = None
    role: str
    is_active: bool

# -----------------------------------------------------------------------------
# PRODUCTS & CATEGORIES
# -----------------------------------------------------------------------------
class CategoryCreate(BaseModel):
    name: str
    tamil_name: Optional[str] = None
    description: Optional[str] = None

class CategoryOut(CategoryCreate):
    id: str
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class ProductCreate(BaseModel):
    name: str
    tamil_name: Optional[str] = None
    sku: Optional[str] = None
    barcode: Optional[str] = None
    category_id: Optional[str] = None
    purchase_price: float = 0.0
    selling_price: float = 0.0
    mrp: float = 0.0
    wholesale_price: Optional[float] = 0.0
    base_unit: str = "PIECE" # KG, G, L, ML, PIECE, PACKET
    hsn_code: Optional[str] = None
    gst_rate: float = 0.0
    current_stock: float = 0.0
    min_stock_alert: float = 5.0
    reorder_quantity: float = 10.0
    image_url: Optional[str] = None

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    tamil_name: Optional[str] = None
    barcode: Optional[str] = None
    category_id: Optional[str] = None
    purchase_price: Optional[float] = None
    selling_price: Optional[float] = None
    mrp: Optional[float] = None
    current_stock: Optional[float] = None
    min_stock_alert: Optional[float] = None
    gst_rate: Optional[float] = None

class ProductOut(ProductCreate):
    id: str
    category_name: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

# -----------------------------------------------------------------------------
# INVENTORY
# -----------------------------------------------------------------------------
class StockAdjustmentRequest(BaseModel):
    product_id: str
    adjustment_type: str # ADD, REDUCE, DAMAGE, EXPIRY
    quantity: float
    notes: Optional[str] = None

class StockMovementOut(BaseModel):
    id: str
    product_id: str
    product_name: str
    movement_type: str
    quantity: float
    notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

# -----------------------------------------------------------------------------
# SALES & POS
# -----------------------------------------------------------------------------
class SaleItemInput(BaseModel):
    product_id: str
    quantity: float
    unit: str = "PIECE"
    unit_price: float
    discount_amount: float = 0.0
    gst_rate: float = 0.0

class SaleCreate(BaseModel):
    customer_id: Optional[str] = None
    items: List[SaleItemInput]
    discount_amount: float = 0.0
    payment_method: str = "CASH" # CASH, UPI, CARD, CREDIT, SPLIT
    payment_reference: Optional[str] = None
    idempotency_key: Optional[str] = None

class SaleItemOut(BaseModel):
    id: str
    product_id: str
    product_name: str
    tamil_name: Optional[str] = None
    quantity: float
    unit: str
    unit_price: float
    tax_amount: float
    line_total: float

    class Config:
        from_attributes = True

class SaleOut(BaseModel):
    id: str
    invoice_number: str
    customer_id: Optional[str] = None
    customer_name: Optional[str] = None
    subtotal: float
    discount_amount: float
    tax_amount: float
    grand_total: float
    payment_method: str
    payment_status: str
    created_at: datetime
    items: List[SaleItemOut] = []

    class Config:
        from_attributes = True

# -----------------------------------------------------------------------------
# PURCHASES & SUPPLIERS
# -----------------------------------------------------------------------------
class SupplierCreate(BaseModel):
    name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    gstin: Optional[str] = None
    state: str = "Tamil Nadu"

class SupplierOut(SupplierCreate):
    id: str
    outstanding_balance: float = 0.0

    class Config:
        from_attributes = True

class PurchaseItemInput(BaseModel):
    product_id: str
    product_name: str
    batch_number: Optional[str] = None
    expiry_date: Optional[str] = None # YYYY-MM-DD
    quantity: float
    unit_cost: float
    gst_rate: float = 0.0

class PurchaseCreate(BaseModel):
    supplier_id: str
    invoice_number: str
    items: List[PurchaseItemInput]
    paid_amount: float = 0.0
    notes: Optional[str] = None

class PurchaseOut(BaseModel):
    id: str
    invoice_number: str
    supplier_id: str
    supplier_name: Optional[str] = None
    total_amount: float
    paid_amount: float
    payment_status: str
    created_at: datetime

    class Config:
        from_attributes = True

# -----------------------------------------------------------------------------
# CUSTOMERS
# -----------------------------------------------------------------------------
class CustomerCreate(BaseModel):
    name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    credit_limit: float = 5000.0

class CustomerPaymentRequest(BaseModel):
    amount: float
    payment_method: str = "CASH"
    notes: Optional[str] = None

class CustomerOut(CustomerCreate):
    id: str
    outstanding_balance: float = 0.0
    loyalty_points: int = 0
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

# -----------------------------------------------------------------------------
# EXPENSES & CASH MANAGEMENT
# -----------------------------------------------------------------------------
class ExpenseCreate(BaseModel):
    category_name: str
    amount: float
    payment_method: str = "CASH"
    recipient: Optional[str] = None
    notes: Optional[str] = None

class ExpenseOut(ExpenseCreate):
    id: str
    created_at: datetime

    class Config:
        from_attributes = True

class ShiftOpenRequest(BaseModel):
    opening_cash: float

class ShiftCloseRequest(BaseModel):
    actual_closing_cash: float

# -----------------------------------------------------------------------------
# DASHBOARD & REPORTS
# -----------------------------------------------------------------------------
class DashboardSummaryOut(BaseModel):
    today_sales: float
    yesterday_sales: float
    monthly_sales: float
    gross_profit: float
    net_profit: float
    total_expenses: float
    total_purchases: float
    cash_collections: float
    upi_collections: float
    card_collections: float
    customer_outstanding: float
    supplier_payable: float
    total_products: int
    low_stock_products: int
    out_of_stock_products: int
    near_expiry_products: int
    total_stock_valuation: float

# -----------------------------------------------------------------------------
# VOICE AI & OCR
# -----------------------------------------------------------------------------
class VoiceConfirmRequest(BaseModel):
    answer: str
    action_type: str
    payload: Dict[str, Any]

class VoiceTurnResponse(BaseModel):
    transcript: str
    intent: str
    confidence: float
    requires_confirmation: bool
    staged_action: Optional[Dict[str, Any]] = None
    reply_text: str
    reply_audio_b64: Optional[str] = None
    metrics: Dict[str, float]

class OcrExtractResponse(BaseModel):
    supplier_name: Optional[str] = None
    invoice_number: Optional[str] = None
    invoice_date: Optional[str] = None
    total_amount: Optional[float] = None
    items: List[Dict[str, Any]] = []
    raw_text: str
