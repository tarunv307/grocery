import asyncio
import uuid
from datetime import datetime, timezone
from typing import Dict, Any
from sqlalchemy import func, case
from sqlalchemy.orm import Session
from fastapi import HTTPException

from app.core.database import SessionLocal
from app.models.entities import (
    Sale, SaleItem, Product, StockMovement, Customer, CustomerLedger, CashierShift, Supplier, Expense
)
from app.schemas.schemas import SaleCreate

def generate_invoice_number(db: Session) -> str:
    today_str = datetime.now(timezone.utc).strftime("%Y%m%d")
    count = db.query(Sale).filter(Sale.invoice_number.like(f"INV-{today_str}-%")).count()
    return f"INV-{today_str}-{count + 1:04d}"

def process_sale(db: Session, sale_in: SaleCreate, user_id: str) -> Sale:
    # Idempotency check
    if sale_in.idempotency_key:
        existing = db.query(Sale).filter(Sale.idempotency_key == sale_in.idempotency_key).first()
        if existing:
            return existing

    if not sale_in.items:
        raise HTTPException(status_code=400, detail="Cannot create sale with no items")

    invoice_no = generate_invoice_number(db)
    subtotal = 0.0
    tax_total = 0.0

    # Create Sale object
    sale = Sale(
        id=str(uuid.uuid4()),
        invoice_number=invoice_no,
        customer_id=sale_in.customer_id,
        cashier_id=user_id,
        discount_amount=sale_in.discount_amount,
        payment_method=sale_in.payment_method.upper(),
        payment_reference=sale_in.payment_reference,
        payment_status="CREDIT" if sale_in.payment_method.upper() == "CREDIT" else "PAID",
        idempotency_key=sale_in.idempotency_key,
        created_at=datetime.now(timezone.utc)
    )
    db.add(sale)

    # Process each item with stock validation and deduction
    for item_in in sale_in.items:
        product = db.query(Product).filter(Product.id == item_in.product_id).first()
        if not product:
            raise HTTPException(status_code=404, detail=f"Product ID {item_in.product_id} not found")

        # Validate stock
        if product.current_stock < item_in.quantity:
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient stock for {product.name}. Available: {product.current_stock}, Requested: {item_in.quantity}"
            )

        # Deduct stock
        product.current_stock -= item_in.quantity

        # Calculate line amounts
        line_base = item_in.quantity * item_in.unit_price - item_in.discount_amount
        line_tax = line_base * (item_in.gst_rate / 100.0) if item_in.gst_rate > 0 else 0.0
        line_total = line_base + line_tax

        subtotal += line_base
        tax_total += line_tax

        # Record SaleItem
        sale_item = SaleItem(
            id=str(uuid.uuid4()),
            sale_id=sale.id,
            product_id=product.id,
            product_name=product.name,
            tamil_name=product.tamil_name,
            quantity=item_in.quantity,
            unit=item_in.unit,
            unit_price=item_in.unit_price,
            purchase_cost_snapshot=product.purchase_price,
            discount_amount=item_in.discount_amount,
            gst_rate=item_in.gst_rate,
            tax_amount=line_tax,
            line_total=line_total
        )
        db.add(sale_item)

        # Record StockMovement
        movement = StockMovement(
            id=str(uuid.uuid4()),
            product_id=product.id,
            movement_type="SALE",
            quantity=-item_in.quantity,
            unit_cost=product.purchase_price,
            reference_id=invoice_no,
            notes=f"Sale Invoice {invoice_no}"
        )
        db.add(movement)

    sale.subtotal = round(subtotal, 2)
    sale.tax_amount = round(tax_total, 2)
    sale.grand_total = round(subtotal + tax_total - sale_in.discount_amount, 2)

    # If customer credit sale, update Customer Ledger
    if sale_in.payment_method.upper() == "CREDIT":
        if not sale_in.customer_id:
            raise HTTPException(status_code=400, detail="Customer must be selected for credit sale")
        customer = db.query(Customer).filter(Customer.id == sale_in.customer_id).first()
        if not customer:
            raise HTTPException(status_code=404, detail="Customer not found")
        
        # Check credit limit
        if (customer.outstanding_balance + sale.grand_total) > customer.credit_limit:
            raise HTTPException(
                status_code=400,
                detail=f"Credit limit exceeded. Limit: ₹{customer.credit_limit}, Current: ₹{customer.outstanding_balance}"
            )
        
        customer.outstanding_balance += sale.grand_total
        ledger_entry = CustomerLedger(
            id=str(uuid.uuid4()),
            customer_id=customer.id,
            entry_type="DEBIT",
            amount=sale.grand_total,
            balance_after=customer.outstanding_balance,
            reference_id=invoice_no,
            notes=f"Credit Purchase - Invoice {invoice_no}"
        )
        db.add(ledger_entry)

    # If Cash sale, update active Cashier Shift
    if sale_in.payment_method.upper() == "CASH":
        active_shift = db.query(CashierShift).filter(
            CashierShift.cashier_id == user_id,
            CashierShift.status == "OPEN"
        ).first()
        if active_shift:
            active_shift.cash_sales += sale.grand_total
            active_shift.expected_closing_cash += sale.grand_total

    db.commit()
    db.refresh(sale)
    return sale


def get_live_erp_context(db: Session) -> Dict[str, Any]:
    """Fetches real-time store metrics from the DB with minimal SQL round-trips."""
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    sale_row = db.query(
        func.coalesce(func.sum(case((Sale.created_at >= today_start, Sale.grand_total), else_=0.0)), 0.0),
        func.coalesce(func.sum(case((Sale.created_at >= today_start, 1), else_=0)), 0),
        func.coalesce(func.sum(Sale.grand_total), 0.0),
    ).filter(Sale.created_at >= month_start).first()

    sales_today = float(sale_row[0] or 0.0)
    bills_today = int(sale_row[1] or 0)
    monthly_sales = float(sale_row[2] or 0.0)

    monthly_expenses = float(
        db.query(func.coalesce(func.sum(Expense.amount), 0.0))
        .filter(Expense.created_at >= month_start)
        .scalar() or 0.0
    )

    out_of_stock_prods = db.query(Product.name).filter(Product.current_stock <= 0).limit(5).all()
    out_of_stock_count = db.query(func.count(Product.id)).filter(Product.current_stock <= 0).scalar() or 0
    out_of_stock_names = [r[0] for r in out_of_stock_prods]

    low_stock_prods = db.query(Product.name, Product.current_stock, Product.base_unit).filter(
        Product.current_stock > 0,
        Product.current_stock <= Product.min_stock_alert,
    ).limit(5).all()
    low_stock_count = db.query(func.count(Product.id)).filter(
        Product.current_stock > 0,
        Product.current_stock <= Product.min_stock_alert,
    ).scalar() or 0
    low_stock_names = [f"{r[0]} ({r[1]} {r[2]})" for r in low_stock_prods]

    customer_udhaar = float(
        db.query(func.coalesce(func.sum(Customer.outstanding_balance), 0.0)).scalar() or 0.0
    )
    supplier_payable = float(
        db.query(func.coalesce(func.sum(Supplier.outstanding_balance), 0.0)).scalar() or 0.0
    )
    total_products = db.query(func.count(Product.id)).scalar() or 0
    est_net_profit = max(0.0, monthly_sales * 0.18 - monthly_expenses)

    summary_text = (
        f"TODAY'S DATE (UTC): {today_start.date()}\n"
        f"TODAY'S TOTAL SALES / INCOME: ₹{sales_today:,.2f} ({bills_today} bills today)\n"
        f"MONTHLY TOTAL SALES: ₹{monthly_sales:,.2f} (Est. Net Profit: ₹{est_net_profit:,.2f})\n"
        f"TOTAL PRODUCTS IN CATALOG: {total_products}\n"
        f"OUT OF STOCK ITEMS COUNT: {out_of_stock_count}\n"
        f"OUT OF STOCK ITEMS (Top 5): {', '.join(out_of_stock_names) if out_of_stock_names else 'None'}\n"
        f"LOW STOCK ITEMS COUNT: {low_stock_count}\n"
        f"LOW STOCK ITEMS (Top 5): {', '.join(low_stock_names) if low_stock_names else 'None'}\n"
        f"CUSTOMER UDHAAR OUTSTANDING: ₹{customer_udhaar:,.2f}\n"
        f"SUPPLIER PAYABLE: ₹{supplier_payable:,.2f}"
    )

    return {
        "sales_today": sales_today,
        "bills_today": bills_today,
        "monthly_sales": monthly_sales,
        "est_net_profit": est_net_profit,
        "out_of_stock_count": out_of_stock_count,
        "out_of_stock_names": out_of_stock_names,
        "low_stock_count": low_stock_count,
        "low_stock_names": low_stock_names,
        "customer_udhaar": customer_udhaar,
        "supplier_payable": supplier_payable,
        "summary_text": summary_text,
    }


def _fetch_live_context_sync() -> Dict[str, Any]:
    db = SessionLocal()
    try:
        return get_live_erp_context(db)
    finally:
        db.close()


async def get_live_erp_context_async() -> Dict[str, Any]:
    """Runs live DB context fetch in a worker thread without blocking FastAPI's event loop."""
    return await asyncio.to_thread(_fetch_live_context_sync)
