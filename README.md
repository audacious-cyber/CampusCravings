# CampusCravings — Local Full-Stack Demo

**Skip the Queue. Own Your Break.**

This is a local-network version of the CampusCravings hackathon prototype. It preserves the Lovable-generated React/TanStack UI and adds a Python standard-library API backed by SQLite, so student orders and staff changes are shared across devices connected to the same laptop-hosted backend.

## What is included

- React 19 + TanStack Start frontend
- Python 3 standard-library HTTP API
- SQLite database created automatically at `backend/data/campuscravings.sqlite3`
- Server-side demo authentication with role checks
- Student and staff demo roles
- Sequential order tokens
- Server-side order validation and pricing
- Counter pickup and ₹20 room delivery
- UPI-pending and pay-at-counter payment states
- Staff payment confirmation action
- Order status transitions and collection/delivery timestamps
- Staff inventory and price controls
- Shared Now Serving tokens
- Local logo, QR, hero and food-image assets

## Requirements

- Windows 10/11
- Node.js 22.12+ (or a current LTS release)
- Python 3.10 or newer
- Internet access for the first `npm install` to download frontend dependencies
- VS Code (recommended)

The backend uses only Python's standard library; no `pip install` is required.

## Install

1. Extract this folder.
2. Open the folder in VS Code.
3. Open Terminal → New Terminal.
4. Run:

```powershell
npm install
```

Wait until installation finishes. This first install needs internet access.

## Run the app

### Easiest on Windows

Double-click `start-local.bat`. It opens two terminal windows:

- **Backend API:** `http://localhost:4000`
- **Frontend:** `http://localhost:5173`

Keep both windows open while demonstrating the app.

### Run manually in VS Code

Terminal 1 — backend:

```powershell
py -3 backend/server.py
```

Terminal 2 — frontend:

```powershell
npm run dev:lan
```

Open `http://localhost:5173` on the laptop.

## Let evaluators use their phones

1. Connect the laptop and evaluator devices to the same Wi-Fi network (or a personal hotspot).
2. On the laptop, run `ipconfig` in Command Prompt.
3. Under the active Wi-Fi adapter, find the IPv4 Address, for example `192.168.1.7`.
4. Evaluators open `http://192.168.1.7:5173` in their browsers, replacing the example with the laptop's actual IP.
5. If Windows Firewall asks, allow Python and Node.js on **Private networks** only.

The frontend determines the API host from the browser's hostname, so phones call the backend on the same laptop at port `4000`.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Student | `student@campuscravings.demo` | `student123` |
| Canteen staff | `staff@campuscravings.demo` | `staff123` |

These are public demo credentials, not production accounts. Do not reuse them for real systems.

## Verify the backend

The backend includes a smoke test that exercises login, role enforcement, shared SQLite order creation, the ₹20 delivery calculation, order status transitions and inventory controls. Run it in a separate terminal:

```powershell
py -3 backend/smoke_test.py
```

A successful run prints `PASS` at the end. The test uses a temporary database and does not erase your live demo database.

## Backend endpoints

All protected endpoints require `Authorization: Bearer <session-token>`.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | API health check |
| POST | `/api/auth/login` | Public | Authenticate a demo account |
| POST | `/api/auth/logout` | Signed-in | End the session |
| GET | `/api/state` | Signed-in | Get role-filtered orders, stock and Now Serving tokens |
| POST | `/api/orders` | Student | Validate and create an order |
| PATCH | `/api/orders/{token}/status` | Staff | Advance an order by one valid status |
| PATCH | `/api/orders/{token}/payment` | Staff | Mark a payment as received after staff verification |
| PATCH | `/api/inventory/{itemId}` | Staff | Update availability and/or price |
| POST | `/api/receipts/{token}/retry` | Order owner | Record a demo receipt retry (no WhatsApp is sent) |
| POST | `/api/demo/reset` | Staff | Reset demo orders, token sequence and stock |

## Database tables

- `users` — demo users and password hashes
- `sessions` — server-issued session tokens and expiries
- `menu_items` — prices and availability
- `orders` — student, fulfilment, status and payment information
- `order_items` — item-level snapshot of the ordered name, quantity and price
- `app_meta` — next sequential order token

The SQLite database persists between runs. Use **Reset demo data** from the staff dashboard to restore sample orders, prices and availability.

## Important demo limitations

- **UPI:** The included personal QR is displayed as a demonstration asset only. It is not a verified canteen merchant integration. Scanning a QR does not verify payment. Staff must verify actual receipt before using the payment confirmation control. Do not use this personal QR for real canteen collections.
- **WhatsApp:** Receipts are stored in My Orders. No WhatsApp message is sent because WhatsApp Business credentials and approved templates are not configured.
- **Authentication:** Server-issued session tokens and server-side role checks are implemented for this supervised local demo. Demo credentials are intentionally public and this is not a production identity system.
- **Network:** The API binds to local network interfaces for the hackathon demonstration. Do not expose these ports to the public internet.
- **AI:** This source package does not currently include an AI inference service. Waiting-time estimation shown in the UI is demo copy, not a trained predictive model.
- **Images:** Image files are stored locally under `public/images`, so the UI does not need Lovable's asset proxy. The food/hero images are crops from the provided app-preview screenshots because the GitHub ZIP contained Lovable asset metadata rather than the underlying original image binaries.

## Troubleshooting

**`npm` is not recognised**

Install Node.js LTS, close and reopen VS Code, then run `node -v` and `npm -v`.

**`py` is not recognised**

Install Python 3 and enable the Windows Python launcher, or run `python backend/server.py` if `python` is on PATH.

**Frontend cannot reach backend**

Check that the API terminal says it is running. Open `http://localhost:4000/api/health`. On phones, ensure both devices are on the same Wi-Fi and Windows Firewall permits Python on Private networks.

**Port 4000 or 5173 is already in use**

Close the older CampusCravings terminal process before starting again.

**Start with a completely fresh database**

Stop the backend, delete `backend/data/campuscravings.sqlite3` and its `-wal` / `-shm` sidecar files if present, then start the backend again. It recreates the demo database automatically.
