import hmac
import os
import re
from datetime import datetime, timedelta, timezone
from typing import Optional

import jwt
from fastapi import APIRouter, Cookie, Depends, HTTPException, Response

from lib.db import db
from lib.tds_rules import NATURE_MAP
from models.tds import AdminLogin, AdminSession, AdminStats, CountItem, TdsCheck
from routers.tds import doc_to_check

router = APIRouter(prefix="/admin")
COOKIE = "advisor_session"
TTL_HOURS = 12


def _secret() -> str:
    return os.environ.get("ADMIN_SESSION_SECRET", "default-fallback-secret-for-dev")


def require_admin(advisor_session: Optional[str] = Cookie(default=None)) -> None:
    if not advisor_session:
        raise HTTPException(status_code=401, detail="Advisor login required")
    try:
        jwt.decode(advisor_session, _secret(), algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Session expired — enter PIN again")


@router.post("/login", response_model=AdminSession)
async def login(body: AdminLogin, response: Response):
    if not hmac.compare_digest(body.pin.strip(), os.environ.get("ADMIN_PIN", "")):
        raise HTTPException(status_code=401, detail="Incorrect PIN")
    token = jwt.encode(
        {"role": "advisor", "exp": datetime.now(timezone.utc) + timedelta(hours=TTL_HOURS)},
        _secret(),
        algorithm="HS256",
    )
    response.set_cookie(COOKIE, token, httponly=True, samesite="lax", max_age=TTL_HOURS * 3600, path="/")
    return AdminSession(authenticated=True)


@router.post("/logout", response_model=AdminSession)
async def logout(response: Response):
    response.delete_cookie(COOKIE, path="/")
    return AdminSession(authenticated=False)


@router.get("/me", response_model=AdminSession, dependencies=[Depends(require_admin)])
async def me():
    return AdminSession(authenticated=True)


@router.get("/checks", response_model=list[TdsCheck], dependencies=[Depends(require_admin)])
async def list_checks(q: str = "", status: str = "", nature: str = ""):
    query: dict = {}
    if q.strip():
        rx = {"$regex": re.escape(q.strip()), "$options": "i"}
        query["$or"] = [
            {"client_name": rx},
            {"client_contact": rx},
            {"result.section_2025": rx},
            {"result.nature_label": rx},
        ]
    if status:
        query["result.status"] = status
    if nature:
        query["input.nature"] = nature
    docs = await db.tds_checks.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [doc_to_check(d) for d in docs]


@router.delete("/checks/{id}", response_model=AdminSession, dependencies=[Depends(require_admin)])
async def delete_check(id: str):
    res = await db.tds_checks.delete_one({"id": id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Check not found")
    return AdminSession(authenticated=True)


@router.get("/stats", response_model=AdminStats, dependencies=[Depends(require_admin)])
async def stats():
    docs = await db.tds_checks.find(
        {},
        {
            "_id": 0,
            "client_name": 1,
            "input.amount": 1,
            "input.nature": 1,
            "result.status": 1,
            "result.tds_amount": 1,
        },
    ).to_list(10000)

    counts: dict[str, int] = {}
    by_status = {"applicable": 0, "not_applicable": 0, "review": 0}
    for d in docs:
        by_status[d["result"]["status"]] = by_status.get(d["result"]["status"], 0) + 1
        code = d["input"]["nature"]
        counts[code] = counts.get(code, 0) + 1
    by_nature = sorted(
        (
            CountItem(key=k, label=NATURE_MAP.get(k, {}).get("label", k), count=v)
            for k, v in counts.items()
        ),
        key=lambda c: -c.count,
    )

    return AdminStats(
        total_checks=len(docs),
        applicable=by_status["applicable"],
        not_applicable=by_status["not_applicable"],
        review=by_status["review"],
        total_tds=sum(d["result"]["tds_amount"] for d in docs),
        total_amount=sum(d["input"]["amount"] for d in docs),
        unique_clients=len({d["client_name"].strip().lower() for d in docs}),
        by_nature=by_nature[:8],
    )
