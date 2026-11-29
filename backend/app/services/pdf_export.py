import io
from typing import Dict, Any, List
from reportlab.lib.pagesizes import letter, A4
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors

from app.core.config import settings

def generate_invoice_pdf(sale_data: Dict[str, Any]) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36)
    elements = []
    styles = getSampleStyleSheet()

    # Header
    title_style = ParagraphStyle(
        'StoreTitle',
        parent=styles['Heading1'],
        fontSize=20,
        leading=24,
        textColor=colors.HexColor('#15803d'),
        alignment=1 # Center
    )
    elements.append(Paragraph(settings.DEFAULT_STORE_NAME, title_style))
    
    sub_style = ParagraphStyle('SubHeader', parent=styles['Normal'], fontSize=9, leading=12, alignment=1, textColor=colors.HexColor('#475569'))
    elements.append(Paragraph(f"{settings.DEFAULT_STORE_ADDRESS} | GSTIN: {settings.DEFAULT_STORE_GSTIN}", sub_style))
    elements.append(Spacer(1, 15))

    # Meta Info (Invoice No, Date, Customer)
    meta_data = [
        [f"Invoice No: {sale_data.get('invoice_number', 'N/A')}", f"Date: {sale_data.get('created_at', 'Today')[:10]}"],
        [f"Customer: {sale_data.get('customer_name') or 'Walk-in Customer'}", f"Payment Mode: {sale_data.get('payment_method', 'CASH')}"]
    ]
    meta_table = Table(meta_data, colWidths=[260, 260])
    meta_table.setStyle(TableStyle([
        ('FONTNAME', (0,0), (-1,-1), 'Helvetica-Bold'),
        ('FONTSIZE', (0,0), (-1,-1), 10),
        ('TEXTCOLOR', (0,0), (-1,-1), colors.HexColor('#1e293b')),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
    ]))
    elements.append(meta_table)
    elements.append(Spacer(1, 15))

    # Item Table
    headers = ["Item Name", "Qty", "Rate (₹)", "GST", "Total (₹)"]
    rows = [headers]
    for it in sale_data.get('items', []):
        rows.append([
            it.get('product_name', 'Item'),
            f"{it.get('quantity', 1)} {it.get('unit', '')}",
            f"{it.get('unit_price', 0.0):.2f}",
            f"{it.get('gst_rate', 0)}%",
            f"{it.get('line_total', 0.0):.2f}"
        ])

    items_table = Table(rows, colWidths=[200, 70, 80, 70, 100])
    items_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#f1f5f9')),
        ('TEXTCOLOR', (0,0), (-1,0), colors.HexColor('#0f172a')),
        ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
        ('FONTSIZE', (0,0), (-1,-1), 9),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ('TOPPADDING', (0,0), (-1,-1), 6),
        ('ALIGN', (1,0), (-1,-1), 'CENTER'),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#cbd5e1')),
    ]))
    elements.append(items_table)
    elements.append(Spacer(1, 15))

    # Summary
    summary_data = [
        ["Subtotal:", f"₹ {sale_data.get('subtotal', 0.0):,.2f}"],
        ["Tax Amount:", f"₹ {sale_data.get('tax_amount', 0.0):,.2f}"],
        ["Discount:", f"- ₹ {sale_data.get('discount_amount', 0.0):,.2f}"],
        ["Grand Total:", f"₹ {sale_data.get('grand_total', 0.0):,.2f}"],
    ]
    summary_table = Table(summary_data, colWidths=[420, 100])
    summary_table.setStyle(TableStyle([
        ('ALIGN', (0,0), (-1,-1), 'RIGHT'),
        ('FONTNAME', (0,-1), (-1,-1), 'Helvetica-Bold'),
        ('FONTSIZE', (0,0), (-1,-1), 10),
        ('FONTSIZE', (0,-1), (-1,-1), 12),
        ('TEXTCOLOR', (0,-1), (-1,-1), colors.HexColor('#15803d')),
        ('TOPPADDING', (0,0), (-1,-1), 3),
        ('BOTTOMPADDING', (0,0), (-1,-1), 3),
    ]))
    elements.append(summary_table)
    elements.append(Spacer(1, 25))

    # Footer
    footer_text = Paragraph("Thank you for shopping with Anna Kirana! Visit Again.<br/>This is a computer-generated tax invoice.", sub_style)
    elements.append(footer_text)

    doc.build(elements)
    buffer.seek(0)
    return buffer.getvalue()


def generate_reports_pdf(summary: Dict[str, Any]) -> bytes:
    """Generates a clean business summary PDF (sales, profit, expenses, balances)."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36)
    elements = []
    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        'ReportTitle',
        parent=styles['Heading1'],
        fontSize=18,
        leading=22,
        textColor=colors.HexColor('#15803d'),
        alignment=1,
    )
    sub_style = ParagraphStyle('Sub', parent=styles['Normal'], fontSize=9, leading=12, alignment=1, textColor=colors.HexColor('#475569'))
    elements.append(Paragraph(f"{settings.DEFAULT_STORE_NAME} — Financial Summary Report", title_style))
    elements.append(Paragraph(f"{settings.DEFAULT_STORE_ADDRESS} | GSTIN: {settings.DEFAULT_STORE_GSTIN}", sub_style))
    elements.append(Spacer(1, 18))

    rows = [
        ["Metric", "Amount / Count"],
        ["Today's Sales", f"INR {summary.get('today_sales', 0.0):,.2f}"],
        ["Yesterday's Sales", f"INR {summary.get('yesterday_sales', 0.0):,.2f}"],
        ["Monthly Sales", f"INR {summary.get('monthly_sales', 0.0):,.2f}"],
        ["Estimated Gross Profit", f"INR {summary.get('gross_profit', 0.0):,.2f}"],
        ["Monthly Expenses", f"INR {summary.get('total_expenses', 0.0):,.2f}"],
        ["Estimated Net Profit", f"INR {summary.get('net_profit', 0.0):,.2f}"],
        ["Monthly Purchases", f"INR {summary.get('total_purchases', 0.0):,.2f}"],
        ["Customer Outstanding (Udhaar)", f"INR {summary.get('customer_outstanding', 0.0):,.2f}"],
        ["Supplier Payable", f"INR {summary.get('supplier_payable', 0.0):,.2f}"],
        ["Total Stock Valuation", f"INR {summary.get('total_stock_valuation', 0.0):,.2f}"],
        ["Total Products / Low Stock", f"{summary.get('total_products', 0)} / {summary.get('low_stock_products', 0)}"],
    ]

    table = Table(rows, colWidths=[300, 220])
    table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#15803d')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 10),
        ('TOPPADDING', (0, 0), (-1, -1), 7),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 7),
        ('ALIGN', (1, 1), (1, -1), 'RIGHT'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
    ]))
    elements.append(table)
    elements.append(Spacer(1, 20))
    elements.append(Paragraph("Generated from live PostgreSQL / SQLite ERP ledger.", sub_style))

    doc.build(elements)
    buffer.seek(0)
    return buffer.getvalue()
