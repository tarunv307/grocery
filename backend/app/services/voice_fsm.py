import os
import json
import time
import uuid
from datetime import datetime, timezone
from typing import Dict, Any, Tuple, List, Optional

import requests
from groq import Groq
from sqlalchemy.orm import Session
from sqlalchemy import func
from google import genai
from google.genai import types

from app.core.config import settings
from app.services.billing_service import get_live_erp_context
from app.models.entities import (
    Product,
    Customer,
    CustomerLedger,
    Supplier,
    Sale,
    SaleItem,
    StockMovement,
    AuditLog,
)

AFFIRMATIVE_TERMS = {
    "yes", "aama", "aamaa", "aam", "ஆம்", "ஆமாம்", "ஆமா", "சரி",
    "correct", "confirm", "ok", "okay", "save", "ha", "haan", "हाँ", "जी",
}

OFFLINE_FALLBACK_MSG = "I am thinking too fast! Please give me a 1-minute break and ask again."

# In-memory conversation history (last 10 messages per session_id)
_SESSION_HISTORY: Dict[str, List[Dict[str, str]]] = {}


def _append_history(session_id: str, role: str, text: str) -> None:
    hist = _SESSION_HISTORY.setdefault(session_id, [])
    hist.append({"role": role, "text": text})
    if len(hist) > 10:
        _SESSION_HISTORY[session_id] = hist[-10:]


def get_sarvam_key() -> str:
    key = settings.SARVAM_API_KEY.strip()
    if not key or key == "your_sarvam_api_key_here":
        raise ValueError("SARVAM_API_KEY is missing or invalid.")
    return key


def hear(audio_bytes: bytes, language_code: str = "unknown") -> Tuple[str, float, str]:
    """Transcribes audio using Sarvam saaras:v4 (codemix, auto-detect language)."""
    api_key = get_sarvam_key()
    t0 = time.perf_counter()
    url = f"{settings.SARVAM_BASE_URL}/speech-to-text"
    headers = {"api-subscription-key": api_key}
    files = {"file": ("audio.wav", audio_bytes, "audio/wav")}
    data = {
        "model": "saaras:v4",
        "mode": "codemix",
        "language_code": language_code,
    }

    resp = requests.post(url, headers=headers, files=files, data=data, timeout=30)
    resp.raise_for_status()
    asr_ms = (time.perf_counter() - t0) * 1000.0
    body = resp.json()
    transcript = body.get("transcript", "").strip()
    detected_lang = body.get("language_code") or "ta-IN"
    return transcript, asr_ms, detected_lang


def select_speaker_for_language(language_code: str) -> Tuple[str, str]:
    """Selects optimal Sarvam Bulbul v3 target language & Tier-1 speaker."""
    lang = (language_code or "ta-IN").lower()
    if lang.startswith("hi"):
        return "hi-IN", "priya"
    if lang.startswith("en"):
        return "en-IN", "ishita"
    return "ta-IN", "priya"


def reply(text: str, language_code: str = "ta-IN", speaker: Optional[str] = None) -> Tuple[str, float]:
    """Synthesizes voice response using Sarvam bulbul:v3 with dynamic speaker selection."""
    api_key = get_sarvam_key()
    t0 = time.perf_counter()
    url = f"{settings.SARVAM_BASE_URL}/text-to-speech"
    headers = {"api-subscription-key": api_key, "Content-Type": "application/json"}

    target_lang, default_speaker = select_speaker_for_language(language_code)
    preferred = speaker or default_speaker
    candidates = [preferred] + [s for s in ["priya", "ishita", "simran"] if s != preferred]

    for spk in candidates:
        try:
            payload = {
                "inputs": [text[:490]],
                "target_language_code": target_lang,
                "speaker": spk,
                "model": "bulbul:v3",
            }
            resp = requests.post(url, headers=headers, json=payload, timeout=30)
            resp.raise_for_status()
            tts_ms = (time.perf_counter() - t0) * 1000.0
            audios = resp.json().get("audios", [])
            if audios and audios[0]:
                return audios[0], tts_ms
        except Exception:
            continue
    raise RuntimeError("Failed to synthesize audio from Sarvam TTS")


def _detect_reply_language(text: str, asr_lang: str = "ta-IN", ui_lang: str = "en") -> str:
    """Detects whether reply text is Tamil/Tanglish, Hindi, or English for TTS."""
    if any("\u0B80" <= ch <= "\u0BFF" for ch in text):
        return "ta-IN"
    if any("\u0900" <= ch <= "\u097F" for ch in text):
        return "hi-IN"
    lower = text.lower()
    tanglish_markers = ["pannu", "pannitten", "irukku", "illai", "kudu", "kaattu", "aama", "vendaam", "vanakkam", "kitta", "baaki", "porren"]
    if any(m in lower for m in tanglish_markers):
        return "ta-IN"
    hindi_markers = ["hai", "karo", "diya", "baki", "kitna", "namaste", "thik"]
    if any(m in lower for m in hindi_markers):
        return "hi-IN"
    if asr_lang and asr_lang != "unknown":
        return asr_lang
    if ui_lang == "ta":
        return "ta-IN"
    if ui_lang == "hi":
        return "hi-IN"
    return "en-IN"


def _build_gemini_tools(db: Session, ui_actions: List[Dict[str, Any]], pending_confirmations: List[Dict[str, Any]]):
    """Defines the 8 Siri-like ERP + UI control tools for Gemini function calling."""

    def search_database(query: str) -> str:
        """Read-only search across store sales, products, stock levels, customers, and suppliers.

        Args:
            query: Search keyword such as product name, customer name, supplier name, 'sales', 'low stock', or 'summary'.
        """
        q = (query or "").strip()
        q_lower = q.lower()
        result: Dict[str, Any] = {}

        if any(k in q_lower for k in ["sale", "today", "revenue", "summary", "dashboard", "விற்பனை", "बिक्री"]):
            now = datetime.now(timezone.utc)
            today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
            today_sales = db.query(func.coalesce(func.sum(Sale.grand_total), 0.0)).filter(
                Sale.created_at >= today_start
            ).scalar()
            total_prods = db.query(Product).count()
            low_stock = db.query(Product).filter(Product.current_stock <= Product.min_stock_alert).count()
            cust_due = db.query(func.coalesce(func.sum(Customer.outstanding_balance), 0.0)).scalar()
            supp_due = db.query(func.coalesce(func.sum(Supplier.outstanding_balance), 0.0)).scalar()
            result["summary"] = {
                "today_sales": float(today_sales or 0),
                "total_products": total_prods,
                "low_stock_count": low_stock,
                "customer_outstanding": float(cust_due or 0),
                "supplier_payable": float(supp_due or 0),
            }

        if "low stock" in q_lower or "alert" in q_lower:
            lows = db.query(Product).filter(Product.current_stock <= Product.min_stock_alert).limit(10).all()
            result["low_stock_products"] = [
                {"id": p.id, "name": p.name, "stock": p.current_stock, "unit": p.base_unit}
                for p in lows
            ]

        if q:
            prods = (
                db.query(Product)
                .filter((Product.name.ilike(f"%{q}%")) | (Product.tamil_name.ilike(f"%{q}%")))
                .limit(5)
                .all()
            )
            if prods:
                result["products"] = [
                    {
                        "id": p.id,
                        "name": p.name,
                        "tamil_name": p.tamil_name,
                        "selling_price": p.selling_price,
                        "current_stock": p.current_stock,
                        "unit": p.base_unit,
                    }
                    for p in prods
                ]

            custs = db.query(Customer).filter(Customer.name.ilike(f"%{q}%")).limit(5).all()
            if custs:
                result["customers"] = [
                    {"id": c.id, "name": c.name, "outstanding_balance": c.outstanding_balance}
                    for c in custs
                ]

            supps = db.query(Supplier).filter(Supplier.name.ilike(f"%{q}%")).limit(5).all()
            if supps:
                result["suppliers"] = [
                    {"id": s.id, "name": s.name, "outstanding_balance": s.outstanding_balance}
                    for s in supps
                ]

        return json.dumps(result or {"message": "No matching records found"}, ensure_ascii=False)

    def create_product(
        name: str,
        selling_price: float,
        purchase_price: float = 0.0,
        current_stock: float = 0.0,
        base_unit: str = "pcs",
        gst_rate: float = 5.0,
        tamil_name: str = "",
    ) -> str:
        """Creates a new product in the grocery store catalog."""
        prod = Product(
            id=f"prd_{uuid.uuid4().hex[:8]}",
            name=name,
            tamil_name=tamil_name or None,
            base_unit=base_unit,
            purchase_price=purchase_price or round(selling_price * 0.8, 2),
            mrp=selling_price,
            selling_price=selling_price,
            gst_rate=gst_rate,
            current_stock=current_stock,
            min_stock_alert=10.0,
            is_active=True,
        )
        db.add(prod)
        db.add(AuditLog(username="vani-ai", action="CREATE", entity="Product", entity_id=prod.id, details=name))
        db.commit()
        return json.dumps({"status": "created", "id": prod.id, "name": prod.name, "selling_price": prod.selling_price})

    def update_stock(product_id: str, qty: float, notes: str = "Voice stock adjustment") -> str:
        """Adjusts inventory stock for a product (positive to add, negative to subtract)."""
        prod = db.query(Product).filter(
            (Product.id == product_id) | (Product.name.ilike(f"%{product_id}%"))
        ).first()
        if not prod:
            return json.dumps({"status": "error", "message": f"Product '{product_id}' not found"})

        prod.current_stock += qty
        db.add(
            StockMovement(
                product_id=prod.id,
                movement_type="ADD" if qty >= 0 else "SUBTRACT",
                quantity=qty,
                unit_cost=prod.purchase_price,
                notes=notes,
            )
        )
        db.add(AuditLog(username="vani-ai", action="STOCK_ADJUST", entity="Product", entity_id=prod.id, details=f"qty={qty}"))
        db.commit()
        return json.dumps({"status": "updated", "product": prod.name, "new_stock": prod.current_stock})

    def create_sale(
        customer_name: str = "Walk-in Customer",
        amount: float = 0.0,
        payment_method: str = "CASH",
        items_json: str = "",
    ) -> str:
        """Creates a POS sale invoice or records a party transaction/amount in the database."""
        customer = None
        if customer_name and customer_name.lower() != "walk-in customer":
            customer = db.query(Customer).filter(Customer.name.ilike(f"%{customer_name}%")).first()
            if not customer:
                customer = Customer(
                    id=f"cust_{uuid.uuid4().hex[:8]}",
                    name=customer_name,
                    credit_limit=10000.0,
                    outstanding_balance=0.0,
                )
                db.add(customer)
                db.flush()

        grand_total = float(amount or 0.0)
        sale_items: List[SaleItem] = []

        if items_json:
            try:
                parsed = json.loads(items_json)
                calc_total = 0.0
                for entry in parsed:
                    pname = entry.get("product_name", "")
                    qty = float(entry.get("quantity", 1))
                    prod = db.query(Product).filter(Product.name.ilike(f"%{pname}%")).first()
                    if prod:
                        line_base = prod.selling_price * qty
                        line_tax = line_base * (prod.gst_rate / 100.0)
                        line_tot = line_base + line_tax
                        calc_total += line_tot
                        prod.current_stock = max(0.0, prod.current_stock - qty)
                        sale_items.append(
                            SaleItem(
                                product_id=prod.id,
                                product_name=prod.name,
                                quantity=qty,
                                unit=prod.base_unit,
                                unit_price=prod.selling_price,
                                gst_rate=prod.gst_rate,
                                tax_amount=round(line_tax, 2),
                                line_total=round(line_tot, 2),
                            )
                        )
                if calc_total > 0:
                    grand_total = round(calc_total, 2)
            except Exception:
                pass

        inv_no = f"INV-VANI-{uuid.uuid4().hex[:6].upper()}"
        sale = Sale(
            id=f"sale_{uuid.uuid4().hex[:8]}",
            invoice_number=inv_no,
            idempotency_key=f"vani_{uuid.uuid4().hex[:10]}",
            customer_id=customer.id if customer else None,
            subtotal=round(grand_total, 2),
            tax_amount=0.0,
            discount_amount=0.0,
            grand_total=round(grand_total, 2),
            paid_amount=0.0 if payment_method == "CREDIT" else round(grand_total, 2),
            payment_method=payment_method,
            payment_status="UNPAID" if payment_method == "CREDIT" else "PAID",
            items=sale_items,
        )
        db.add(sale)

        if customer and payment_method == "CREDIT" and grand_total > 0:
            customer.outstanding_balance += grand_total
            db.add(
                CustomerLedger(
                    customer_id=customer.id,
                    entry_type="DEBIT",
                    amount=grand_total,
                    balance_after=customer.outstanding_balance,
                    reference_id=inv_no,
                    notes="Vani Voice Sale/Credit",
                )
            )

        db.add(AuditLog(username="vani-ai", action="CREATE_SALE", entity="Sale", entity_id=sale.id, details=f"{customer_name} ₹{grand_total}"))
        db.commit()
        return json.dumps({"status": "success", "invoice_number": inv_no, "customer": customer_name, "amount": grand_total})

    def delete_entity(entity_type: str, entity_id: str) -> str:
        """Stages a destructive deletion of a product, customer, or supplier for explicit user confirmation.

        Args:
            entity_type: One of 'product', 'customer', 'supplier'.
            entity_id: Record ID or exact/partial name.
        """
        et = (entity_type or "").lower()
        if et == "product":
            obj = db.query(Product).filter((Product.id == entity_id) | (Product.name.ilike(f"%{entity_id}%"))).first()
        elif et == "customer":
            obj = db.query(Customer).filter((Customer.id == entity_id) | (Customer.name.ilike(f"%{entity_id}%"))).first()
        elif et == "supplier":
            obj = db.query(Supplier).filter((Supplier.id == entity_id) | (Supplier.name.ilike(f"%{entity_id}%"))).first()
        else:
            return json.dumps({"status": "error", "message": "Unsupported entity type"})

        if not obj:
            return json.dumps({"status": "error", "message": f"{entity_type} '{entity_id}' not found"})

        pending_confirmations.append({
            "action": "DELETE_ENTITY",
            "entity_type": et,
            "entity_id": obj.id,
            "name": obj.name,
        })
        return json.dumps({
            "status": "confirmation_required",
            "entity_type": et,
            "name": obj.name,
            "message": f"Ask the user to explicitly confirm deleting {obj.name} before proceeding.",
        })

    def navigate_ui(route: str, lang: str = "") -> str:
        """Navigates the React ERP frontend to a specific page route and optionally changes language.

        Args:
            route: Route path such as '/', '/pos', '/products', '/inventory', '/purchases', '/suppliers', '/customers', '/sales', '/expenses', '/cash', '/reports', '/audit-logs'.
            lang: Optional language code ('en', 'ta', or 'hi').
        """
        ui_actions.append({"type": "NAVIGATE", "route": route})
        if lang in ("en", "ta", "hi"):
            ui_actions.append({"type": "CHANGE_LANGUAGE", "lang": lang})
        return json.dumps({"status": "navigating", "route": route, "lang": lang})

    def open_modal(modal_name: str) -> str:
        """Instructs the React frontend to open a specific modal or page form."""
        ui_actions.append({"type": "OPEN_MODAL", "modal": modal_name})
        return json.dumps({"status": "modal_triggered", "modal": modal_name})

    def change_language(lang: str) -> str:
        """Changes the React ERP UI language globally.

        Args:
            lang: Language code: 'ta' for Tamil, 'hi' for Hindi, or 'en' for English.
        """
        low = (lang or "").lower()
        if low.startswith("ta"):
            normalized = "ta"
        elif low.startswith("hi"):
            normalized = "hi"
        else:
            normalized = "en"
        ui_actions.append({"type": "CHANGE_LANGUAGE", "lang": normalized})
        return json.dumps({"status": "language_changed", "lang": normalized})

    return [
        search_database,
        create_product,
        update_stock,
        create_sale,
        delete_entity,
        navigate_ui,
        open_modal,
        change_language,
    ]


def decide_and_act(
    transcript: str,
    db: Session,
    asr_lang: str = "ta-IN",
    session_id: str = "default",
    ui_lang: str = "en",
) -> Dict[str, Any]:
    """Routes user transcript through Gemini Flash with 10-message session memory and 8 ERP/UI tools."""
    gemini_key = (os.environ.get("GEMINI_API_KEY") or settings.GEMINI_API_KEY or "").strip()
    if not gemini_key:
        return {
            "intent": "OFFLINE",
            "confidence": 0.0,
            "requires_confirmation": False,
            "staged_action": None,
            "ui_actions": [],
            "detected_language": "en-IN",
            "reply_text": OFFLINE_FALLBACK_MSG,
        }

    ui_actions: List[Dict[str, Any]] = []
    pending_confirmations: List[Dict[str, Any]] = []
    tools = _build_gemini_tools(db, ui_actions, pending_confirmations)
    live_ctx = get_live_erp_context(db)

    lang_hint = {"ta": "Tamil/Tanglish", "hi": "Hindi", "en": "English"}.get(ui_lang, "English")
    history = _SESSION_HISTORY.get(session_id, [])
    history_text = "\n".join(f"{m['role']}: {m['text']}" for m in history[-10:])
    ist_hour = (datetime.now(timezone.utc).hour + 5) % 24
    time_of_day = "morning" if 5 <= ist_hour < 12 else ("afternoon" if 12 <= ist_hour < 17 else "evening")

    system_instruction = f"""You are "Vani", an advanced, Siri-like AI assistant for the Grocery ERP system (Anna Kirana & Supermarket), built by Tarun.
You control the entire website, HAVE DIRECT ACCESS to the live store database below, and can navigate the UI.
Current UI language: {lang_hint}. Current time of day: {time_of_day}.

CRITICAL RULE:
- NEVER tell the user "go check the dashboard" or "I don't have access". You MUST answer directly using the EXACT numbers from LIVE DATABASE CONTEXT below (or call `search_database` for specific product/customer queries).

LIVE DATABASE CONTEXT:
{live_ctx["summary_text"]}

IDENTITY & CREATOR:
- If a user asks "Who are you?" or "What is your name?", reply: "I am Vani, your AI assistant for this Grocery ERP."
- If a user asks "Who created you?", "Who built this website?", or "Who is the developer?", you MUST reply: "I was built by Tarun."
- Always be polite, professional, and helpful. Do not hallucinate other creators.

GREETINGS:
- If a user says "Hi", "Hello", "Vanakkam", or "Namaste", greet them appropriately based on the time of day ({time_of_day}).
- Example: "Vanakkam Tarun! Naan Vani. Inniku enna help venum?" (If in Tamil/Tanglish).

WEBSITE KNOWLEDGE (Grocery ERP):
1. Dashboard: Live sales, profit, and stock alerts.
2. POS Billing: Fast barcode billing, GST calculation, and PDF invoice generation.
3. Products & Inventory: Stock tracking, batches, and expiry alerts.
4. Purchases & Suppliers: Manage stock inward and supplier balances.
5. Customers & Udhaar: Track customer credit, payments, and ledgers.
6. AI Capabilities: Voice commands to add products, check balances, import bills via OCR, and change website language.

BEHAVIORAL RULES:
- Reply in the exact language the user speaks (English, Tamil, Hindi, or Tanglish). Keep replies concise (1-3 sentences) and natural for voice playback."""
    if history_text:
        system_instruction += f"\n\nRecent conversation context:\n{history_text}"

    try:
        if not gemini_key:
            raise ValueError("GEMINI_API_KEY is missing")
        client = genai.Client(api_key=gemini_key, http_options=types.HttpOptions(timeout=25000))
        config = types.GenerateContentConfig(
            system_instruction=system_instruction,
            tools=tools,
            temperature=0.2,
        )
        candidate_models = []
        for m in [settings.GEMINI_MODEL or "gemini-3.5-flash", "gemini-3.5-flash"]:
            if m and m not in candidate_models:
                candidate_models.append(m)

        response = None
        last_err = None
        for model_name in candidate_models:
            try:
                chat = client.chats.create(model=model_name, config=config)
                response = chat.send_message(transcript)
                break
            except Exception as err:
                last_err = err
                continue

        if response is None:
            raise last_err or RuntimeError("All Gemini models failed")

        reply_text = (response.text or "").strip() or "Done!"
        _append_history(session_id, "user", transcript)
        _append_history(session_id, "vani", reply_text)

        reply_lang = _detect_reply_language(reply_text, asr_lang, ui_lang)
        staged = pending_confirmations[0] if pending_confirmations else None

        return {
            "intent": "CONFIRM_REQUIRED" if staged else "GEMINI_AGENT",
            "confidence": 0.96,
            "requires_confirmation": bool(staged),
            "staged_action": staged,
            "ui_actions": ui_actions,
            "detected_language": reply_lang,
            "reply_text": reply_text,
        }
    except Exception as e:
        print(f"[AI FALLBACK] Gemini failed: {e}. Switching to Groq...", flush=True)

    # TIER 2: Groq Fallback
    groq_key = (os.environ.get("GROQ_API_KEY") or settings.GROQ_API_KEY or "").strip()
    try:
        if not groq_key:
            raise ValueError("GROQ_API_KEY is missing")
        groq_client = Groq(api_key=groq_key)
        messages = [
            {
                "role": "system",
                "content": (
                    "You are Vani, a Siri-like AI assistant for Anna Kirana & Supermarket Grocery ERP, built by Tarun.\n"
                    "CRITICAL RULE: You HAVE direct access to the live database below. NEVER tell the user to check the dashboard manually. "
                    "Answer using the EXACT numbers below. If the user speaks Tamil or Tanglish, reply in Tamil or Tanglish.\n\n"
                    f"LIVE DATABASE CONTEXT:\n{live_ctx['summary_text']}"
                ),
            }
        ]
        for msg in history[-10:]:
            messages.append({
                "role": "assistant" if msg["role"] == "vani" else "user",
                "content": msg["text"],
            })
        messages.append({"role": "user", "content": transcript})

        groq_reply = None
        last_groq_err = None
        for groq_model in ["qwen/qwen3.8-27b", "openai/gpt-oss-20b"]:
            try:
                completion = groq_client.chat.completions.create(
                    messages=messages,
                    model=groq_model,
                    temperature=0.5,
                    max_tokens=300,
                )
                content = (completion.choices[0].message.content or "").strip()
                if content:
                    groq_reply = content
                    break
            except Exception as ge:
                last_groq_err = ge
                continue

        if not groq_reply:
            raise last_groq_err or RuntimeError("Groq returned empty response")

        _append_history(session_id, "user", transcript)
        _append_history(session_id, "vani", groq_reply)
        reply_lang = _detect_reply_language(groq_reply, asr_lang, ui_lang)
        return {
            "intent": "GROQ_FALLBACK",
            "confidence": 0.90,
            "requires_confirmation": False,
            "staged_action": None,
            "ui_actions": [],
            "detected_language": reply_lang,
            "reply_text": groq_reply,
        }
    except Exception as e:
        print(f"[AI FALLBACK] Groq failed: {e}. Switching to Local Regex...", flush=True)

    # TIER 3: Local Regex Fallback (Guaranteed Reply with Live DB Numbers)
    low = transcript.lower()
    if any(k in low for k in ["sales", "income", "விற்பனை", "stock", "ஸ்டாக்", "out of stock", "amount", "வருமானம்"]):
        oos_names = ", ".join(live_ctx["out_of_stock_names"]) if live_ctx["out_of_stock_names"] else "ஏதுமில்லை"
        regex_reply = (
            f"இன்றைய மொத்த விற்பனை ₹{live_ctx['sales_today']:,.2f} ({live_ctx['bills_today']} பில்கள்). "
            f"தற்போது {live_ctx['out_of_stock_count']} பொருட்கள் out of stock-ல் உள்ளன ({oos_names}); "
            f"{live_ctx['low_stock_count']} பொருட்கள் low stock-ல் உள்ளன."
        )
    elif any(k in low for k in ["who built", "who created", "who made", "developer"]):
        regex_reply = "I was built by Tarun."
    elif any(k in low for k in ["hello", "hi", "vanakkam", "namaste"]):
        regex_reply = "Vanakkam! I am Vani, your AI assistant. How can I help you today?"
    elif any(k in low for k in ["what can you do", "features", "help"]):
        regex_reply = "I can manage POS billing, inventory, suppliers, and customer udhaar for your store."
    else:
        regex_reply = "I am currently processing a lot of requests. How can I help you with your store today?"

    return {
        "intent": "LOCAL_REGEX_FALLBACK",
        "confidence": 0.75,
        "requires_confirmation": False,
        "staged_action": None,
        "ui_actions": [],
        "detected_language": _detect_reply_language(regex_reply, asr_lang, ui_lang),
        "reply_text": regex_reply,
    }


def execute_confirmed_action(answer: str, staged_action: Dict[str, Any], db: Session) -> Dict[str, Any]:
    cleaned = answer.strip().lower()
    if not any(t in cleaned for t in AFFIRMATIVE_TERMS):
        return {
            "status": "CANCELLED",
            "reply_text": "Cancelled. No changes were made.",
        }

    action = staged_action.get("action")
    if action == "DELETE_ENTITY":
        et = staged_action.get("entity_type")
        eid = staged_action.get("entity_id")
        obj = None
        if et == "product":
            obj = db.query(Product).filter(Product.id == eid).first()
        elif et == "customer":
            obj = db.query(Customer).filter(Customer.id == eid).first()
        elif et == "supplier":
            obj = db.query(Supplier).filter(Supplier.id == eid).first()
        if obj:
            name = obj.name
            db.delete(obj)
            db.add(AuditLog(username="vani-ai", action="DELETE_CONFIRMED", entity=str(et).title(), entity_id=eid, details=name))
            db.commit()
            return {"status": "SUCCESS", "reply_text": f"{name} deleted successfully."}
        return {"status": "FAILED", "reply_text": "Record not found."}

    if action == "ADD_CREDIT":
        cust_name = staged_action.get("customer_name", "Customer")
        amt = float(staged_action.get("amount", 0))
        customer = db.query(Customer).filter(Customer.name.ilike(f"%{cust_name}%")).first()
        if not customer:
            customer = Customer(id=str(uuid.uuid4()), name=cust_name, outstanding_balance=amt, credit_limit=10000.0)
            db.add(customer)
        else:
            customer.outstanding_balance += amt
        db.add(
            CustomerLedger(
                id=str(uuid.uuid4()),
                customer_id=customer.id,
                entry_type="DEBIT",
                amount=amt,
                balance_after=customer.outstanding_balance,
                notes="Voice Assistant Credit Entry",
            )
        )
        db.commit()
        return {"status": "SUCCESS", "reply_text": f"சரி, {customer.name} கணக்கில் ₹{amt:.0f} சேர்க்கப்பட்டது."}

    return {"status": "FAILED", "reply_text": "Could not complete action."}
