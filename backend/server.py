from fastapi import FastAPI, APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ─── Helpers ───
def now_iso():
    return datetime.now(timezone.utc).isoformat()

def gen_id():
    return uuid.uuid4().hex[:12]

# ─── Pydantic Models ───
class ProductCreate(BaseModel):
    name: str
    price: float
    barcode: Optional[str] = None
    sku: Optional[str] = None
    category: Optional[str] = None
    stock: int = 0
    min_stock: Optional[int] = None
    note: Optional[str] = None

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    price: Optional[float] = None
    barcode: Optional[str] = None
    sku: Optional[str] = None
    category: Optional[str] = None
    stock: Optional[int] = None
    min_stock: Optional[int] = None
    note: Optional[str] = None
    active: Optional[bool] = None

class StockAdjustment(BaseModel):
    quantity: int
    type: str  # incoming, correction
    note: Optional[str] = None

class SaleItemInput(BaseModel):
    product_id: str
    quantity: int

class SaleCreate(BaseModel):
    items: List[SaleItemInput]
    payment_method: str  # cash, card, unpaid
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    note: Optional[str] = None
    due_date: Optional[str] = None

class DebtCreate(BaseModel):
    customer_name: str
    amount: float
    phone: Optional[str] = None
    note: Optional[str] = None
    due_date: Optional[str] = None
    reminder_enabled: bool = False

class DebtUpdate(BaseModel):
    customer_name: Optional[str] = None
    phone: Optional[str] = None
    note: Optional[str] = None
    due_date: Optional[str] = None
    reminder_enabled: Optional[bool] = None

class PaymentCreate(BaseModel):
    amount: float
    note: Optional[str] = None

class InventoryCountItem(BaseModel):
    product_id: str
    actual_stock: int
    note: Optional[str] = None

# ─── Product Routes ───
@api_router.get("/products")
async def list_products(active_only: bool = True):
    query = {"active": True} if active_only else {}
    products = await db.products.find(query, {"_id": 0}).sort("name", 1).to_list(1000)
    return products

@api_router.get("/products/{product_id}")
async def get_product(product_id: str):
    product = await db.products.find_one({"product_id": product_id}, {"_id": 0})
    if not product:
        raise HTTPException(404, "Produkt nicht gefunden")
    return product

@api_router.post("/products")
async def create_product(data: ProductCreate):
    product = {
        "product_id": f"prod_{gen_id()}",
        "name": data.name,
        "price": data.price,
        "barcode": data.barcode,
        "sku": data.sku,
        "category": data.category,
        "stock": data.stock,
        "min_stock": data.min_stock,
        "note": data.note,
        "active": True,
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    await db.products.insert_one(product)
    product.pop("_id", None)
    return product

@api_router.put("/products/{product_id}")
async def update_product(product_id: str, data: ProductUpdate):
    update_data = {k: v for k, v in data.dict().items() if v is not None}
    update_data["updated_at"] = now_iso()
    result = await db.products.update_one({"product_id": product_id}, {"$set": update_data})
    if result.matched_count == 0:
        raise HTTPException(404, "Produkt nicht gefunden")
    product = await db.products.find_one({"product_id": product_id}, {"_id": 0})
    return product

@api_router.delete("/products/{product_id}")
async def archive_product(product_id: str):
    result = await db.products.update_one(
        {"product_id": product_id},
        {"$set": {"active": False, "updated_at": now_iso()}}
    )
    if result.matched_count == 0:
        raise HTTPException(404, "Produkt nicht gefunden")
    return {"status": "archived"}

@api_router.post("/products/{product_id}/stock")
async def adjust_stock(product_id: str, data: StockAdjustment):
    product = await db.products.find_one({"product_id": product_id}, {"_id": 0})
    if not product:
        raise HTTPException(404, "Produkt nicht gefunden")
    old_stock = product.get("stock", 0)
    if data.type == "incoming":
        new_stock = old_stock + data.quantity
    elif data.type == "correction":
        new_stock = data.quantity
    else:
        raise HTTPException(400, "Ungültiger Typ: incoming oder correction")
    await db.products.update_one(
        {"product_id": product_id},
        {"$set": {"stock": new_stock, "updated_at": now_iso()}}
    )
    movement = {
        "movement_id": f"mov_{gen_id()}",
        "product_id": product_id,
        "type": data.type,
        "quantity_change": new_stock - old_stock,
        "previous_stock": old_stock,
        "new_stock": new_stock,
        "note": data.note,
        "created_at": now_iso(),
    }
    await db.inventory_movements.insert_one(movement)
    return {"product_id": product_id, "old_stock": old_stock, "new_stock": new_stock}

# ─── Sale Routes ───
@api_router.post("/sales")
async def create_sale(data: SaleCreate):
    items = []
    total = 0.0
    for item_input in data.items:
        product = await db.products.find_one({"product_id": item_input.product_id}, {"_id": 0})
        if not product:
            raise HTTPException(404, f"Produkt {item_input.product_id} nicht gefunden")
        item_total = round(product["price"] * item_input.quantity, 2)
        items.append({
            "product_id": item_input.product_id,
            "name": product["name"],
            "price": product["price"],
            "quantity": item_input.quantity,
            "total": item_total,
        })
        total += item_total
        old_stock = product.get("stock", 0)
        new_stock = max(0, old_stock - item_input.quantity)
        await db.products.update_one(
            {"product_id": item_input.product_id},
            {"$set": {"stock": new_stock, "updated_at": now_iso()}}
        )
        await db.inventory_movements.insert_one({
            "movement_id": f"mov_{gen_id()}",
            "product_id": item_input.product_id,
            "type": "sale",
            "quantity_change": -(item_input.quantity),
            "previous_stock": old_stock,
            "new_stock": new_stock,
            "created_at": now_iso(),
        })

    sale = {
        "sale_id": f"sale_{gen_id()}",
        "items": items,
        "total": round(total, 2),
        "payment_method": data.payment_method,
        "status": "completed",
        "debt_id": None,
        "created_at": now_iso(),
    }

    if data.payment_method == "unpaid":
        debt = {
            "debt_id": f"debt_{gen_id()}",
            "customer_name": data.customer_name or "Unbekannt",
            "phone": data.customer_phone,
            "original_amount": round(total, 2),
            "remaining_amount": round(total, 2),
            "note": data.note,
            "due_date": data.due_date,
            "reminder_enabled": False,
            "sale_id": sale["sale_id"],
            "status": "open",
            "payments": [],
            "created_at": now_iso(),
            "updated_at": now_iso(),
        }
        await db.debts.insert_one(debt)
        debt.pop("_id", None)
        sale["debt_id"] = debt["debt_id"]

    await db.sales.insert_one(sale)
    sale.pop("_id", None)
    return sale

@api_router.get("/sales")
async def list_sales(limit: int = 50, date: Optional[str] = None):
    query = {}
    if date:
        query["created_at"] = {"$regex": f"^{date}"}
    sales = await db.sales.find(query, {"_id": 0}).sort("created_at", -1).to_list(limit)
    return sales

@api_router.get("/sales/last")
async def get_last_sale():
    sales = await db.sales.find({"status": "completed"}, {"_id": 0}).sort("created_at", -1).to_list(1)
    if not sales:
        return None
    return sales[0]

@api_router.put("/sales/{sale_id}/void")
async def void_sale(sale_id: str):
    sale = await db.sales.find_one({"sale_id": sale_id}, {"_id": 0})
    if not sale:
        raise HTTPException(404, "Verkauf nicht gefunden")
    if sale["status"] != "completed":
        raise HTTPException(400, "Nur abgeschlossene Verkäufe können storniert werden")
    for item in sale["items"]:
        product = await db.products.find_one({"product_id": item["product_id"]}, {"_id": 0})
        old_stock = product.get("stock", 0) if product else 0
        await db.products.update_one(
            {"product_id": item["product_id"]},
            {"$inc": {"stock": item["quantity"]}}
        )
        await db.inventory_movements.insert_one({
            "movement_id": f"mov_{gen_id()}",
            "product_id": item["product_id"],
            "type": "void",
            "quantity_change": item["quantity"],
            "previous_stock": old_stock,
            "new_stock": old_stock + item["quantity"],
            "created_at": now_iso(),
        })
    await db.sales.update_one({"sale_id": sale_id}, {"$set": {"status": "voided"}})
    if sale.get("debt_id"):
        await db.debts.update_one(
            {"debt_id": sale["debt_id"]},
            {"$set": {"status": "paid", "remaining_amount": 0, "updated_at": now_iso()}}
        )
    return {"status": "voided"}

@api_router.post("/sales/{sale_id}/return")
async def return_sale(sale_id: str):
    sale = await db.sales.find_one({"sale_id": sale_id}, {"_id": 0})
    if not sale:
        raise HTTPException(404, "Verkauf nicht gefunden")
    if sale["status"] != "completed":
        raise HTTPException(400, "Nur abgeschlossene Verkäufe können retourniert werden")
    for item in sale["items"]:
        product = await db.products.find_one({"product_id": item["product_id"]}, {"_id": 0})
        old_stock = product.get("stock", 0) if product else 0
        await db.products.update_one(
            {"product_id": item["product_id"]},
            {"$inc": {"stock": item["quantity"]}}
        )
        await db.inventory_movements.insert_one({
            "movement_id": f"mov_{gen_id()}",
            "product_id": item["product_id"],
            "type": "return",
            "quantity_change": item["quantity"],
            "previous_stock": old_stock,
            "new_stock": old_stock + item["quantity"],
            "created_at": now_iso(),
        })
    await db.sales.update_one({"sale_id": sale_id}, {"$set": {"status": "returned"}})
    return {"status": "returned"}

# ─── Debt Routes ───
@api_router.get("/debts")
async def list_debts(status: Optional[str] = None):
    query = {}
    if status and status != "all":
        if status == "open":
            query["status"] = {"$in": ["open", "partially_paid"]}
        elif status == "paid":
            query["status"] = "paid"
        else:
            query["status"] = status
    debts = await db.debts.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    for debt in debts:
        if debt["status"] == "paid":
            debt["display_status"] = "paid"
            continue
        if debt.get("due_date"):
            if debt["due_date"] < today:
                debt["display_status"] = "overdue"
            elif debt["due_date"] == today:
                debt["display_status"] = "due_today"
            elif debt["due_date"] <= (datetime.now(timezone.utc) + timedelta(days=3)).strftime("%Y-%m-%d"):
                debt["display_status"] = "due_soon"
            else:
                debt["display_status"] = debt["status"]
        else:
            debt["display_status"] = debt["status"]
    return debts

@api_router.get("/debts/{debt_id}")
async def get_debt(debt_id: str):
    debt = await db.debts.find_one({"debt_id": debt_id}, {"_id": 0})
    if not debt:
        raise HTTPException(404, "Schuld nicht gefunden")
    return debt

@api_router.post("/debts")
async def create_debt(data: DebtCreate):
    debt = {
        "debt_id": f"debt_{gen_id()}",
        "customer_name": data.customer_name,
        "phone": data.phone,
        "original_amount": round(data.amount, 2),
        "remaining_amount": round(data.amount, 2),
        "note": data.note,
        "due_date": data.due_date,
        "reminder_enabled": data.reminder_enabled,
        "sale_id": None,
        "status": "open",
        "payments": [],
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    await db.debts.insert_one(debt)
    debt.pop("_id", None)
    return debt

@api_router.put("/debts/{debt_id}")
async def update_debt(debt_id: str, data: DebtUpdate):
    update_data = {k: v for k, v in data.dict().items() if v is not None}
    update_data["updated_at"] = now_iso()
    result = await db.debts.update_one({"debt_id": debt_id}, {"$set": update_data})
    if result.matched_count == 0:
        raise HTTPException(404, "Schuld nicht gefunden")
    debt = await db.debts.find_one({"debt_id": debt_id}, {"_id": 0})
    return debt

@api_router.post("/debts/{debt_id}/payments")
async def add_payment(debt_id: str, data: PaymentCreate):
    debt = await db.debts.find_one({"debt_id": debt_id}, {"_id": 0})
    if not debt:
        raise HTTPException(404, "Schuld nicht gefunden")
    if data.amount <= 0:
        raise HTTPException(400, "Betrag muss positiv sein")
    if data.amount > debt["remaining_amount"] + 0.01:
        raise HTTPException(400, "Zahlung übersteigt den Restbetrag")
    payment = {
        "payment_id": f"pay_{gen_id()}",
        "amount": round(data.amount, 2),
        "note": data.note,
        "date": now_iso(),
    }
    new_remaining = round(debt["remaining_amount"] - data.amount, 2)
    new_status = "paid" if new_remaining <= 0.01 else "partially_paid"
    await db.debts.update_one(
        {"debt_id": debt_id},
        {
            "$push": {"payments": payment},
            "$set": {
                "remaining_amount": max(0, new_remaining),
                "status": new_status,
                "updated_at": now_iso(),
            }
        }
    )
    updated = await db.debts.find_one({"debt_id": debt_id}, {"_id": 0})
    return updated

# ─── Dashboard ───
@api_router.get("/dashboard")
async def get_dashboard():
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    today_sales = await db.sales.find(
        {"created_at": {"$regex": f"^{today}"}, "status": "completed"},
        {"_id": 0}
    ).to_list(10000)
    revenue_today = sum(s.get("total", 0) for s in today_sales)
    sales_count_today = len(today_sales)

    open_debts = await db.debts.find(
        {"status": {"$in": ["open", "partially_paid"]}},
        {"_id": 0}
    ).to_list(1000)
    total_open_debt = sum(d.get("remaining_amount", 0) for d in open_debts)
    overdue_debts = [d for d in open_debts if d.get("due_date") and d["due_date"] < today]
    due_today = [d for d in open_debts if d.get("due_date") and d["due_date"] == today]

    low_stock = await db.products.find(
        {"active": True, "min_stock": {"$ne": None}},
        {"_id": 0}
    ).to_list(1000)
    low_stock = [p for p in low_stock if p.get("stock", 0) <= (p.get("min_stock") or 0)]

    all_sales = await db.sales.find({"status": "completed"}, {"_id": 0}).to_list(10000)
    product_sales = {}
    for sale in all_sales:
        for item in sale.get("items", []):
            pid = item["product_id"]
            if pid not in product_sales:
                product_sales[pid] = {"product_id": pid, "name": item["name"], "total_qty": 0, "total_rev": 0}
            product_sales[pid]["total_qty"] += item["quantity"]
            product_sales[pid]["total_rev"] += item.get("total", item["price"] * item["quantity"])
    best_sellers = sorted(product_sales.values(), key=lambda x: x["total_qty"], reverse=True)[:5]

    return {
        "revenue_today": round(revenue_today, 2),
        "sales_count_today": sales_count_today,
        "total_open_debt": round(total_open_debt, 2),
        "overdue_debts_count": len(overdue_debts),
        "due_today_count": len(due_today),
        "low_stock_count": len(low_stock),
        "low_stock_products": low_stock[:5],
        "best_sellers": best_sellers,
        "overdue_debts": overdue_debts[:5],
        "due_today_debts": due_today,
    }

# ─── Inventory ───
@api_router.post("/inventory/count")
async def submit_inventory_count(items: List[InventoryCountItem]):
    results = []
    for item in items:
        product = await db.products.find_one({"product_id": item.product_id}, {"_id": 0})
        if not product:
            continue
        old_stock = product.get("stock", 0)
        diff = item.actual_stock - old_stock
        await db.products.update_one(
            {"product_id": item.product_id},
            {"$set": {"stock": item.actual_stock, "updated_at": now_iso()}}
        )
        await db.inventory_movements.insert_one({
            "movement_id": f"mov_{gen_id()}",
            "product_id": item.product_id,
            "type": "inventory_count",
            "quantity_change": diff,
            "previous_stock": old_stock,
            "new_stock": item.actual_stock,
            "note": item.note,
            "created_at": now_iso(),
        })
        results.append({
            "product_id": item.product_id,
            "name": product["name"],
            "expected": old_stock,
            "actual": item.actual_stock,
            "difference": diff,
        })
    history = {
        "inventory_id": f"inv_{gen_id()}",
        "items": results,
        "created_at": now_iso(),
    }
    await db.inventory_history.insert_one(history)
    return {"results": results, "inventory_id": history["inventory_id"]}

@api_router.get("/inventory/history")
async def get_inventory_history(limit: int = 20):
    history = await db.inventory_history.find({}, {"_id": 0}).sort("created_at", -1).to_list(limit)
    return history

# ─── Demo Data ───
DEMO_PRODUCTS = [
    {"name": "Kaffee", "price": 2.50, "category": "Getränke", "stock": 100, "min_stock": 20},
    {"name": "Espresso", "price": 2.00, "category": "Getränke", "stock": 80, "min_stock": 15},
    {"name": "Cappuccino", "price": 3.50, "category": "Getränke", "stock": 60, "min_stock": 15},
    {"name": "Latte Macchiato", "price": 3.80, "category": "Getränke", "stock": 50, "min_stock": 10},
    {"name": "Cola", "price": 2.50, "category": "Getränke", "stock": 48, "min_stock": 20},
    {"name": "Wasser", "price": 1.50, "category": "Getränke", "stock": 120, "min_stock": 30},
    {"name": "Orangensaft", "price": 2.80, "category": "Getränke", "stock": 40, "min_stock": 10},
    {"name": "Bier", "price": 3.50, "category": "Getränke", "stock": 60, "min_stock": 15},
    {"name": "Brezel", "price": 1.80, "category": "Snacks", "stock": 30, "min_stock": 10},
    {"name": "Bratwurst", "price": 3.50, "category": "Essen", "stock": 25, "min_stock": 8},
    {"name": "Currywurst", "price": 4.00, "category": "Essen", "stock": 20, "min_stock": 8},
    {"name": "Pommes", "price": 3.00, "category": "Essen", "stock": 40, "min_stock": 10},
    {"name": "Brötchen", "price": 1.20, "category": "Snacks", "stock": 50, "min_stock": 15},
    {"name": "Kuchen", "price": 3.00, "category": "Snacks", "stock": 15, "min_stock": 5},
    {"name": "Sandwich", "price": 4.50, "category": "Essen", "stock": 20, "min_stock": 5},
    {"name": "Eis", "price": 2.00, "category": "Snacks", "stock": 35, "min_stock": 10},
]

@api_router.post("/demo-data/load")
async def load_demo_data():
    count = await db.products.count_documents({})
    if count > 0:
        raise HTTPException(400, "Daten bereits vorhanden. Bitte zuerst löschen.")
    products = []
    for dp in DEMO_PRODUCTS:
        product = {
            "product_id": f"prod_{gen_id()}",
            "name": dp["name"],
            "price": dp["price"],
            "barcode": None,
            "sku": None,
            "category": dp["category"],
            "stock": dp["stock"],
            "min_stock": dp["min_stock"],
            "note": None,
            "active": True,
            "created_at": now_iso(),
            "updated_at": now_iso(),
        }
        products.append(product)
    await db.products.insert_many(products)

    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    demo_debts = [
        {
            "customer_name": "Max Müller",
            "original_amount": 15.50,
            "remaining_amount": 15.50,
            "phone": "+49 170 1234567",
            "due_date": (datetime.now(timezone.utc) + timedelta(days=7)).strftime("%Y-%m-%d"),
            "status": "open",
            "payments": [],
        },
        {
            "customer_name": "Anna Schmidt",
            "original_amount": 8.00,
            "remaining_amount": 3.00,
            "phone": "+49 171 9876543",
            "due_date": (datetime.now(timezone.utc) - timedelta(days=2)).strftime("%Y-%m-%d"),
            "status": "partially_paid",
            "payments": [{"payment_id": f"pay_{gen_id()}", "amount": 5.00, "note": "Teilzahlung", "date": now_iso()}],
        },
        {
            "customer_name": "Thomas Weber",
            "original_amount": 22.00,
            "remaining_amount": 22.00,
            "due_date": today_str,
            "status": "open",
            "payments": [],
        },
    ]
    debts = []
    for dd in demo_debts:
        debt = {
            "debt_id": f"debt_{gen_id()}",
            "customer_name": dd["customer_name"],
            "phone": dd.get("phone"),
            "original_amount": dd["original_amount"],
            "remaining_amount": dd["remaining_amount"],
            "note": None,
            "due_date": dd.get("due_date"),
            "reminder_enabled": False,
            "sale_id": None,
            "status": dd["status"],
            "payments": dd.get("payments", []),
            "created_at": now_iso(),
            "updated_at": now_iso(),
        }
        debts.append(debt)
    await db.debts.insert_many(debts)

    demo_sales = []
    for i in range(5):
        p = products[i % len(products)]
        sale = {
            "sale_id": f"sale_{gen_id()}",
            "items": [{"product_id": p["product_id"], "name": p["name"], "price": p["price"], "quantity": 2, "total": round(p["price"] * 2, 2)}],
            "total": round(p["price"] * 2, 2),
            "payment_method": "cash",
            "status": "completed",
            "debt_id": None,
            "created_at": now_iso(),
        }
        demo_sales.append(sale)
    await db.sales.insert_many(demo_sales)
    return {"message": "Demo-Daten geladen", "products": len(products), "debts": len(debts), "sales": len(demo_sales)}

@api_router.delete("/demo-data")
async def delete_all_data():
    await db.products.delete_many({})
    await db.sales.delete_many({})
    await db.debts.delete_many({})
    await db.inventory_movements.delete_many({})
    await db.inventory_history.delete_many({})
    return {"message": "Alle Daten gelöscht"}

# ─── Auth (Google OAuth - prepared for future) ───
@api_router.post("/auth/session")
async def exchange_session(request: Request):
    body = await request.json()
    session_id = body.get("session_id")
    if not session_id:
        raise HTTPException(400, "session_id erforderlich")
    import requests as req
    resp = req.get(
        "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
        headers={"X-Session-ID": session_id}
    )
    if resp.status_code != 200:
        raise HTTPException(401, "Ungültige Sitzung")
    user_data = resp.json()
    session_token = user_data.get("session_token", f"sess_{gen_id()}")
    existing = await db.users.find_one({"email": user_data["email"]}, {"_id": 0})
    if existing:
        await db.users.update_one(
            {"email": user_data["email"]},
            {"$set": {"name": user_data["name"], "picture": user_data.get("picture"), "updated_at": now_iso()}}
        )
        user_id = existing["user_id"]
    else:
        user_id = f"user_{gen_id()}"
        await db.users.insert_one({
            "user_id": user_id,
            "email": user_data["email"],
            "name": user_data["name"],
            "picture": user_data.get("picture"),
            "created_at": now_iso(),
            "updated_at": now_iso(),
        })
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
        "created_at": now_iso(),
    })
    return JSONResponse(content={"status": "ok", "user_id": user_id, "session_token": session_token})

@api_router.get("/auth/me")
async def get_current_user(request: Request):
    token = request.cookies.get("session_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(401, "Nicht authentifiziert")
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        raise HTTPException(401, "Sitzung ungültig")
    expires_at = session["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(401, "Sitzung abgelaufen")
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(404, "Benutzer nicht gefunden")
    return user

@api_router.post("/auth/logout")
async def logout(request: Request):
    token = request.cookies.get("session_token")
    if token:
        await db.user_sessions.delete_one({"session_token": token})
    return {"status": "logged_out"}

# ─── Health ───
@api_router.get("/health")
async def health():
    return {"status": "ok", "timestamp": now_iso()}

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
