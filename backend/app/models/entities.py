import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Integer, Float, Boolean, DateTime, ForeignKey, Text, Enum as SQLEnum, Index
)
from sqlalchemy.orm import relationship
from app.core.database import Base

def generate_uuid() -> str:
    return str(uuid.uuid4())

# -----------------------------------------------------------------------------
# 1. CORE / STORES & AUTH
# -----------------------------------------------------------------------------
class Store(Base):
    __tablename__ = "stores"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(100), nullable=False)
    address = Column(String(255), nullable=True)
    phone = Column(String(20), nullable=True)
    email = Column(String(100), nullable=True)
    gstin = Column(String(20), nullable=True)
    currency = Column(String(10), default="INR")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    store_id = Column(String(36), ForeignKey("stores.id"), nullable=True)
    username = Column(String(50), unique=True, nullable=False, index=True)
    full_name = Column(String(100), nullable=False)
    email = Column(String(100), unique=True, nullable=True)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(20), default="CASHIER", index=True) # OWNER, ADMIN, MANAGER, CASHIER, INVENTORY_STAFF, ACCOUNTANT
    language = Column(String(10), default="en", nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

# -----------------------------------------------------------------------------
# 2. PRODUCTS & UNITS
# -----------------------------------------------------------------------------
class Category(Base):
    __tablename__ = "categories"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    store_id = Column(String(36), nullable=True)
    name = Column(String(100), nullable=False, index=True)
    tamil_name = Column(String(100), nullable=True)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    products = relationship("Product", back_populates="category")

class Brand(Base):
    __tablename__ = "brands"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(100), nullable=False, index=True)
    description = Column(Text, nullable=True)

class Product(Base):
    __tablename__ = "products"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    store_id = Column(String(36), nullable=True)
    category_id = Column(String(36), ForeignKey("categories.id"), nullable=True)
    brand_id = Column(String(36), ForeignKey("brands.id"), nullable=True)
    
    sku = Column(String(50), unique=True, nullable=True, index=True)
    barcode = Column(String(50), unique=True, nullable=True, index=True)
    name = Column(String(150), nullable=False, index=True)
    tamil_name = Column(String(150), nullable=True)
    description = Column(Text, nullable=True)
    
    purchase_price = Column(Float, default=0.0)
    selling_price = Column(Float, default=0.0)
    mrp = Column(Float, default=0.0)
    wholesale_price = Column(Float, default=0.0)
    
    base_unit = Column(String(20), default="PIECE") # KG, G, L, ML, PIECE, PACKET, BOX
    hsn_code = Column(String(20), nullable=True)
    gst_rate = Column(Float, default=0.0) # 0, 5, 12, 18, 28
    
    current_stock = Column(Float, default=0.0, index=True)
    min_stock_alert = Column(Float, default=5.0)
    reorder_quantity = Column(Float, default=10.0)
    is_active = Column(Boolean, default=True)
    image_url = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    category = relationship("Category", back_populates="products")
    batches = relationship("InventoryBatch", back_populates="product", cascade="all, delete-orphan")
    movements = relationship("StockMovement", back_populates="product")

class ProductUnit(Base):
    __tablename__ = "product_units"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    product_id = Column(String(36), ForeignKey("products.id"), nullable=False)
    unit_name = Column(String(20), nullable=False) # e.g. "500g", "5kg", "Carton"
    multiplier = Column(Float, nullable=False) # multiplier against base_unit (e.g. 500g -> 0.5, 5kg -> 5.0)
    price = Column(Float, nullable=False)
    barcode = Column(String(50), nullable=True, index=True)

# -----------------------------------------------------------------------------
# 3. INVENTORY & BATCHES (FEFO)
# -----------------------------------------------------------------------------
class InventoryBatch(Base):
    __tablename__ = "inventory_batches"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    product_id = Column(String(36), ForeignKey("products.id"), nullable=False, index=True)
    batch_number = Column(String(50), nullable=False)
    supplier_id = Column(String(36), ForeignKey("suppliers.id"), nullable=True)
    
    mfg_date = Column(DateTime, nullable=True)
    expiry_date = Column(DateTime, nullable=True, index=True)
    purchase_cost = Column(Float, default=0.0)
    quantity_received = Column(Float, default=0.0)
    quantity_available = Column(Float, default=0.0)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    product = relationship("Product", back_populates="batches")

class StockMovement(Base):
    __tablename__ = "stock_movements"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    product_id = Column(String(36), ForeignKey("products.id"), nullable=False, index=True)
    batch_id = Column(String(36), ForeignKey("inventory_batches.id"), nullable=True)
    movement_type = Column(String(20), nullable=False) # PURCHASE, SALE, RETURN, DAMAGE, ADJUSTMENT
    quantity = Column(Float, nullable=False) # Positive or negative
    unit_cost = Column(Float, default=0.0)
    reference_id = Column(String(50), nullable=True)
    notes = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    product = relationship("Product", back_populates="movements")

# -----------------------------------------------------------------------------
# 4. SUPPLIERS & PURCHASES
# -----------------------------------------------------------------------------
class Supplier(Base):
    __tablename__ = "suppliers"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    store_id = Column(String(36), nullable=True)
    name = Column(String(120), nullable=False, index=True)
    phone = Column(String(20), nullable=True)
    email = Column(String(100), nullable=True)
    address = Column(String(255), nullable=True)
    gstin = Column(String(20), nullable=True)
    state = Column(String(50), default="Tamil Nadu")
    outstanding_balance = Column(Float, default=0.0)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    purchases = relationship("Purchase", back_populates="supplier")

class Purchase(Base):
    __tablename__ = "purchases"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    store_id = Column(String(36), nullable=True)
    supplier_id = Column(String(36), ForeignKey("suppliers.id"), nullable=False, index=True)
    invoice_number = Column(String(50), nullable=False, index=True)
    invoice_date = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    
    subtotal = Column(Float, default=0.0)
    tax_amount = Column(Float, default=0.0)
    total_amount = Column(Float, default=0.0)
    paid_amount = Column(Float, default=0.0)
    payment_status = Column(String(20), default="UNPAID") # UNPAID, PARTIAL, PAID
    status = Column(String(20), default="RECEIVED") # ORDERED, RECEIVED, CANCELLED
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    supplier = relationship("Supplier", back_populates="purchases")
    items = relationship("PurchaseItem", back_populates="purchase", cascade="all, delete-orphan")

class PurchaseItem(Base):
    __tablename__ = "purchase_items"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    purchase_id = Column(String(36), ForeignKey("purchases.id"), nullable=False)
    product_id = Column(String(36), ForeignKey("products.id"), nullable=False)
    product_name = Column(String(150), nullable=False)
    batch_number = Column(String(50), nullable=True)
    expiry_date = Column(DateTime, nullable=True)
    
    quantity = Column(Float, nullable=False)
    unit_cost = Column(Float, nullable=False)
    gst_rate = Column(Float, default=0.0)
    tax_amount = Column(Float, default=0.0)
    line_total = Column(Float, nullable=False)

    purchase = relationship("Purchase", back_populates="items")

# -----------------------------------------------------------------------------
# 5. CUSTOMERS & CUSTOMER LEDGER
# -----------------------------------------------------------------------------
class Customer(Base):
    __tablename__ = "customers"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    store_id = Column(String(36), nullable=True)
    name = Column(String(120), nullable=False, index=True)
    phone = Column(String(20), nullable=True, index=True)
    email = Column(String(100), nullable=True)
    address = Column(String(255), nullable=True)
    credit_limit = Column(Float, default=5000.0)
    outstanding_balance = Column(Float, default=0.0) # Positive = customer owes money (Credit/Udhar)
    loyalty_points = Column(Integer, default=0)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    sales = relationship("Sale", back_populates="customer")
    ledger_entries = relationship("CustomerLedger", back_populates="customer")

class CustomerLedger(Base):
    __tablename__ = "customer_ledger"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    customer_id = Column(String(36), ForeignKey("customers.id"), nullable=False, index=True)
    entry_type = Column(String(20), nullable=False) # DEBIT (Credit Sale / Udhar), CREDIT (Payment received)
    amount = Column(Float, nullable=False)
    balance_after = Column(Float, nullable=False)
    reference_id = Column(String(50), nullable=True)
    notes = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    customer = relationship("Customer", back_populates="ledger_entries")

# -----------------------------------------------------------------------------
# 6. SALES & POS BILLING
# -----------------------------------------------------------------------------
class Sale(Base):
    __tablename__ = "sales"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    store_id = Column(String(36), nullable=True)
    invoice_number = Column(String(50), unique=True, nullable=False, index=True)
    customer_id = Column(String(36), ForeignKey("customers.id"), nullable=True)
    cashier_id = Column(String(36), ForeignKey("users.id"), nullable=True)
    
    subtotal = Column(Float, default=0.0)
    discount_amount = Column(Float, default=0.0)
    tax_amount = Column(Float, default=0.0)
    grand_total = Column(Float, default=0.0)
    
    payment_method = Column(String(30), default="CASH") # CASH, UPI, CARD, CREDIT, SPLIT
    payment_reference = Column(String(100), nullable=True)
    payment_status = Column(String(20), default="PAID") # PAID, PARTIAL, CREDIT
    idempotency_key = Column(String(64), unique=True, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)

    customer = relationship("Customer", back_populates="sales")
    items = relationship("SaleItem", back_populates="sale", cascade="all, delete-orphan")

class SaleItem(Base):
    __tablename__ = "sale_items"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    sale_id = Column(String(36), ForeignKey("sales.id"), nullable=False)
    product_id = Column(String(36), ForeignKey("products.id"), nullable=False)
    batch_id = Column(String(36), ForeignKey("inventory_batches.id"), nullable=True)
    
    product_name = Column(String(150), nullable=False)
    tamil_name = Column(String(150), nullable=True)
    quantity = Column(Float, nullable=False)
    unit = Column(String(20), default="PIECE")
    
    unit_price = Column(Float, nullable=False)
    purchase_cost_snapshot = Column(Float, default=0.0) # Weighted cost for profit calculation
    discount_amount = Column(Float, default=0.0)
    gst_rate = Column(Float, default=0.0)
    tax_amount = Column(Float, default=0.0)
    line_total = Column(Float, nullable=False)

    sale = relationship("Sale", back_populates="items")

# -----------------------------------------------------------------------------
# 7. EXPENSES & CASH MANAGEMENT
# -----------------------------------------------------------------------------
class ExpenseCategory(Base):
    __tablename__ = "expense_categories"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(50), nullable=False, unique=True)
    description = Column(String(255), nullable=True)

class Expense(Base):
    __tablename__ = "expenses"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    store_id = Column(String(36), nullable=True)
    category_id = Column(String(36), ForeignKey("expense_categories.id"), nullable=True)
    category_name = Column(String(50), nullable=False)
    amount = Column(Float, nullable=False)
    payment_method = Column(String(20), default="CASH")
    recipient = Column(String(100), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)

class CashierShift(Base):
    __tablename__ = "cashier_shifts"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    cashier_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    cashier_name = Column(String(100), nullable=False)
    
    opened_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    closed_at = Column(DateTime, nullable=True)
    
    opening_cash = Column(Float, default=0.0)
    cash_sales = Column(Float, default=0.0)
    cash_expenses = Column(Float, default=0.0)
    expected_closing_cash = Column(Float, default=0.0)
    actual_closing_cash = Column(Float, nullable=True)
    variance = Column(Float, nullable=True) # actual - expected (negative = shortage)
    status = Column(String(20), default="OPEN") # OPEN, CLOSED

# -----------------------------------------------------------------------------
# 8. EMPLOYEES & ATTENDANCE
# -----------------------------------------------------------------------------
class Employee(Base):
    __tablename__ = "employees"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    store_id = Column(String(36), nullable=True)
    employee_code = Column(String(20), unique=True, nullable=False)
    name = Column(String(100), nullable=False)
    phone = Column(String(20), nullable=True)
    role = Column(String(50), default="Staff")
    salary = Column(Float, default=15000.0)
    joining_date = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    is_active = Column(Boolean, default=True)

class Attendance(Base):
    __tablename__ = "attendance"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    employee_id = Column(String(36), ForeignKey("employees.id"), nullable=False)
    date = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    status = Column(String(20), default="PRESENT") # PRESENT, ABSENT, HALF_DAY, LEAVE
    notes = Column(String(255), nullable=True)

# -----------------------------------------------------------------------------
# 9. SYSTEM, NOTIFICATIONS & AUDIT LOGS
# -----------------------------------------------------------------------------
class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), nullable=True)
    username = Column(String(50), nullable=True)
    action = Column(String(50), nullable=False, index=True)
    entity = Column(String(50), nullable=False, index=True)
    entity_id = Column(String(50), nullable=True)
    details = Column(Text, nullable=True)
    ip_address = Column(String(50), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    type = Column(String(30), default="ALERT") # LOW_STOCK, EXPIRY, CUSTOMER_DUE, SYNC
    title = Column(String(100), nullable=False)
    message = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

class OwnerReviewQueue(Base):
    __tablename__ = "owner_review_queue"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    raw_transcript = Column(Text, nullable=False)
    action_type = Column(String(50), nullable=False) # ADD_PRODUCT, STOCK_ADJUSTMENT, DELETE_RECORD
    payload_json = Column(Text, nullable=False)
    confidence = Column(Float, default=0.85)
    status = Column(String(20), default="PENDING") # PENDING, CONFIRMED, REJECTED
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
