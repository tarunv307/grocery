import uuid
import requests

BASE_URL = "http://127.0.0.1:8001"


def test_health():
    r = requests.get(f"{BASE_URL}/api/health", timeout=10)
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "healthy"
    assert data["sarvam_configured"] is True


def test_login_owner():
    r = requests.post(
        f"{BASE_URL}/api/v1/auth/login",
        json={"username": "owner", "password": "Owner@2024"},
        timeout=10,
    )
    assert r.status_code == 200
    data = r.json()
    assert "access_token" in data
    assert data["user"]["role"] == "OWNER"


def test_dashboard_and_products():
    r_sum = requests.get(f"{BASE_URL}/api/v1/dashboard/summary", timeout=10)
    assert r_sum.status_code == 200
    summary = r_sum.json()
    assert summary["total_products"] >= 20

    r_prods = requests.get(f"{BASE_URL}/api/v1/products", timeout=10)
    assert r_prods.status_code == 200
    prods = r_prods.json()
    assert len(prods) >= 20


def test_pos_sale_decrements_stock_and_generates_pdf():
    r_prods = requests.get(f"{BASE_URL}/api/v1/products", timeout=10)
    prod = next(p for p in r_prods.json() if p["current_stock"] >= 5)
    initial_stock = prod["current_stock"]

    idem = f"pytest_{uuid.uuid4().hex[:8]}"
    r_sale = requests.post(
        f"{BASE_URL}/api/v1/sales",
        json={
            "idempotency_key": idem,
            "payment_method": "UPI",
            "discount_amount": 0,
            "paid_amount": prod["selling_price"],
            "items": [
                {
                    "product_id": prod["id"],
                    "quantity": 1,
                    "unit_price": prod["selling_price"],
                }
            ],
        },
        timeout=15,
    )
    assert r_sale.status_code == 200
    sale = r_sale.json()
    assert sale["invoice_number"].startswith("INV-")

    # Verify stock decremented
    r_prods_after = requests.get(f"{BASE_URL}/api/v1/products", timeout=10)
    prod_after = next(p for p in r_prods_after.json() if p["id"] == prod["id"])
    assert prod_after["current_stock"] == initial_stock - 1

    # Verify PDF invoice endpoint
    r_pdf = requests.get(f"{BASE_URL}/api/v1/sales/{sale['id']}/invoice-pdf", timeout=10)
    assert r_pdf.status_code == 200
    assert r_pdf.headers["content-type"] == "application/pdf"
    assert r_pdf.content.startswith(b"%PDF")
