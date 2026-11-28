"""Run an end-to-end backend smoke test with a temporary SQLite database."""
from __future__ import annotations

import json
import os
import sys
import tempfile
import threading
import urllib.error
import urllib.request
from pathlib import Path

TEMP = tempfile.TemporaryDirectory(prefix="campuscravings-test-")
os.environ["CAMPUS_DB_PATH"] = str(Path(TEMP.name) / "test.sqlite3")
sys.path.insert(0, str(Path(__file__).resolve().parent))
import server  # noqa: E402

server.initialize_db()
httpd = server.ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
thread = threading.Thread(target=httpd.serve_forever, daemon=True)
thread.start()
BASE = f"http://127.0.0.1:{httpd.server_address[1]}"


def call(path: str, method: str = "GET", body: dict | None = None, token: str | None = None):
    data = None if body is None else json.dumps(body).encode("utf-8")
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    request = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
    with urllib.request.urlopen(request, timeout=5) as response:
        return json.loads(response.read().decode("utf-8"))


def expect_status(path: str, method: str, body: dict, token: str, expected: int) -> None:
    data = json.dumps(body).encode("utf-8")
    request = urllib.request.Request(
        BASE + path,
        data=data,
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {token}"},
        method=method,
    )
    try:
        urllib.request.urlopen(request, timeout=5)
    except urllib.error.HTTPError as error:
        assert error.code == expected, (path, error.code, expected)
        return
    raise AssertionError(f"Expected HTTP {expected} for {path}")


try:
    assert call("/api/health")["ok"] is True
    student = call("/api/auth/login", "POST", {
        "email": "student@campuscravings.demo", "password": "student123", "portal": "student"
    })
    student_token = student["token"]
    expect_status("/api/inventory/fries", "PATCH", {"available": False}, student_token, 403)

    created = call("/api/orders", "POST", {
        "name": "Rounak",
        "items": [{"id": "burger", "quantity": 2}, {"id": "coffee", "quantity": 1}],
        "details": {
            "method": "Counter", "whatsapp": "9876543210", "consent": True,
            "fulfilment": "Delivery", "room": "B-214"
        }
    }, student_token)
    assert created["token"] == 128
    assert created["total"] == 210

    student_state = call("/api/state", token=student_token)
    assert len(student_state["state"]["orders"]) == 1
    assert student_state["state"]["orders"][0]["mine"] is True

    staff = call("/api/auth/login", "POST", {
        "email": "staff@campuscravings.demo", "password": "staff123", "portal": "staff"
    })
    staff_token = staff["token"]
    staff_state = call("/api/state", token=staff_token)
    assert len(staff_state["state"]["orders"]) == 5

    for next_status in ("Preparing", "Ready", "Delivered"):
        call(f"/api/orders/{created['token']}/status", "PATCH", {"target": next_status}, staff_token)
    call("/api/inventory/fries", "PATCH", {"available": False}, staff_token)
    final_state = call("/api/state", token=staff_token)["state"]
    delivered = next(order for order in final_state["orders"] if order["token"] == created["token"])
    assert delivered["status"] == "Delivered"
    assert final_state["inventory"]["fries"]["available"] is False

    print("PASS: API health, login, role protection, shared SQLite orders, ₹20 delivery calculation, status transitions and stock control.")
finally:
    httpd.shutdown()
    httpd.server_close()
    thread.join(timeout=2)
    TEMP.cleanup()
