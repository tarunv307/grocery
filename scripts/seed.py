"""
Grocery ERP — Realistic Seed Script
Creates store, users, categories, products, suppliers, customers, purchases and sales.
Run: python3 scripts/seed.py
"""
import sys
import os
import uuid
from pathlib import Path
from datetime import datetime, timedelta, timezone

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT / "backend"))

env_path = PROJECT_ROOT / ".env"
if env_path.exists():
    with open(env_path) as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip())

from app.core.database import Base, engine, SessionLocal
from app.core.security import hash_password
from app.models.entities import (
    Store, User, Category, Product, Supplier, Purchase, PurchaseItem,
    Customer, CustomerLedger, Sale, SaleItem, StockMovement,
    Expense, ExpenseCategory, Notification, InventoryBatch
)

Base.metadata.create_all(bind=engine)
db = SessionLocal()

def gen_id():
    return str(uuid.uuid4())

def run():
    # -------------------------------------------------------------------------
    # 1. STORE
    # -------------------------------------------------------------------------
    store = db.query(Store).first()
    if not store:
        store = Store(
            id="str_001",
            name="Anna Kirana & Supermarket",
            address="124, Gandhi Road, Chennai, TN 600001",
            phone="+91-9876543210",
            email="anna.kirana@gmail.com",
            gstin="33AAAAA0000A1Z5",
            currency="INR"
        )
        db.add(store)
        db.commit()
        print("✅ Store created")

    # -------------------------------------------------------------------------
    # 2. USERS
    # -------------------------------------------------------------------------
    users_data = [
        ("usr_owner_001", "owner",   "Annamalai Rajan",   "owner@annakirana.com",   "Owner@2024",   "OWNER"),
        ("usr_admin_001", "admin",   "Priya Devi",         "priya@annakirana.com",   "Admin@2024",   "ADMIN"),
        ("usr_cash_001",  "cashier", "Ramesh Kumar",       "ramesh@annakirana.com",  "Cash@2024",    "CASHIER"),
        ("usr_inv_001",   "stock",   "Suresh Babu",        "suresh@annakirana.com",  "Stock@2024",   "INVENTORY_STAFF"),
    ]
    for uid, username, full_name, email, pw, role in users_data:
        if not db.query(User).filter(User.username == username).first():
            db.add(User(
                id=uid, store_id="str_001", username=username, full_name=full_name,
                email=email, hashed_password=hash_password(pw), role=role, is_active=True
            ))
    db.commit()
    print("✅ Users created (owner/Owner@2024, cashier/Cash@2024)")

    # -------------------------------------------------------------------------
    # 3. CATEGORIES
    # -------------------------------------------------------------------------
    categories = [
        ("cat_01", "Rice & Grains",       "அரிசி மற்றும் தானியங்கள்"),
        ("cat_02", "Dals & Pulses",        "பருப்பு வகைகள்"),
        ("cat_03", "Cooking Oil",          "சமையல் எண்ணெய்"),
        ("cat_04", "Spices & Masala",      "மசாலா பொருட்கள்"),
        ("cat_05", "Snacks & Biscuits",    "தின்பண்டங்கள்"),
        ("cat_06", "Beverages",            "பானங்கள்"),
        ("cat_07", "Dairy",                "பால் பொருட்கள்"),
        ("cat_08", "Personal Care",        "தனிப்பட்ட பராமரிப்பு"),
        ("cat_09", "Cleaning Products",    "தூய்மை பொருட்கள்"),
        ("cat_10", "Household Items",      "வீட்டு பொருட்கள்"),
    ]
    for cid, name, tamil in categories:
        if not db.query(Category).filter(Category.id == cid).first():
            db.add(Category(id=cid, store_id="str_001", name=name, tamil_name=tamil))
    db.commit()
    print("✅ Categories created")

    # -------------------------------------------------------------------------
    # 4. PRODUCTS
    # -------------------------------------------------------------------------
    products_data = [
        # id, name, tamil, sku, barcode, cat, unit, buy, sell, mrp, gst, stock, min_stock
        ("prd_001", "Ponni Rice 1kg",     "பொன்னி அரிசி 1கி",   "SKU-001", "8901234567890", "cat_01", "KG",    38.0, 48.0, 50.0, 5.0, 150.0, 10.0),
        ("prd_002", "Ponni Rice 5kg",     "பொன்னி அரிசி 5கி",   "SKU-002", "8901234567891", "cat_01", "KG",   185.0,230.0,240.0, 5.0,  60.0,  5.0),
        ("prd_003", "Toor Dal 500g",      "துவரம் பருப்பு 500கி","SKU-003", "8901234567892", "cat_02", "G",    65.0, 80.0, 85.0,  5.0, 80.0,  10.0),
        ("prd_004", "Toor Dal 1kg",       "துவரம் பருப்பு 1கி",  "SKU-004", "8901234567893", "cat_02", "KG",  125.0,155.0,160.0, 5.0,  40.0,   5.0),
        ("prd_005", "Groundnut Oil 1L",   "நிலக்கடலை எண்ணெய் 1L","SKU-005","8901234567894","cat_03","L",   160.0,195.0,200.0,12.0,  35.0,   5.0),
        ("prd_006", "Groundnut Oil 5L",   "நிலக்கடலை எண்ணெய் 5L","SKU-006","8901234567895","cat_03","L",   780.0,950.0,999.0,12.0,  12.0,   2.0),
        ("prd_007", "Turmeric Powder 100g","மஞ்சள் பொடி 100கி",   "SKU-007","8901234567896","cat_04","G",    18.0, 25.0, 28.0,  5.0, 100.0,  15.0),
        ("prd_008", "Red Chilli Powder 200g","மிளகாய் பொடி 200கி","SKU-008","8901234567897","cat_04","G",    42.0, 55.0, 58.0,  5.0,  70.0,  10.0),
        ("prd_009", "Britannia Biscuit 100g","பிரிட்டானியா பிஸ்கட்","SKU-009","8901234567898","cat_05","PIECE",18.0,22.0,22.0, 18.0,  90.0,  15.0),
        ("prd_010", "Lay's Chips 26g",    "லேய்ஸ் சிப்ஸ் 26கி",   "SKU-010","8901234567899","cat_05","PIECE", 15.0,20.0,20.0, 18.0,  60.0,  10.0),
        ("prd_011", "Coca-Cola 600ml",    "கோக்கோகோலா 600 மி.லி","SKU-011","8901234567900","cat_06","ML",    28.0,35.0,40.0, 28.0,  48.0,  12.0),
        ("prd_012", "Nescafe Coffee 50g", "நெஸ்கஃபே காபி 50கி",  "SKU-012","8901234567901","cat_06","G",    155.0,195.0,200.0,18.0,  25.0,   5.0),
        ("prd_013", "Aavin Milk 500ml",   "ஆவின் பால் 500 மி.லி", "SKU-013","8901234567902","cat_07","ML",    24.0, 28.0, 28.0,  0.0,  80.0,  20.0),
        ("prd_014", "Lux Soap 100g",      "லக்ஸ் சோப்பு 100கி",   "SKU-014","8901234567903","cat_08","PIECE", 48.0,60.0, 65.0, 18.0,  45.0,  10.0),
        ("prd_015", "Surf Excel 500g",    "சர்ஃப் எக்செல் 500கி", "SKU-015","8901234567904","cat_09","G",    88.0,110.0,115.0,18.0,  30.0,   5.0),
        ("prd_016", "Aavin Curd 200g",    "ஆவின் தயிர் 200கி",    "SKU-016","8901234567905","cat_07","G",    18.0,22.0, 22.0,  5.0,  40.0,  10.0),
        ("prd_017", "Sugar 1kg",          "சர்க்கரை 1கி",          "SKU-017","8901234567906","cat_01","KG",    42.0,48.0, 50.0,  5.0,  90.0,  10.0),
        ("prd_018", "Salt 1kg",           "உப்பு 1கி",             "SKU-018","8901234567907","cat_04","KG",     8.0,12.0, 12.0,  0.0, 120.0,  20.0),
        ("prd_019", "Chana Dal 500g",     "கடலை பருப்பு 500கி",   "SKU-019","8901234567908","cat_02","G",    55.0,70.0, 72.0,  5.0,  65.0,  10.0),
        ("prd_020", "Basmati Rice 1kg",   "பாஸ்மதி அரிசி 1கி",    "SKU-020","8901234567909","cat_01","KG",    78.0,95.0,100.0,  5.0,  40.0,   5.0),
    ]
    for row in products_data:
        pid, name, tamil, sku, barcode, cat, unit, buy, sell, mrp, gst, stock, min_st = row
        if not db.query(Product).filter(Product.id == pid).first():
            db.add(Product(
                id=pid, store_id="str_001", name=name, tamil_name=tamil,
                sku=sku, barcode=barcode, category_id=cat,
                base_unit=unit, purchase_price=buy, selling_price=sell,
                mrp=mrp, gst_rate=gst, current_stock=stock,
                min_stock_alert=min_st, reorder_quantity=min_st * 2
            ))
    db.commit()
    print("✅ 20 products created with stock")

    # -------------------------------------------------------------------------
    # 5. SUPPLIERS
    # -------------------------------------------------------------------------
    suppliers_data = [
        ("sup_001", "Sharma Rice Traders",       "+91-9811223344", "sharma@rice.com", "No.5, Anna Nagar, Chennai", "33BBBBB1111B1Z5"),
        ("sup_002", "Gupta Kirana Wholesale",    "+91-9822334455", "gupta@kirana.com","Plot 12, Koyambedu, Chennai","33CCCCC2222C1Z5"),
        ("sup_003", "Patel Oil Distributors",    "+91-9833445566", "patel@oil.com",   "15, Ambattur, Chennai",     "33DDDDD3333D1Z5"),
        ("sup_004", "Amul Dairy Agents",         "+91-9844556677", "amul@dairy.com",  "23, T Nagar, Chennai",      "33EEEEE4444E1Z5"),
        ("sup_005", "HUL Distributor Chennai",   "+91-9855667788", "hul@dist.com",    "56, Vadapalani, Chennai",   "33FFFFF5555F1Z5"),
    ]
    for sid, name, phone, email, addr, gstin in suppliers_data:
        if not db.query(Supplier).filter(Supplier.id == sid).first():
            db.add(Supplier(
                id=sid, store_id="str_001", name=name, phone=phone,
                email=email, address=addr, gstin=gstin, state="Tamil Nadu",
                outstanding_balance=0.0
            ))
    db.commit()
    print("✅ 5 suppliers created")

    # -------------------------------------------------------------------------
    # 6. CUSTOMERS
    # -------------------------------------------------------------------------
    customers_data = [
        ("cst_001", "Murugan",        "+91-9700011111", "cst001@g.com", 3000.0, 1250.0),
        ("cst_002", "Ramya Devi",     "+91-9700022222", None,           5000.0,  450.0),
        ("cst_003", "Suresh Kumar",   "+91-9700033333", None,           2000.0,    0.0),
        ("cst_004", "Priya Lakshmi",  "+91-9700044444", None,          10000.0, 3200.0),
        ("cst_005", "Karthik Raja",   "+91-9700055555", None,           1500.0,    0.0),
    ]
    for cid, name, phone, email, limit, balance in customers_data:
        if not db.query(Customer).filter(Customer.id == cid).first():
            db.add(Customer(
                id=cid, store_id="str_001", name=name, phone=phone,
                email=email, credit_limit=limit, outstanding_balance=balance
            ))
    db.commit()
    print("✅ 5 customers created")

    # -------------------------------------------------------------------------
    # 7. PURCHASES (3 past purchases with stock movements)
    # -------------------------------------------------------------------------
    now = datetime.now(timezone.utc)
    if db.query(Purchase).count() == 0:
        purch1 = Purchase(
            id="pur_001", store_id="str_001", supplier_id="sup_001",
            invoice_number="SHARMA-INV-4421",
            invoice_date=now - timedelta(days=5),
            subtotal=18200.0, tax_amount=910.0, total_amount=19110.0,
            paid_amount=19110.0, payment_status="PAID", status="RECEIVED"
        )
        db.add(purch1)
        # Purchase items
        for prod_id, qty, cost in [("prd_001", 100, 38.0), ("prd_002", 20, 185.0), ("prd_020", 20, 78.0)]:
            db.add(PurchaseItem(
                purchase_id="pur_001", product_id=prod_id,
                product_name=db.query(Product).filter(Product.id == prod_id).first().name,
                batch_number=f"BAT-{prod_id[-3:]}", quantity=qty, unit_cost=cost,
                gst_rate=5.0, tax_amount=qty * cost * 0.05, line_total=qty * cost * 1.05
            ))
            db.add(StockMovement(
                product_id=prod_id, movement_type="PURCHASE",
                quantity=qty, unit_cost=cost, reference_id="SHARMA-INV-4421"
            ))

        purch2 = Purchase(
            id="pur_002", store_id="str_001", supplier_id="sup_002",
            invoice_number="GUPTA-INV-7832",
            invoice_date=now - timedelta(days=3),
            subtotal=12500.0, tax_amount=625.0, total_amount=13125.0,
            paid_amount=5000.0, payment_status="PARTIAL", status="RECEIVED"
        )
        db.add(purch2)
        db.query(Supplier).filter(Supplier.id == "sup_002").first().outstanding_balance = 8125.0

        db.commit()
        print("✅ 2 purchases created")

    # -------------------------------------------------------------------------
    # 8. SALES (Recent 3 days)
    # -------------------------------------------------------------------------
    if db.query(Sale).count() == 0:
        sales_data = [
            # (invoice, cust_id, payment, items[(prod_id, qty, price)])
            ("INV-20261127-0001", "cst_001", "CASH", [("prd_001", 2, 48.0), ("prd_007", 1, 25.0), ("prd_009", 3, 22.0)], now - timedelta(days=2)),
            ("INV-20261127-0002", None,       "UPI",  [("prd_013", 2, 28.0), ("prd_010", 2, 20.0)], now - timedelta(days=2)),
            ("INV-20261128-0001", "cst_002", "CASH", [("prd_005", 1, 195.0), ("prd_017", 2, 48.0)], now - timedelta(days=1)),
            ("INV-20261128-0002", None,       "UPI",  [("prd_018", 1, 12.0), ("prd_008", 1, 55.0)], now - timedelta(days=1)),
            ("INV-20261129-0001", "cst_003", "CREDIT",[("prd_011", 3, 35.0), ("prd_014", 2, 60.0)], now - timedelta(hours=4)),
            ("INV-20261129-0002", None,       "CASH", [("prd_019", 1, 70.0), ("prd_016", 2, 22.0)], now - timedelta(hours=2)),
        ]
        for inv_no, cust_id, pmt, items, created_at in sales_data:
            subtotal = sum(qty * price for _, qty, price in items)
            grand_total = round(subtotal, 2)
            sale = Sale(
                id=gen_id(), store_id="str_001", invoice_number=inv_no,
                customer_id=cust_id, cashier_id="usr_cash_001",
                subtotal=subtotal, discount_amount=0, tax_amount=0,
                grand_total=grand_total, payment_method=pmt,
                payment_status="CREDIT" if pmt == "CREDIT" else "PAID",
                created_at=created_at
            )
            db.add(sale)
            db.flush()
            for prod_id, qty, price in items:
                prod = db.query(Product).filter(Product.id == prod_id).first()
                db.add(SaleItem(
                    sale_id=sale.id, product_id=prod_id,
                    product_name=prod.name, tamil_name=prod.tamil_name,
                    quantity=qty, unit=prod.base_unit, unit_price=price,
                    purchase_cost_snapshot=prod.purchase_price, line_total=qty * price
                ))
                db.add(StockMovement(
                    product_id=prod_id, movement_type="SALE",
                    quantity=-qty, unit_cost=prod.purchase_price, reference_id=inv_no
                ))

        db.commit()
        print("✅ 6 sample sales created")

    # -------------------------------------------------------------------------
    # 9. EXPENSES
    # -------------------------------------------------------------------------
    if db.query(Expense).count() == 0:
        expenses = [
            ("Rent", 15000.0, "BANK", "Landlord Murugesan", now - timedelta(days=1)),
            ("Electricity", 4200.0, "UPI", "TNEB", now - timedelta(days=2)),
            ("Staff Salary", 22000.0, "CASH", "Ramesh & Suresh", now - timedelta(days=5)),
            ("Packing Materials", 850.0, "CASH", "Local Shop", now - timedelta(hours=6)),
            ("Internet & Phone", 1200.0, "UPI", "BSNL", now - timedelta(days=3)),
        ]
        for cat, amt, pmt, recip, dt in expenses:
            db.add(Expense(
                store_id="str_001", category_name=cat, amount=amt,
                payment_method=pmt, recipient=recip, created_at=dt
            ))
        db.commit()
        print("✅ 5 expense records created")

    # -------------------------------------------------------------------------
    # 10. NOTIFICATIONS
    # -------------------------------------------------------------------------
    if db.query(Notification).count() == 0:
        notifs = [
            ("LOW_STOCK", "Low Stock Alert", "Groundnut Oil 5L stock is below reorder level (12 units left)."),
            ("LOW_STOCK", "Low Stock Alert", "Basmati Rice 1kg has only 40 units — reorder soon."),
            ("EXPIRY", "Expiry Warning", "3 batches of dairy products expire within 7 days."),
            ("SUPPLIER_DUE", "Supplier Payment Due", "Gupta Kirana Wholesale — ₹8,125 outstanding since 3 days."),
            ("CUSTOMER_DUE", "Customer Credit Alert", "Priya Lakshmi — ₹3,200 credit outstanding for 15+ days."),
        ]
        for ntype, title, msg in notifs:
            db.add(Notification(type=ntype, title=title, message=msg))
        db.commit()
        print("✅ 5 notifications created")

    print("\n" + "="*55)
    print("🎉  GROCERY ERP SEED COMPLETE")
    print("="*55)
    print("Login Credentials:")
    print("  Owner   → username: owner    | password: Owner@2024")
    print("  Cashier → username: cashier  | password: Cash@2024")
    print(f"\n  Products: {db.query(Product).count()}")
    print(f"  Customers: {db.query(Customer).count()}")
    print(f"  Suppliers: {db.query(Supplier).count()}")
    print(f"  Sales: {db.query(Sale).count()}")
    print("="*55)

if __name__ == "__main__":
    run()
    db.close()
