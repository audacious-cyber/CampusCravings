# CampusCravings local API reference

Base URL: `http://localhost:4000`

JSON request/response bodies use UTF-8. Protected routes require `Authorization: Bearer <token>`.

## Login

`POST /api/auth/login`

```json
{
  "email": "student@campuscravings.demo",
  "password": "student123",
  "portal": "student"
}
```

Returns `{ "token": "...", "session": { "email": "...", "name": "...", "role": "student" } }`.

## Read application state

`GET /api/state`

Returns the signed-in user's permitted orders, the menu inventory map, and a safe list of ready pickup tokens for the Now Serving display. Staff can see all orders; students see only their own orders.

## Create an order

`POST /api/orders` (student only)

```json
{
  "name": "Rounak",
  "items": [{ "id": "burger", "quantity": 2 }],
  "details": {
    "method": "Counter",
    "whatsapp": "9876543210",
    "consent": true,
    "fulfilment": "Delivery",
    "room": "B-214"
  }
}
```

The server reads prices and availability from SQLite. Room delivery adds exactly ₹20. The API rejects unavailable items, invalid quantities, invalid Indian phone numbers, missing consent and missing room numbers.

## Staff order actions

`PATCH /api/orders/128/status`

```json
{ "target": "Preparing" }
```

The backend permits only the next step in the order's lifecycle:

- Pickup: `Received → Preparing → Ready → Collected`
- Delivery: `Received → Preparing → Ready → Delivered`

`PATCH /api/orders/128/payment`

```json
{ "success": true, "reference": "STAFF-VERIFIED-128" }
```

This endpoint is staff-only. A QR scan alone never changes payment status.

## Staff inventory actions

`PATCH /api/inventory/fries`

```json
{ "available": false }
```

or

```json
{ "price": 65 }
```

Both can be updated in one request. Price must be a whole number from ₹1 to ₹2,000.
