import uuid
from datetime import datetime, timezone
from typing import Dict, Any
from sqlalchemy.orm import Session
from fastapi import HTTPException

from app.models.entities import (
    Sale, SaleItem, Product, StockMovement, Customer, CustomerLedger, CashierShift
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
