# Grocery ERP — API Reference

Base URL: `http://127.0.0.1:8001`  
Interactive Swagger UI: `http://127.0.0.1:8001/docs`

## Health & Auth
- `GET /api/health` — Service, database, and Sarvam configuration status.
- `POST /api/v1/auth/login` — Authenticate with `{ username, password }` (Argon2id verified) and receive JWT `access_token`, `refresh_token`, and `user`.

## Dashboard & Reports
- `GET /api/v1/dashboard/summary` — Live KPIs (today/yesterday/monthly sales, estimated profit, expenses, purchases, collections, outstanding/payable, stock valuation).
- `GET /api/v1/dashboard/sales-chart?days=7` — Daily sales and order counts.
- `GET /api/v1/reports/pdf` — Downloadable A4 PDF financial summary report (`application/pdf`).

## Products, Categories & Inventory
- `GET /api/v1/categories` — List all product categories.
- `POST /api/v1/categories` — Create a category.
- `GET /api/v1/products?search=&category_id=&low_stock_only=` — Search/filter products.
- `POST /api/v1/products` — Create a product.
- `GET /api/v1/products/barcode/{code}` — Lookup product by barcode.
- `PUT /api/v1/products/{id}` — Update product fields.
- `GET /api/v1/inventory/stock` — Live stock levels, valuation, and status (`IN_STOCK` / `LOW_STOCK` / `OUT_OF_STOCK`).
- `GET /api/v1/inventory/movements?limit=50` — Stock movement ledger.
- `POST /api/v1/inventory/adjustments` — Adjust stock (`ADD`, `SUBTRACT`, `WASTAGE`).

## Sales & POS
- `POST /api/v1/sales` — Create an idempotent POS sale (validates/decrements stock, calculates GST, updates Udhaar ledger).
- `GET /api/v1/sales?limit=30` — List recent sales.
- `GET /api/v1/sales/{id}/invoice-pdf` — Download GST invoice PDF (`application/pdf`).

## Purchases, Suppliers & Customers
- `GET /api/v1/suppliers` — List suppliers.
- `POST /api/v1/suppliers` — Create supplier.
- `GET /api/v1/purchases?limit=30` — List purchases.
- `POST /api/v1/purchases` — Record purchase and increment stock.
- `GET /api/v1/customers` — List customers.
- `POST /api/v1/customers` — Create customer.
- `POST /api/v1/customers/{id}/payments` — Record customer Udhaar payment.
- `GET /api/v1/customers/{id}/ledger` — Fetch customer credit/debit ledger.

## Expenses & Cash Management
- `GET /api/v1/expenses?limit=50` — List store expenses.
- `POST /api/v1/expenses` — Record expense (deducts from open cash shift if `CASH`).
- `GET /api/v1/cash/shift` — Current open shift or `{"status": "CLOSED"}`.
- `POST /api/v1/cash/shift/open` — Open register shift with `opening_cash`.
- `POST /api/v1/cash/shift/close` — Close shift with `actual_closing_cash` and compute variance.

## Voice AI & OCR
- `POST /api/v1/ai/voice_turn` — Multipart audio + `session_id` + `ui_lang`; runs Sarvam ASR → Gemini Flash (8 tools) → Sarvam TTS.
- `POST /api/v1/ai/chat` — Text chat equivalent `{ message, session_id, ui_lang }`.
- `POST /api/v1/ai/confirm` — Confirm or cancel a staged destructive/credit action (`{ answer, payload }`).
- `POST /api/v1/ai/ocr_import` — Multipart image/PDF bill extraction.

## System & Audit
- `GET /api/v1/audit-logs?limit=50` — Audit trail.
- `GET /api/v1/notifications` — Active store & low-stock alerts.
