"""
Step 2: upload mock_orders.json into RetailCRM via API v5.

Usage:
  cp .env.example .env  &&  fill CRM_URL / CRM_KEY / CRM_SITE
  pip install -r scripts/requirements.txt
  python scripts/upload_to_retailcrm.py ../gbc-analytics-dashboard/mock_orders.json
"""
import json, os, sys, time, requests
from datetime import datetime, timedelta, timezone
import random
from dotenv import load_dotenv

load_dotenv()
CRM_URL  = os.environ["CRM_URL"].rstrip("/")
CRM_KEY  = os.environ["CRM_KEY"]
CRM_SITE = os.environ.get("CRM_SITE", "main")

def normalize(o: dict, index: int) -> dict:
    """Map mock_orders.json fields to a RetailCRM v5 order payload.
    Mock format may differ — adjust this mapping after a first dry run."""
    payload = {
        "externalId":   str(o.get("id") or o.get("externalId") or o.get("number") or f"mock-{index}"),
        "number":       o.get("number"),
        "createdAt":    o.get("createdAt") or o.get("created_at") or (
            datetime.now(timezone.utc) - timedelta(
                days=random.randint(0, 13), hours=random.randint(0, 23)
            )
        ).strftime("%Y-%m-%d %H:%M:%S"),
        "firstName":    (o.get("customer") or {}).get("firstName") or o.get("firstName") or "Test",
        "lastName":     (o.get("customer") or {}).get("lastName")  or o.get("lastName")  or "",
        "phone":        (o.get("customer") or {}).get("phone")     or o.get("phone")     or "",
        "email":        (o.get("customer") or {}).get("email")     or o.get("email")     or "",
        "items": [
            {
                "initialPrice": it.get("price") or it.get("initialPrice") or 0,
                "quantity":     it.get("quantity", 1),
                "offer":        {"name": it.get("productName") or it.get("name") or "Item"},
            }
            for it in (o.get("items") or [])
        ] or [{"initialPrice": o.get("totalSumm", 0), "quantity": 1,
               "offer": {"name": "Mock item"}}],
    }
    if o.get("delivery"):
        payload["delivery"] = o["delivery"]
    return payload

def main(path: str, limit: int = None):
    random.seed(42)
    orders = json.load(open(path, encoding="utf-8"))
    if limit:
        orders = orders[:limit]
    print(f"Loaded {len(orders)} orders from {path}")
    ok = fail = 0
    for i, raw in enumerate(orders, start=1):
        payload = normalize(raw, i)
        r = requests.post(
            f"{CRM_URL}/api/v5/orders/{payload['externalId']}/edit",
            data={"apiKey": CRM_KEY,
                  "site": CRM_SITE,
                  "by": "externalId",
                  "createIfNotFound": "true",
                  "order": json.dumps(payload, ensure_ascii=False)},
            timeout=20,
        )
        try:
            j = r.json()
        except Exception:
            j = {"raw": r.text}
        if r.ok and j.get("success"):
            ok += 1
            print(f"[{i}/{len(orders)}] OK id={j.get('id')}")
        else:
            fail += 1
            print(f"[{i}/{len(orders)}] FAIL {r.status_code} {j}")
        time.sleep(0.15)  # ~6 req/s, well under RetailCRM limit
    print(f"\nDone. ok={ok} fail={fail}")

if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("path", nargs="?", default="mock_orders.json")
    parser.add_argument("--limit", type=int, default=None, help="Process only first N orders")
    args = parser.parse_args()
    main(args.path, args.limit)
