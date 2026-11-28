from datetime import date, timezone
from fastapi import APIRouter, HTTPException

from lib.dates import today_iso
from lib.db import db
from lib.tds_rules import NATURE_MAP, NATURES, compute
from models.tds import CheckInput, CheckResult, NatureRule, TdsCheck

router = APIRouter()


def doc_to_check(doc: dict) -> TdsCheck:
    created = doc.get("created_at")
    if created is not None and created.tzinfo is None:
        doc["created_at"] = created.replace(tzinfo=timezone.utc)
    return TdsCheck(**doc)


@router.get("/rules", response_model=list[NatureRule])
async def list_rules():
    return [NatureRule(**n) for n in NATURES]


@router.post("/tds/check", response_model=TdsCheck)
async def run_check(inp: CheckInput):
    rule = NATURE_MAP.get(inp.nature)
    if not rule:
        raise HTTPException(status_code=400, detail="Unknown nature of payment")
    if rule["residency"] != inp.payee_residency:
        raise HTTPException(status_code=400, detail="Nature of payment does not match payee residency")
    try:
        txn = date.fromisoformat(inp.transaction_date or today_iso("Asia/Kolkata"))
    except ValueError:
        raise HTTPException(status_code=400, detail="transaction_date must be YYYY-MM-DD")
    result = CheckResult(**compute(inp, txn))
    check = TdsCheck(
        client_name=inp.client_name.strip(),
        client_contact=inp.client_contact.strip(),
        input=inp,
        result=result,
    )
    await db.tds_checks.insert_one(check.model_dump())
    return check


@router.get("/tds/checks/{id}", response_model=TdsCheck)
async def get_check(id: str):
    doc = await db.tds_checks.find_one({"id": id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Check not found")
    return doc_to_check(doc)
