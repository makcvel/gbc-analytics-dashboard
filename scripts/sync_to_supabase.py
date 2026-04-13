"""
Step 3: pull all orders from RetailCRM and upsert into Supabase.

Usage:
  python scripts/sync_to_supabase.py
"""
import os, requests
from dotenv import load_dotenv
from supabase import create_client

load_dotenv()
CRM_URL = os.environ["CRM_URL"].rstrip("/")
CRM_KEY = os.environ["CRM_KEY"]
sb = create_client(os.environ["SUPABASE_URL"],
                   os.environ["SUPABASE_SERVICE_ROLE_KEY"])

def fetch_page(page: int) -> list[dict]:
    r = requests.get(
        f"{CRM_URL}/api/v5/orders",
        params={"apiKey": CRM_KEY, "limit": 100, "page": page},
        timeout=20,
    )
    r.raise_for_status()
    return r.json().get("orders", [])

def main():
    page, total = 1, 0
    while True:
        orders = fetch_page(page)
        if not orders:
            break
        rows = [{
            "id":            o["id"],
            "number":        o.get("number"),
            "created_at":    o.get("createdAt"),
            "status":        o.get("status"),
            "total_summ":    o.get("totalSumm") or 0,
            "customer_name": f'{o.get("firstName","")} {o.get("lastName","")}'.strip(),
            "raw":           o,
        } for o in orders]
        sb.table("orders").upsert(rows).execute()
        total += len(rows)
        print(f"page {page}: upserted {len(rows)} (total {total})")
        page += 1
    print(f"Done. Total rows in Supabase: {total}")

if __name__ == "__main__":
    main()
