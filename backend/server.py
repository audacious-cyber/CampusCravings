#!/usr/bin/env python3
"""CampusCravings local demo API (Python standard library + SQLite).

For a supervised hackathon demonstration on a trusted local network only.
This is not a production payment, WhatsApp, or internet-facing service.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import sys
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse, unquote

ROOT = Path(__file__).resolve().parents[1]
DB_PATH = Path(os.environ.get("CAMPUS_DB_PATH", ROOT / "backend" / "data" / "campuscravings.sqlite3"))
HOST = os.environ.get("CAMPUS_API_HOST", "0.0.0.0")
PORT = int(os.environ.get("PORT", os.environ.get("CAMPUS_API_PORT", "4000")))
PUBLIC_DEMO_MODE = os.environ.get("PUBLIC_DEMO_MODE", "false").lower() == "true"
CORS_ORIGIN = os.environ.get("CAMPUS_CORS_ORIGIN", "*")
SESSION_HOURS = 12

MENU = [
    {"id": "burger", "name": "Veg Burger", "description": "A golden crunch. A seriously good bite.", "price": 70, "category": "Snacks", "tag": "CAMPUS FAVOURITE"},
    {"id": "sandwich", "name": "Paneer Sandwich", "description": "Grilled paneer, fresh veggies, toasted love.", "price": 60, "category": "Snacks", "tag": "FRESHLY GRILLED"},
    {"id": "dosa", "name": "Masala Dosa", "description": "Crispy, golden, and filled with comfort.", "price": 80, "category": "Breakfast", "tag": "CLASSIC COMFORT"},
    {"id": "biryani", "name": "Veg Biryani", "description": "Fragrant rice. Big flavour. Full satisfaction.", "price": 100, "category": "Meals", "tag": "LUNCH SORTED"},
    {"id": "fries", "name": "French Fries", "description": "Golden, salted, and made for sharing.", "price": 60, "category": "Snacks", "tag": "THE PERFECT SIDE"},
    {"id": "coffee", "name": "Cold Coffee", "description": "Your afternoon pick-me-up, on ice.", "price": 50, "category": "Beverages", "tag": "BREAK ESSENTIAL"},
    {"id": "chai", "name": "Chai", "description": "A little cup of campus conversations.", "price": 15, "category": "Beverages", "tag": "FRESHLY BREWED"},
    {"id": "lime", "name": "Fresh Lime Soda", "description": "Fresh lime, fizz, and a refreshing finish.", "price": 35, "category": "Beverages", "tag": "KEEP IT FRESH"},
]
MENU_BY_ID = {item["id"]: item for item in MENU}
STUDENT_DEMO = {"email": "student@campuscravings.demo", "password": "student123", "name": "Rounak", "role": "student"}
STAFF_DEMO = {"email": "staff@campuscravings.demo", "password": "staff123", "name": "Canteen Staff", "role": "staff"}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")
def allocate_order_id(con: sqlite3.Connection, created_at: str) -> str:
    """Generate a permanent customer-facing order ID."""
    year = created_at[:4]

    row = con.execute(
        "SELECT value FROM app_meta WHERE key='next_order_number'"
    ).fetchone()

    if row is None:
        next_number = 1
        con.execute(
            "INSERT INTO app_meta(key, value) VALUES('next_order_number', '2')"
        )
    else:
        next_number = int(row["value"])
        con.execute(
            "UPDATE app_meta SET value=? WHERE key='next_order_number'",
            (str(next_number + 1),),
        )

    return f"CC-{year}-{next_number:04d}"


def connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(DB_PATH, timeout=10)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys = ON")
    con.execute("PRAGMA journal_mode = WAL")
    return con


def password_digest(password: str, salt: bytes) -> bytes:
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 180_000)


def create_user(con: sqlite3.Connection, account: dict[str, str]) -> None:
    salt = secrets.token_bytes(16)
    digest = password_digest(account["password"], salt)
    con.execute(
        "INSERT OR IGNORE INTO users(email, name, role, salt, password_hash) VALUES (?, ?, ?, ?, ?)",
        (account["email"], account["name"], account["role"], salt.hex(), digest.hex()),
    )



def insert_order(
    con: sqlite3.Connection,
    token: int,
    student: str,
    lines: list[tuple[str, int]],
    status: str,
    minutes_ago: int,
    payment_method: str,
    payment_status: str,
    room: str = "",
    reference: str = "",
) -> None:
    created = (datetime.now(timezone.utc) - timedelta(minutes=minutes_ago)).isoformat(timespec="seconds")
    order_id = allocate_order_id(con, created)
    fulfilment = "Delivery" if room else "Pickup"
    subtotal = 0
    packed_lines = []

    for item_id, qty in lines:
        item = MENU_BY_ID[item_id]
        packed_lines.append({
            "id": item_id,
            "name": item["name"],
            "quantity": qty,
            "price": item["price"],
        })
        subtotal += item["price"] * qty

    delivery_fee = 20 if fulfilment == "Delivery" else 0

    con.execute(
        """INSERT OR REPLACE INTO orders
        (token, order_id, student_user_id, student, fulfilment, room, status, created_at, completed_at,
         subtotal, delivery_fee, total, payment_method, payment_status, payment_reference,
         whatsapp, consent, receipt_attempts)
         VALUES (?, ?, NULL, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, '', 0, 0)""",
        (
            token, order_id, student, fulfilment, room, status, created,
            subtotal, delivery_fee, subtotal + delivery_fee,
            payment_method, payment_status, reference,
        ),
    )

    con.execute("DELETE FROM order_items WHERE token = ?", (token,))

    for line in packed_lines:
        con.execute(
            "INSERT INTO order_items(token, item_id, item_name, quantity, unit_price) VALUES (?, ?, ?, ?, ?)",
            (token, line["id"], line["name"], line["quantity"], line["price"]),
        )



def seed_orders(con: sqlite3.Connection) -> None:
    insert_order(con, 127, "Aarav Sharma", [("burger", 1), ("coffee", 1)], "Preparing", 4, "UPI", "Successful", reference="DEMO-VERIFIED-SEED")
    insert_order(con, 126, "Ishita Patel", [("biryani", 2)], "Received", 6, "Counter", "PayAtCounter", room="B-214")
    insert_order(con, 125, "Kabir Mehta", [("dosa", 1), ("chai", 2)], "Ready", 10, "Counter", "PayAtCounter")
    insert_order(con, 124, "Ananya Rao", [("sandwich", 1)], "Ready", 12, "Counter", "PayAtCounter")


def initialize_db() -> None:
    with connect() as con:
        con.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL UNIQUE,
                name TEXT NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('student','staff')),
                salt TEXT NOT NULL,
                password_hash TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                expires_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS menu_items (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT NOT NULL,
                price INTEGER NOT NULL CHECK(price > 0),
                category TEXT NOT NULL,
                tag TEXT NOT NULL,
                available INTEGER NOT NULL DEFAULT 1 CHECK(available IN (0,1))
            );
            CREATE TABLE IF NOT EXISTS orders (
                token INTEGER PRIMARY KEY,
                order_id TEXT,
                student_user_id INTEGER REFERENCES users(id),
                student TEXT NOT NULL,
                fulfilment TEXT NOT NULL CHECK(fulfilment IN ('Pickup','Delivery')),
                room TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL,
                created_at TEXT NOT NULL,
                completed_at TEXT NOT NULL DEFAULT '',
                subtotal INTEGER NOT NULL,
                delivery_fee INTEGER NOT NULL,
                total INTEGER NOT NULL,
                payment_method TEXT NOT NULL CHECK(payment_method IN ('UPI','Counter')),
                payment_status TEXT NOT NULL,
                payment_reference TEXT NOT NULL DEFAULT '',
                whatsapp TEXT NOT NULL DEFAULT '',
                consent INTEGER NOT NULL DEFAULT 0,
                receipt_attempts INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    token INTEGER NOT NULL REFERENCES orders(token) ON DELETE CASCADE,
    item_id TEXT NOT NULL,
    item_name TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK(quantity > 0),
    unit_price INTEGER NOT NULL CHECK(unit_price > 0),
    original_unit_price INTEGER NOT NULL DEFAULT 0,
    discount_percent INTEGER NOT NULL DEFAULT 0,
    swap_for_item_id TEXT NOT NULL DEFAULT ''
);
            CREATE TABLE IF NOT EXISTS app_meta (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            """
        )
        # Migrate existing databases to support permanent Order IDs.
        columns = {
            row["name"]
            for row in con.execute("PRAGMA table_info(orders)")
        }

        if "order_id" not in columns:
            con.execute("ALTER TABLE orders ADD COLUMN order_id TEXT")
        if "table_number" not in columns:
            con.execute(
                "ALTER TABLE orders ADD COLUMN table_number TEXT NOT NULL DEFAULT ''"
            )

        if "service_mode" not in columns:
            con.execute(
                "ALTER TABLE orders ADD COLUMN service_mode TEXT NOT NULL DEFAULT 'Counter'"
            )

        con.execute(
            "CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_order_id ON orders(order_id)"
        )

        con.execute(
            "INSERT OR IGNORE INTO app_meta(key,value) VALUES('next_order_number','1')"
        )

        # Give existing orders permanent IDs.
        missing_orders = con.execute(
            """
            SELECT token, created_at
            FROM orders
            WHERE order_id IS NULL OR order_id=''
            ORDER BY created_at, token
            """
        ).fetchall()

        for order in missing_orders:
            order_id = allocate_order_id(con, order["created_at"])
            con.execute(
                "UPDATE orders SET order_id=? WHERE token=?",
                (order_id, order["token"]),
            )
                    # Add Smart Swap discount information to existing order items.
        item_columns = {
            row["name"]
            for row in con.execute("PRAGMA table_info(order_items)")
        }

        if "original_unit_price" not in item_columns:
            con.execute(
                "ALTER TABLE order_items ADD COLUMN original_unit_price INTEGER NOT NULL DEFAULT 0"
            )

        if "discount_percent" not in item_columns:
            con.execute(
                "ALTER TABLE order_items ADD COLUMN discount_percent INTEGER NOT NULL DEFAULT 0"
            )

        if "swap_for_item_id" not in item_columns:
            con.execute(
                "ALTER TABLE order_items ADD COLUMN swap_for_item_id TEXT NOT NULL DEFAULT ''"
            )

        # Preserve original prices for existing orders.
        con.execute(
            "UPDATE order_items SET original_unit_price=unit_price WHERE original_unit_price=0"
        )
        create_user(con, STUDENT_DEMO)
        create_user(con, STAFF_DEMO)
        for item in MENU:
            con.execute(
                """INSERT OR IGNORE INTO menu_items(id,name,description,price,category,tag,available)
                VALUES(?,?,?,?,?,?,1)""",
                (item["id"], item["name"], item["description"], item["price"], item["category"], item["tag"]),
            )
        con.execute("INSERT OR IGNORE INTO app_meta(key,value) VALUES('next_token','128')")
        if con.execute("SELECT COUNT(*) FROM orders").fetchone()[0] == 0:
            seed_orders(con)


def require_auth(handler: BaseHTTPRequestHandler, con: sqlite3.Connection) -> sqlite3.Row | None:
    header = handler.headers.get("Authorization", "")
    if not header.startswith("Bearer "):
        return None
    token = header[7:].strip()
    row = con.execute(
        """SELECT users.id, users.email, users.name, users.role
        FROM sessions JOIN users ON users.id=sessions.user_id
        WHERE sessions.token=? AND sessions.expires_at>?""",
        (token, now_iso()),
    ).fetchone()
    return row


def require_role(user: sqlite3.Row | None, role: str) -> bool:
    return bool(user and user["role"] == role)


def order_record(con: sqlite3.Connection, row: sqlite3.Row, user_id: int | None) -> dict[str, Any]:
    items = con.execute(
        "SELECT item_id, item_name, quantity, unit_price, original_unit_price, discount_percent, swap_for_item_id FROM order_items WHERE token=? ORDER BY id",
        (row["token"],),
    ).fetchall()
        # Estimate waiting time using the active kitchen queue.
    if row["status"] in ("Ready", "Collected", "Delivered"):
        estimated_wait = 0
    else:
        ahead = con.execute(
            """
            SELECT COUNT(*)
            FROM orders
            WHERE status IN ('Received', 'Preparing')
            AND (
                created_at < ?
                OR (created_at = ? AND token < ?)
            )
            """,
            (row["created_at"], row["created_at"], row["token"]),
        ).fetchone()[0]

        base_wait = 12 if row["status"] == "Received" else 7
        estimated_wait = base_wait + min(ahead * 3, 15)
    return {
        "token": row["token"],
        "orderId": row["order_id"],
        "student": row["student"],
        "items": [
    {
        "id": x["item_id"],
        "quantity": x["quantity"],
        "price": x["unit_price"],
        "originalPrice": x["original_unit_price"],
        "discountPercent": x["discount_percent"],
        "swapForItemId": x["swap_for_item_id"],
    }
    for x in items
],
        "subtotal": row["subtotal"],
        "deliveryFee": row["delivery_fee"],
        "total": row["total"],
        "fulfilment": row["fulfilment"],
        "room": row["room"],
        "tableNumber": row["table_number"],
        "serviceMode": row["service_mode"],
        "status": row["status"],
        "estimatedWaitMinutes": estimated_wait,
        "createdAt": row["created_at"],
        "completedAt": row["completed_at"],
        "mine": row["student_user_id"] == user_id if user_id is not None else False,
        "payment": {"method": row["payment_method"], "status": row["payment_status"], "reference": row["payment_reference"]},
        "whatsapp": row["whatsapp"],
        "consent": bool(row["consent"]),
        "receipt": {"status": "DemoNotSent" if row["consent"] else "NoConsent", "attempts": row["receipt_attempts"]},
    }


def snapshot(con: sqlite3.Connection, user: sqlite3.Row) -> dict[str, Any]:
    if user["role"] == "staff":
        rows = con.execute("SELECT * FROM orders ORDER BY token DESC").fetchall()
    else:
        rows = con.execute("SELECT * FROM orders WHERE student_user_id=? ORDER BY token DESC", (user["id"],)).fetchall()
    orders = [order_record(con, row, user["id"]) for row in rows]
    ready_rows = con.execute(
        "SELECT token, status, fulfilment FROM orders WHERE status='Ready' AND fulfilment='Pickup' AND service_mode='Counter' ORDER BY token DESC"
    ).fetchall()
    inventory_rows = con.execute("SELECT id, available, price FROM menu_items").fetchall()
    inventory = {r["id"]: {"available": bool(r["available"]), "price": r["price"]} for r in inventory_rows}
    next_token = int(con.execute("SELECT value FROM app_meta WHERE key='next_token'").fetchone()[0])
    return {
        "state": {"orders": orders, "nextToken": next_token, "inventory": inventory},
        "servingOrders": [dict(r) for r in ready_rows],
        "session": {"email": user["email"], "name": user["name"], "role": user["role"]},
    }


def json_body(handler: BaseHTTPRequestHandler) -> dict[str, Any]:
    length = int(handler.headers.get("Content-Length", "0"))
    if length > 1_000_000:
        raise ValueError("Request body is too large.")
    raw = handler.rfile.read(length) if length else b"{}"
    value = json.loads(raw.decode("utf-8"))
    if not isinstance(value, dict):
        raise ValueError("Request body must be a JSON object.")
    return value


class Handler(BaseHTTPRequestHandler):
    server_version = "CampusCravingsLocalAPI/1.0"

    def log_message(self, fmt: str, *args: Any) -> None:
        sys.stdout.write("[API] " + fmt % args + "\n")

    def send_json(self, status: int, payload: dict[str, Any]) -> None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", CORS_ORIGIN)
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PATCH, OPTIONS")
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", CORS_ORIGIN)
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PATCH, OPTIONS")
        self.send_header("Access-Control-Max-Age", "600")
        self.end_headers()

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path == "/api/health":
            self.send_json(200, {"ok": True, "service": "CampusCravings API", "database": str(DB_PATH.name)})
            return
        if parsed.path != "/api/state":
            self.send_json(404, {"error": "Endpoint not found."})
            return
        with connect() as con:
            user = require_auth(self, con)
            if not user:
                self.send_json(401, {"error": "Please sign in again."})
                return
            self.send_json(200, snapshot(con, user))

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        try:
            body = json_body(self)
        except (ValueError, json.JSONDecodeError) as exc:
            self.send_json(400, {"error": str(exc)})
            return

        if parsed.path == "/api/auth/login":
            self.login(body)
            return

        with connect() as con:
            user = require_auth(self, con)
            if not user:
                self.send_json(401, {"error": "Authentication required."})
                return

            if parsed.path == "/api/auth/logout":
                token = self.headers.get("Authorization", "")[7:].strip()
                con.execute("DELETE FROM sessions WHERE token=?", (token,))
                con.commit()
                self.send_json(200, {"ok": True})
                return

            if parsed.path == "/api/orders":
                if not require_role(user, "student"):
                    self.send_json(403, {"error": "Only student accounts can place orders."})
                    return
                self.create_order(con, user, body)
                return

            if parsed.path == "/api/demo/reset":
                if not require_role(user, "staff"):
                    self.send_json(403, {"error": "Staff access required."})
                    return
                with con:
                    con.execute("DELETE FROM order_items")
                    con.execute("DELETE FROM orders")
                    con.execute("UPDATE menu_items SET available=1")
                    con.execute("UPDATE menu_items SET price=CASE id WHEN 'burger' THEN 70 WHEN 'sandwich' THEN 60 WHEN 'dosa' THEN 80 WHEN 'biryani' THEN 100 WHEN 'fries' THEN 60 WHEN 'coffee' THEN 50 WHEN 'chai' THEN 15 WHEN 'lime' THEN 35 END")
                    con.execute("UPDATE app_meta SET value='128' WHERE key='next_token'")
                    seed_orders(con)
                self.send_json(200, {"ok": True})
                return

            receipt_match = re.fullmatch(r"/api/receipts/(\d+)/retry", parsed.path)
            if receipt_match:
                token = int(receipt_match.group(1))
                row = con.execute("SELECT student_user_id, consent FROM orders WHERE token=?", (token,)).fetchone()
                if not row or row["student_user_id"] != user["id"]:
                    self.send_json(404, {"error": "Order not found."})
                    return
                if not row["consent"]:
                    self.send_json(400, {"error": "WhatsApp consent was not provided."})
                    return
                con.execute("UPDATE orders SET receipt_attempts=receipt_attempts+1 WHERE token=?", (token,))
                con.commit()
                self.send_json(200, {"ok": True, "status": "DemoNotSent", "message": "WhatsApp provider is not configured; the receipt remains available in My Orders."})
                return

            self.send_json(404, {"error": "Endpoint not found."})

    def login(self, body: dict[str, Any]) -> None:
        email = str(body.get("email", "")).strip().lower()
        password = str(body.get("password", ""))
        portal = str(body.get("portal", ""))
        with connect() as con:
            user = con.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
            if not user or user["role"] != portal:
                self.send_json(401, {"error": "Email, password or selected role is incorrect."})
                return
            try:
                salt = bytes.fromhex(user["salt"])
                expected = bytes.fromhex(user["password_hash"])
            except ValueError:
                self.send_json(500, {"error": "Account credentials are invalid."})
                return
            if not hmac.compare_digest(password_digest(password, salt), expected):
                self.send_json(401, {"error": "Email, password or selected role is incorrect."})
                return
            token = secrets.token_urlsafe(32)
            expires = (datetime.now(timezone.utc) + timedelta(hours=SESSION_HOURS)).isoformat(timespec="seconds")
            con.execute("INSERT INTO sessions(token,user_id,expires_at) VALUES(?,?,?)", (token, user["id"], expires))
            con.commit()
            self.send_json(200, {"token": token, "session": {"email": user["email"], "name": user["name"], "role": user["role"]}})

    def create_order(self, con: sqlite3.Connection, user: sqlite3.Row, body: dict[str, Any]) -> None:
        items = body.get("items")
        if not isinstance(items, list) or not items:
            self.send_json(400, {"error": "Your cart is empty."})
            return
        name = "Demo Student" if PUBLIC_DEMO_MODE else (str(body.get("name", user["name"])).strip()[:60] or user["name"])
        details = body.get("details") if isinstance(body.get("details"), dict) else {}
        method = "Counter" if PUBLIC_DEMO_MODE else details.get("method")
        fulfilment = details.get("fulfilment", "Pickup")
        room = str(details.get("room", "")).strip()[:30]
        service_mode = str(details.get("serviceMode", "Counter"))
        table_number = str(details.get("tableNumber", "")).strip()[:12]
        whatsapp_raw = re.sub(r"[\s-]", "", str(details.get("whatsapp", "")))
        phone_match = re.fullmatch(r"(?:\+91|91|0)?([6-9]\d{9})", whatsapp_raw)
        phone = "" if PUBLIC_DEMO_MODE else ("+91" + phone_match.group(1) if phone_match else "")
        consent = False if PUBLIC_DEMO_MODE else details.get("consent") is True
        if method not in ("UPI", "Counter"):
            self.send_json(400, {"error": "Choose a valid payment method."})
            return
        if fulfilment not in ("Pickup", "Delivery"):
            self.send_json(400, {"error": "Choose a valid fulfilment method."})
            return
        if service_mode not in ("Counter", "Table"):
            self.send_json(400, {"error": "Choose a valid service mode."})
            return

        if service_mode == "Table" and fulfilment != "Pickup":
            self.send_json(400, {"error": "Table service cannot be combined with room delivery."})
            return

        if service_mode == "Table" and not table_number:
            self.send_json(400, {"error": "Enter your table number."})
            return

        if service_mode != "Table":
            table_number = ""
        if not PUBLIC_DEMO_MODE:
            if not phone:
                self.send_json(400, {"error": "Enter a valid Indian WhatsApp number."})
                return
            if not consent:
                self.send_json(400, {"error": "WhatsApp consent is required for this prototype checkout."})
                return
        if fulfilment == "Delivery" and not room:
            self.send_json(400, {"error": "Room number is required for room delivery."})
            return

        with con:
            con.execute("BEGIN IMMEDIATE")
            
            packed: list[tuple[str, str, int, int, int, int, str]] = []
            subtotal = 0

            for line in items:
                if not isinstance(line, dict):
                    self.send_json(400, {"error": "Invalid cart item."})
                    return

                item_id = str(line.get("id", ""))
                swap_for_item_id = str(line.get("swapForItemId", "")).strip()

                try:
                    quantity = int(line.get("quantity", 0))
                except (TypeError, ValueError):
                    quantity = 0

                item = con.execute(
                    "SELECT id,name,price,available FROM menu_items WHERE id=?",
                    (item_id,),
                ).fetchone()

                if not item or quantity < 1 or quantity > 25:
                    self.send_json(400, {"error": "Cart contains an invalid item or quantity."})
                    return

                if not item["available"]:
                    self.send_json(
                        409,
                        {"error": f"{item['name']} is out of stock. Remove it to continue."},
                    )
                    return

                original_price = item["price"]
                discount_percent = 0
                unit_price = original_price

                if swap_for_item_id:
                    original_item = con.execute(
                        "SELECT id,available FROM menu_items WHERE id=?",
                        (swap_for_item_id,),
                    ).fetchone()

                    if not original_item or original_item["available"]:
                        self.send_json(
                            409,
                            {"error": "This Smart Swap offer is no longer valid. Refresh the menu."},
                        )
                        return

                    discount_percent = 20
                    unit_price = (original_price * 80 + 50) // 100

                packed.append(
                    (
                        item_id,
                        item["name"],
                        quantity,
                        unit_price,
                        original_price,
                        discount_percent,
                        swap_for_item_id,
                    )
                )

                subtotal += unit_price * quantity

            fee = 20 if fulfilment == "Delivery" else 0
            total = subtotal + fee
            next_token = int(con.execute("SELECT value FROM app_meta WHERE key='next_token'").fetchone()[0])
            con.execute("UPDATE app_meta SET value=? WHERE key='next_token'", (str(next_token + 1),))
            created = now_iso()
            order_id = allocate_order_id(con, created)
            payment_status = "Pending" if method == "UPI" else "PayAtCounter"
           
            con.execute(
                """INSERT INTO orders(
                    token, order_id, student_user_id, student, fulfilment,
                    room, table_number, service_mode, status, created_at,
                    completed_at, subtotal, delivery_fee, total,
                    payment_method, payment_status, payment_reference,
                    whatsapp, consent, receipt_attempts
                )
                VALUES(?,?,?,?,?,?,?,?,'Received',?,'',?,?,?,?,?,'',?,?,0)""",
                (
                    next_token,
                    order_id,
                    user["id"],
                    name,
                    fulfilment,
                    room if fulfilment == "Delivery" else "",
                    table_number,
                    service_mode,
                    created,
                    subtotal,
                    fee,
                    total,
                    method,
                    payment_status,
                    phone,
                    int(consent),
                ),
            )
            for (
                item_id,
                item_name,
                quantity,
                unit_price,
                original_price,
                discount_percent,
                swap_for_item_id,
            ) in packed:
                con.execute(
                    """
                    INSERT INTO order_items(
                        token, item_id, item_name, quantity, unit_price,
                        original_unit_price, discount_percent, swap_for_item_id
                    )
                    VALUES(?,?,?,?,?,?,?,?)
                    """,
                    (
                        next_token,
                        item_id,
                        item_name,
                        quantity,
                        unit_price,
                        original_price,
                        discount_percent,
                        swap_for_item_id,
                    ),
                )

        self.send_json(
            201,
            {
                "ok": True,
                "token": next_token,
                "orderId": order_id,
                "total": total,
                "paymentStatus": payment_status,
                "message": "Order created successfully.",
            },
        )

    def do_PATCH(self) -> None:
        parsed = urlparse(self.path)
        try:
            body = json_body(self)
        except (ValueError, json.JSONDecodeError) as exc:
            self.send_json(400, {"error": str(exc)})
            return
        with connect() as con:
            user = require_auth(self, con)
            if not user:
                self.send_json(401, {"error": "Authentication required."})
                return
            if not require_role(user, "staff"):
                self.send_json(403, {"error": "Staff access required."})
                return

            status_match = re.fullmatch(r"/api/orders/(\d+)/status", parsed.path)
            if status_match:
                token = int(status_match.group(1))
                row = con.execute("SELECT status,fulfilment,service_mode FROM orders WHERE token=?", (token,)).fetchone()
                if not row:
                    self.send_json(404, {"error": "Order not found."})
                    return
                steps = ["Received", "Preparing", "Ready", "Delivered" if row["fulfilment"] == "Delivery" or row["service_mode"] == "Table" else "Collected"]
                try:
                    current_index = steps.index(row["status"])
                except ValueError:
                    current_index = len(steps)
                expected = steps[current_index + 1] if current_index + 1 < len(steps) else None
                target = body.get("target")
                if not expected or target != expected:
                    self.send_json(409, {"error": f"Order #{token} cannot move from {row['status']} to {target}."})
                    return
                completed = now_iso() if target in ("Collected", "Delivered") else ""
                con.execute("UPDATE orders SET status=?, completed_at=CASE WHEN ?<>'' THEN ? ELSE completed_at END WHERE token=?", (target, completed, completed, token))
                con.commit()
                self.send_json(200, {"ok": True, "token": token, "status": target})
                return

            payment_match = re.fullmatch(r"/api/orders/(\d+)/payment", parsed.path)
            if payment_match:
                token = int(payment_match.group(1))
                row = con.execute("SELECT payment_status,payment_method FROM orders WHERE token=?", (token,)).fetchone()
                if not row:
                    self.send_json(404, {"error": "Order not found."})
                    return
                if body.get("success") is not True:
                    self.send_json(400, {"error": "Payment can only be marked successful after staff verification."})
                    return
                if row["payment_status"] == "Successful":
                    self.send_json(200, {"ok": True, "status": "Successful", "message": "Payment was already confirmed."})
                    return
                reference = str(body.get("reference", "")).strip()[:100] or f"STAFF-VERIFIED-{token}"
                con.execute("UPDATE orders SET payment_status='Successful',payment_reference=? WHERE token=?", (reference, token))
                con.commit()
                self.send_json(200, {"ok": True, "status": "Successful", "reference": reference})
                return

            inventory_match = re.fullmatch(r"/api/inventory/([a-z0-9_-]+)", parsed.path)
            if inventory_match:
                item_id = unquote(inventory_match.group(1))
                row = con.execute("SELECT id FROM menu_items WHERE id=?", (item_id,)).fetchone()
                if not row:
                    self.send_json(404, {"error": "Menu item not found."})
                    return
                updates = []
                params: list[Any] = []
                if "available" in body:
                    if not isinstance(body["available"], bool):
                        self.send_json(400, {"error": "Availability must be true or false."})
                        return
                    updates.append("available=?")
                    params.append(int(body["available"]))
                if "price" in body:
                    try:
                        price = int(body["price"])
                    except (TypeError, ValueError):
                        price = 0
                    if price < 1 or price > 2000:
                        self.send_json(400, {"error": "Price must be between ₹1 and ₹2,000."})
                        return
                    updates.append("price=?")
                    params.append(price)
                if not updates:
                    self.send_json(400, {"error": "No inventory changes were supplied."})
                    return
                params.append(item_id)
                con.execute(f"UPDATE menu_items SET {', '.join(updates)} WHERE id=?", params)
                con.commit()
                self.send_json(200, {"ok": True, "item": item_id})
                return

            self.send_json(404, {"error": "Endpoint not found."})


def main() -> None:
    initialize_db()
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    print("\nCampusCravings local API is running")
    print(f"  API:      http://127.0.0.1:{PORT}/api/health")
    print(f"  Database: {DB_PATH}")
    print("  Network:  listening on all local interfaces")
    print("  Demo student: student@campuscravings.demo / student123")
    print("  Demo staff:   staff@campuscravings.demo / staff123")
    print("\nKeep this terminal open while demonstrating. Press Ctrl+C to stop.\n")
    try:
        server.serve_forever(poll_interval=0.5)
    except KeyboardInterrupt:
        print("\nStopping CampusCravings API...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
