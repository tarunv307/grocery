import asyncio
import time
import uuid
from datetime import datetime, timedelta, timezone
from typing import List, Optional, Dict, Any

from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form, Response
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.core.database import get_db
from app.core.security import verify_password, hash_password, create_access_token, create_refresh_token, RoleChecker
from app.models.entities import (
    User, Product, Category, Brand, InventoryBatch, StockMovement,
    Sale, SaleItem, Customer, CustomerLedger, Supplier, Purchase, PurchaseItem,
    Expense, CashierShift, Employee, Attendance, AuditLog, Notification
)
from app.schemas.schemas import (
    LoginRequest, TokenResponse, ProductCreate, ProductUpdate, ProductOut,
    CategoryCreate, CategoryOut, SaleCreate, SaleOut,
    StockAdjustmentRequest, SupplierCreate, SupplierOut, PurchaseCreate, PurchaseOut,
    CustomerCreate, CustomerOut, CustomerPaymentRequest,
    ExpenseCreate, ExpenseOut, ShiftOpenRequest, ShiftCloseRequest,
    DashboardSummaryOut, VoiceConfirmRequest
)
from app.services.billing_service import process_sale, get_live_erp_context_async
from app.services.ocr_service import extract_from_image, extract_from_pdf
from app.services.pdf_export import generate_invoice_pdf, generate_reports_pdf
from app.services.voice_fsm import hear, reply, decide_and_act, execute_confirmed_action

api_router = APIRouter()

# -----------------------------------------------------------------------------
# 1. AUTH
# -----------------------------------------------------------------------------
@api_router.post("/auth/login", response_model=TokenResponse)
def login(req: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == req.username).first()
    if not user or not verify_password(req.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid username or password")

    # Auto-upgrade legacy hashes to Argon2id on successful login
    if not user.hashed_password.startswith("$argon2"):
        user.hashed_password = hash_password(req.password)
        db.commit()
    
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is disabled")

    token_data = {"sub": user.id, "username": user.username, "role": user.role}
    access_token = create_access_token(token_data)
    refresh_token = create_refresh_token(token_data)

    # Log audit
    db.add(AuditLog(user_id=user.id, username=user.username, action="LOGIN", entity="User", entity_id=user.id))
    db.commit()

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "username": user.username,
            "full_name": user.full_name,
            "role": user.role,
            "store_id": user.store_id,
            "language": getattr(user, "language", "en") or "en"
        }
    }


@api_router.put("/auth/language")
def update_user_language(
    payload: Dict[str, str],
    current_user: Dict[str, Any] = Depends(RoleChecker(["OWNER", "ADMIN", "MANAGER", "CASHIER"])),
    db: Session = Depends(get_db),
):
    lang = (payload.get("language") or "en").lower()
    if lang not in {"en", "ta", "hi"}:
        raise HTTPException(status_code=400, detail="Unsupported language")
    user_id = current_user.get("sub") or current_user.get("id")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.language = lang
    db.commit()
    return {"status": "updated", "language": user.language}

# -----------------------------------------------------------------------------
# 2. DASHBOARD
# -----------------------------------------------------------------------------
@api_router.get("/dashboard/summary", response_model=DashboardSummaryOut)
def get_dashboard_summary(db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    yesterday_start = today_start - timedelta(days=1)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    # Sales
    today_sales = db.query(func.coalesce(func.sum(Sale.grand_total), 0.0)).filter(Sale.created_at >= today_start).scalar()
    yesterday_sales = db.query(func.coalesce(func.sum(Sale.grand_total), 0.0)).filter(
        Sale.created_at >= yesterday_start, Sale.created_at < today_start
    ).scalar()
    monthly_sales = db.query(func.coalesce(func.sum(Sale.grand_total), 0.0)).filter(Sale.created_at >= month_start).scalar()

    # Expenses & Purchases
    total_expenses = db.query(func.coalesce(func.sum(Expense.amount), 0.0)).filter(Expense.created_at >= month_start).scalar()
    total_purchases = db.query(func.coalesce(func.sum(Purchase.total_amount), 0.0)).filter(Purchase.created_at >= month_start).scalar()

    # Payment collections today
    cash_col = db.query(func.coalesce(func.sum(Sale.grand_total), 0.0)).filter(Sale.created_at >= today_start, Sale.payment_method == "CASH").scalar()
    upi_col = db.query(func.coalesce(func.sum(Sale.grand_total), 0.0)).filter(Sale.created_at >= today_start, Sale.payment_method == "UPI").scalar()
    card_col = db.query(func.coalesce(func.sum(Sale.grand_total), 0.0)).filter(Sale.created_at >= today_start, Sale.payment_method == "CARD").scalar()

    # Balances
    cust_outstanding = db.query(func.coalesce(func.sum(Customer.outstanding_balance), 0.0)).scalar()
    supp_payable = db.query(func.coalesce(func.sum(Supplier.outstanding_balance), 0.0)).scalar()

    # Inventory counts
    total_prods = db.query(Product).count()
    low_stock = db.query(Product).filter(Product.current_stock <= Product.min_stock_alert, Product.current_stock > 0).count()
    out_stock = db.query(Product).filter(Product.current_stock <= 0).count()
    
    # Expiry in 30 days
    expiry_threshold = now + timedelta(days=30)
    near_expiry = db.query(InventoryBatch).filter(InventoryBatch.expiry_date <= expiry_threshold, InventoryBatch.quantity_available > 0).count()

    # Valuation
    valuation = db.query(func.coalesce(func.sum(Product.current_stock * Product.purchase_price), 0.0)).scalar()

    gross_profit = float(monthly_sales) * 0.18 # 18% standard margin estimation
    net_profit = max(0.0, gross_profit - float(total_expenses))

    return {
        "today_sales": float(today_sales),
        "yesterday_sales": float(yesterday_sales),
        "monthly_sales": float(monthly_sales),
        "gross_profit": round(gross_profit, 2),
        "net_profit": round(net_profit, 2),
        "total_expenses": float(total_expenses),
        "total_purchases": float(total_purchases),
        "cash_collections": float(cash_col),
        "upi_collections": float(upi_col),
        "card_collections": float(card_col),
        "customer_outstanding": float(cust_outstanding),
        "supplier_payable": float(supp_payable),
        "total_products": total_prods,
        "low_stock_products": low_stock,
        "out_of_stock_products": out_stock,
        "near_expiry_products": near_expiry,
        "total_stock_valuation": round(float(valuation), 2)
    }

@api_router.get("/dashboard/sales-chart")
def get_sales_chart(days: int = 7, db: Session = Depends(get_db)):
    data = []
    now = datetime.now(timezone.utc)
    for i in range(days - 1, -1, -1):
        d_start = (now - timedelta(days=i)).replace(hour=0, minute=0, second=0, microsecond=0)
        d_end = d_start + timedelta(days=1)
        day_total = db.query(func.coalesce(func.sum(Sale.grand_total), 0.0)).filter(
            Sale.created_at >= d_start, Sale.created_at < d_end
        ).scalar()
        data.append({
            "date": d_start.strftime("%d %b"),
            "sales": float(day_total),
            "orders": db.query(Sale).filter(Sale.created_at >= d_start, Sale.created_at < d_end).count()
        })
    return data

# -----------------------------------------------------------------------------
# 3. PRODUCTS & CATEGORIES
# -----------------------------------------------------------------------------
@api_router.get("/categories", response_model=List[CategoryOut])
def get_categories(db: Session = Depends(get_db)):
    return db.query(Category).order_by(Category.name).all()

@api_router.post("/categories", response_model=CategoryOut)
def create_category(cat_in: CategoryCreate, db: Session = Depends(get_db)):
    cat = Category(name=cat_in.name, tamil_name=cat_in.tamil_name, description=cat_in.description)
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat

@api_router.get("/products", response_model=List[ProductOut])
def get_products(
    search: Optional[str] = None,
    category_id: Optional[str] = None,
    low_stock_only: bool = False,
    db: Session = Depends(get_db)
):
    query = db.query(Product)
    if search:
        query = query.filter(
            (Product.name.ilike(f"%{search}%")) |
            (Product.tamil_name.ilike(f"%{search}%")) |
            (Product.barcode == search) |
            (Product.sku == search)
        )
    if category_id:
        query = query.filter(Product.category_id == category_id)
    if low_stock_only:
        query = query.filter(Product.current_stock <= Product.min_stock_alert)
    
    products = query.order_by(Product.name).all()
    results = []
    for p in products:
        p_dict = ProductOut.model_validate(p)
        if p.category:
            p_dict.category_name = p.category.name
        results.append(p_dict)
    return results

@api_router.post("/products", response_model=ProductOut)
def create_product(prod_in: ProductCreate, db: Session = Depends(get_db)):
    if prod_in.barcode:
        existing = db.query(Product).filter(Product.barcode == prod_in.barcode).first()
        if existing:
            raise HTTPException(status_code=400, detail="Product with this barcode already exists")
    
    prod = Product(**prod_in.model_dump())
    db.add(prod)
    db.commit()
    db.refresh(prod)
    return prod

@api_router.get("/products/barcode/{code}", response_model=ProductOut)
def get_by_barcode(code: str, db: Session = Depends(get_db)):
    prod = db.query(Product).filter(Product.barcode == code).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Barcode not found")
    return prod

@api_router.put("/products/{id}", response_model=ProductOut)
def update_product(id: str, prod_in: ProductUpdate, db: Session = Depends(get_db)):
    prod = db.query(Product).filter(Product.id == id).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found")
    for field, val in prod_in.model_dump(exclude_unset=True).items():
        setattr(prod, field, val)
    db.commit()
    db.refresh(prod)
    return prod

# -----------------------------------------------------------------------------
# 4. INVENTORY & STOCK MOVEMENTS
# -----------------------------------------------------------------------------
@api_router.get("/inventory/stock")
def get_inventory_stock(db: Session = Depends(get_db)):
    prods = db.query(Product).order_by(Product.current_stock.asc()).all()
    return [{
        "id": p.id,
        "name": p.name,
        "tamil_name": p.tamil_name,
        "barcode": p.barcode,
        "current_stock": p.current_stock,
        "base_unit": p.base_unit,
        "min_stock_alert": p.min_stock_alert,
        "purchase_price": p.purchase_price,
        "valuation": round(p.current_stock * p.purchase_price, 2),
        "status": "OUT_OF_STOCK" if p.current_stock <= 0 else ("LOW_STOCK" if p.current_stock <= p.min_stock_alert else "IN_STOCK")
    } for p in prods]

@api_router.get("/inventory/movements")
def get_stock_movements(limit: int = 50, db: Session = Depends(get_db)):
    movements = db.query(StockMovement).order_by(StockMovement.created_at.desc()).limit(limit).all()
    return [{
        "id": m.id,
        "product_id": m.product_id,
        "product_name": m.product.name if m.product else "N/A",
        "movement_type": m.movement_type,
        "quantity": m.quantity,
        "reference_id": m.reference_id,
        "notes": m.notes,
        "created_at": m.created_at
    } for m in movements]

@api_router.post("/inventory/adjustments")
def create_stock_adjustment(adj: StockAdjustmentRequest, db: Session = Depends(get_db)):
    prod = db.query(Product).filter(Product.id == adj.product_id).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found")
    
    qty = adj.quantity if adj.adjustment_type == "ADD" else -abs(adj.quantity)
    prod.current_stock += qty
    
    movement = StockMovement(
        product_id=prod.id,
        movement_type=adj.adjustment_type,
        quantity=qty,
        unit_cost=prod.purchase_price,
        notes=adj.notes or "Manual adjustment"
    )
    db.add(movement)
    db.commit()
    return {"status": "success", "new_stock": prod.current_stock}

# -----------------------------------------------------------------------------
# 5. SALES & POS BILLING
# -----------------------------------------------------------------------------
@api_router.post("/sales", response_model=SaleOut)
def create_sale(sale_in: SaleCreate, db: Session = Depends(get_db)):
    # Cashier user ID
    user = db.query(User).first()
    user_id = user.id if user else "usr_owner_001"
    sale = process_sale(db, sale_in, user_id)
    return sale

@api_router.get("/sales", response_model=List[SaleOut])
def get_sales(limit: int = 30, db: Session = Depends(get_db)):
    sales = db.query(Sale).order_by(Sale.created_at.desc()).limit(limit).all()
    out = []
    for s in sales:
        s_dict = SaleOut.model_validate(s)
        if s.customer:
            s_dict.customer_name = s.customer.name
        out.append(s_dict)
    return out

@api_router.get("/sales/{id}/invoice-pdf")
def download_invoice_pdf(id: str, db: Session = Depends(get_db)):
    sale = db.query(Sale).filter(Sale.id == id).first()
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")
    
    sale_data = {
        "invoice_number": sale.invoice_number,
        "created_at": str(sale.created_at),
        "customer_name": sale.customer.name if sale.customer else "Walk-in Customer",
        "payment_method": sale.payment_method,
        "subtotal": sale.subtotal,
        "tax_amount": sale.tax_amount,
        "discount_amount": sale.discount_amount,
        "grand_total": sale.grand_total,
        "items": [{
            "product_name": it.product_name,
            "quantity": it.quantity,
            "unit": it.unit,
            "unit_price": it.unit_price,
            "gst_rate": it.gst_rate,
            "line_total": it.line_total
        } for it in sale.items]
    }
    pdf_bytes = generate_invoice_pdf(sale_data)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={sale.invoice_number}.pdf"}
    )

# -----------------------------------------------------------------------------
# 6. PURCHASES & SUPPLIERS
# -----------------------------------------------------------------------------
@api_router.get("/suppliers", response_model=List[SupplierOut])
def get_suppliers(db: Session = Depends(get_db)):
    return db.query(Supplier).order_by(Supplier.name).all()

@api_router.post("/suppliers", response_model=SupplierOut)
def create_supplier(supp_in: SupplierCreate, db: Session = Depends(get_db)):
    supp = Supplier(**supp_in.model_dump())
    db.add(supp)
    db.commit()
    db.refresh(supp)
    return supp

@api_router.post("/purchases", response_model=PurchaseOut)
def create_purchase(purch_in: PurchaseCreate, db: Session = Depends(get_db)):
    supplier = db.query(Supplier).filter(Supplier.id == purch_in.supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")

    total_amount = sum(it.quantity * it.unit_cost * (1 + it.gst_rate / 100.0) for it in purch_in.items)
    
    purchase = Purchase(
        supplier_id=supplier.id,
        invoice_number=purch_in.invoice_number,
        total_amount=round(total_amount, 2),
        paid_amount=purch_in.paid_amount,
        payment_status="PAID" if purch_in.paid_amount >= total_amount else ("PARTIAL" if purch_in.paid_amount > 0 else "UNPAID"),
        notes=purch_in.notes
    )
    db.add(purchase)
    db.flush()

    for item_in in purch_in.items:
        line_tax = item_in.quantity * item_in.unit_cost * (item_in.gst_rate / 100.0)
        line_tot = item_in.quantity * item_in.unit_cost + line_tax
        
        p_item = PurchaseItem(
            purchase_id=purchase.id,
            product_id=item_in.product_id,
            product_name=item_in.product_name,
            batch_number=item_in.batch_number or f"BAT-{uuid.uuid4().hex[:6]}",
            expiry_date=datetime.strptime(item_in.expiry_date, "%Y-%m-%d") if item_in.expiry_date else None,
            quantity=item_in.quantity,
            unit_cost=item_in.unit_cost,
            gst_rate=item_in.gst_rate,
            tax_amount=line_tax,
            line_total=line_tot
        )
        db.add(p_item)

        # Increase inventory stock
        prod = db.query(Product).filter(Product.id == item_in.product_id).first()
        if prod:
            prod.current_stock += item_in.quantity
            prod.purchase_price = item_in.unit_cost
            
            # Stock movement
            mov = StockMovement(
                product_id=prod.id,
                movement_type="PURCHASE",
                quantity=item_in.quantity,
                unit_cost=item_in.unit_cost,
                reference_id=purch_in.invoice_number,
                notes=f"Purchase from {supplier.name}"
            )
            db.add(mov)

    # Update supplier payable
    unpaid = total_amount - purch_in.paid_amount
    if unpaid > 0:
        supplier.outstanding_balance += unpaid

    db.commit()
    db.refresh(purchase)
    return purchase

@api_router.get("/purchases", response_model=List[PurchaseOut])
def get_purchases(limit: int = 30, db: Session = Depends(get_db)):
    purchases = db.query(Purchase).order_by(Purchase.created_at.desc()).limit(limit).all()
    out = []
    for p in purchases:
        p_dict = PurchaseOut.model_validate(p)
        if p.supplier:
            p_dict.supplier_name = p.supplier.name
        out.append(p_dict)
    return out

# -----------------------------------------------------------------------------
# 7. CUSTOMERS
# -----------------------------------------------------------------------------
@api_router.get("/customers", response_model=List[CustomerOut])
def get_customers(db: Session = Depends(get_db)):
    return db.query(Customer).order_by(Customer.name).all()

@api_router.post("/customers", response_model=CustomerOut)
def create_customer(cust_in: CustomerCreate, db: Session = Depends(get_db)):
    cust = Customer(**cust_in.model_dump())
    db.add(cust)
    db.commit()
    db.refresh(cust)
    return cust

@api_router.post("/customers/{id}/payments")
def record_customer_payment(id: str, pay: CustomerPaymentRequest, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    
    customer.outstanding_balance = max(0.0, customer.outstanding_balance - pay.amount)
    ledger = CustomerLedger(
        customer_id=customer.id,
        entry_type="CREDIT",
        amount=pay.amount,
        balance_after=customer.outstanding_balance,
        notes=f"Payment via {pay.payment_method}. {pay.notes or ''}"
    )
    db.add(ledger)
    db.commit()
    return {"status": "success", "new_balance": customer.outstanding_balance}

@api_router.get("/customers/{id}/ledger")
def get_customer_ledger(id: str, db: Session = Depends(get_db)):
    entries = db.query(CustomerLedger).filter(CustomerLedger.customer_id == id).order_by(CustomerLedger.created_at.desc()).all()
    return entries

# -----------------------------------------------------------------------------
# 8. EXPENSES & CASH MANAGEMENT
# -----------------------------------------------------------------------------
@api_router.get("/expenses", response_model=List[ExpenseOut])
def get_expenses(limit: int = 50, db: Session = Depends(get_db)):
    return db.query(Expense).order_by(Expense.created_at.desc()).limit(limit).all()

@api_router.post("/expenses", response_model=ExpenseOut)
def create_expense(exp_in: ExpenseCreate, db: Session = Depends(get_db)):
    exp = Expense(**exp_in.model_dump())
    db.add(exp)
    
    # If cash expense, deduct from shift if open
    if exp.payment_method == "CASH":
        shift = db.query(CashierShift).filter(CashierShift.status == "OPEN").first()
        if shift:
            shift.cash_expenses += exp.amount
            shift.expected_closing_cash = max(0.0, shift.expected_closing_cash - exp.amount)

    db.commit()
    db.refresh(exp)
    return exp

@api_router.get("/cash/shift")
def get_current_shift(db: Session = Depends(get_db)):
    shift = db.query(CashierShift).filter(CashierShift.status == "OPEN").first()
    return shift or {"status": "CLOSED"}

@api_router.post("/cash/shift/open")
def open_shift(req: ShiftOpenRequest, db: Session = Depends(get_db)):
    active = db.query(CashierShift).filter(CashierShift.status == "OPEN").first()
    if active:
        raise HTTPException(status_code=400, detail="A shift is already open")
    user = db.query(User).first()
    shift = CashierShift(
        cashier_id=user.id if user else "usr_owner_001",
        cashier_name=user.full_name if user else "Store Owner",
        opening_cash=req.opening_cash,
        expected_closing_cash=req.opening_cash,
        status="OPEN"
    )
    db.add(shift)
    db.commit()
    return shift

@api_router.post("/cash/shift/close")
def close_shift(req: ShiftCloseRequest, db: Session = Depends(get_db)):
    shift = db.query(CashierShift).filter(CashierShift.status == "OPEN").first()
    if not shift:
        raise HTTPException(status_code=400, detail="No active shift to close")
    shift.closed_at = datetime.now(timezone.utc)
    shift.actual_closing_cash = req.actual_closing_cash
    shift.variance = req.actual_closing_cash - shift.expected_closing_cash
    shift.status = "CLOSED"
    db.commit()
    return shift

# -----------------------------------------------------------------------------
# 9. VOICE AI & OCR DOCUMENT PROCESSING
# -----------------------------------------------------------------------------
@api_router.post("/ai/voice_turn")
async def voice_turn(
    file: UploadFile = File(...),
    session_id: str = Form("default"),
    ui_lang: str = Form("en"),
    db: Session = Depends(get_db),
):
    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio recording")

    t_start = time.perf_counter()
    # Run Sarvam ASR and live DB context fetch concurrently!
    (transcript, asr_ms, asr_lang), live_ctx = await asyncio.gather(
        asyncio.to_thread(hear, audio_bytes, "unknown"),
        get_live_erp_context_async(),
    )
    decision = await asyncio.to_thread(
        decide_and_act, transcript, db, asr_lang, session_id, ui_lang, live_ctx
    )

    reply_lang = decision.get("detected_language", "ta-IN")
    reply_b64, tts_ms = await asyncio.to_thread(reply, decision["reply_text"], reply_lang)
    total_ms = (time.perf_counter() - t_start) * 1000.0

    return {
        "transcript": transcript,
        "intent": decision["intent"],
        "confidence": decision["confidence"],
        "requires_confirmation": decision["requires_confirmation"],
        "staged_action": decision.get("staged_action"),
        "ui_actions": decision.get("ui_actions", []),
        "detected_language": reply_lang,
        "reply_text": decision["reply_text"],
        "reply_audio_b64": reply_b64,
        "reply_audio_mime": "audio/mpeg",
        "metrics": {"asr_ms": round(asr_ms, 2), "tts_ms": round(tts_ms, 2), "total_ms": round(total_ms, 2)}
    }


@api_router.post("/ai/chat")
def ai_text_chat(
    payload: Dict[str, Any],
    db: Session = Depends(get_db),
):
    text = (payload.get("message") or "").strip()
    session_id = payload.get("session_id") or "default"
    ui_lang = payload.get("ui_lang") or "en"
    if not text:
        raise HTTPException(status_code=400, detail="Empty message")

    decision = decide_and_act(text, db, asr_lang="unknown", session_id=session_id, ui_lang=ui_lang)
    reply_lang = decision.get("detected_language", "ta-IN")
    reply_b64 = ""
    try:
        reply_b64, _ = reply(decision["reply_text"], language_code=reply_lang)
    except Exception:
        reply_b64 = ""

    return {
        "transcript": text,
        "intent": decision["intent"],
        "requires_confirmation": decision["requires_confirmation"],
        "staged_action": decision.get("staged_action"),
        "ui_actions": decision.get("ui_actions", []),
        "detected_language": reply_lang,
        "reply_text": decision["reply_text"],
        "reply_audio_b64": reply_b64,
    }

@api_router.post("/ai/confirm")
def voice_confirm(req: VoiceConfirmRequest, db: Session = Depends(get_db)):
    result = execute_confirmed_action(req.answer, req.payload, db)
    reply_b64, tts_ms = reply(result["reply_text"], language_code="ta-IN")
    return {
        "status": result["status"],
        "reply_text": result["reply_text"],
        "reply_audio_b64": reply_b64
    }

@api_router.post("/ai/ocr_import")
async def ocr_import(file: UploadFile = File(...)):
    contents = await file.read()
    filename = (file.filename or "").lower()
    
    if filename.endswith(".pdf"):
        data = extract_from_pdf(contents)
    else:
        data = extract_from_image(contents)
    return data

@api_router.get("/reports/pdf")
def download_reports_pdf(db: Session = Depends(get_db)):
    summary = get_dashboard_summary(db)
    pdf_bytes = generate_reports_pdf(summary)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=grocery_erp_report.pdf"},
    )


# -----------------------------------------------------------------------------
# 10. SYSTEM & AUDIT
# -----------------------------------------------------------------------------
@api_router.get("/audit-logs")
def get_audit_logs(limit: int = 50, db: Session = Depends(get_db)):
    return db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).all()

@api_router.get("/notifications")
def get_notifications(db: Session = Depends(get_db)):
    # Dynamically generate real notifications if empty
    notifs = db.query(Notification).order_by(Notification.created_at.desc()).limit(20).all()
    if not notifs:
        low_stock_count = db.query(Product).filter(Product.current_stock <= Product.min_stock_alert).count()
        if low_stock_count > 0:
            return [{
                "id": "notif_1",
                "type": "LOW_STOCK",
                "title": "Low Stock Alert",
                "message": f"{low_stock_count} products have reached minimum reorder levels.",
                "created_at": datetime.now(timezone.utc)
            }]
    return notifs
