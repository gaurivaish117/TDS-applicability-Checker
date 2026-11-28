import uuid
from datetime import datetime, timezone
from typing import Literal, Optional

from pydantic import BaseModel, Field

PayerType = Literal[
    "individual_huf_non_audit",
    "individual_huf_audit",
    "company",
    "firm_llp",
    "trust_aop",
    "government",
    "bank",
    "ecommerce_operator",
]
PayeeType = Literal["individual", "huf", "company", "firm_llp", "other"]
Status = Literal["applicable", "not_applicable", "review"]


class CheckInput(BaseModel):
    client_name: str = Field(min_length=1, max_length=120)
    client_contact: str = Field(default="", max_length=160)
    payer_type: PayerType
    payee_residency: Literal["resident", "non_resident"]
    payee_type: PayeeType
    pan_available: bool = True
    nature: str
    amount: float = Field(gt=0)
    prior_aggregate: float = Field(default=0, ge=0)
    transaction_date: Optional[str] = None  # YYYY-MM-DD; defaults to today (IST)
    senior_citizen: bool = False
    declaration_submitted: bool = False
    buyer_turnover_above_10cr: bool = False
    stamp_duty_value: float = Field(default=0, ge=0)
    lower_cert_rate: Optional[float] = Field(default=None, ge=0, le=100)
    dtaa_rate: Optional[float] = Field(default=None, ge=0, le=100)
    trc_form10f: bool = False


class ComplianceItem(BaseModel):
    label: str
    value: str


class CheckResult(BaseModel):
    status: Status
    headline: str
    nature_code: str
    nature_label: str
    section_2025: str
    old_section: str
    rate_percent: float
    rate_basis: str
    threshold_text: str
    threshold_limit: Optional[float] = None
    cumulative_amount: float
    threshold_crossed: bool
    taxable_base: float
    tds_amount: float
    net_payable: float
    higher_rate_no_pan: bool
    reasons: list[str]
    notes: list[str]
    compliance: list[ComplianceItem]
    deposit_due_date: Optional[str] = None
    statement_form: str
    transaction_date: str


class TdsCheck(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    client_name: str
    client_contact: str = ""
    input: CheckInput
    result: CheckResult


class NatureRule(BaseModel):
    code: str
    label: str
    group: str
    residency: Literal["resident", "non_resident"]
    section_2025: str
    old_section: str
    rate_text: str
    threshold_text: str
    statement_form: str
    description: str
    fields: list[str]


class AdminLogin(BaseModel):
    pin: str = Field(min_length=1, max_length=32)


class AdminSession(BaseModel):
    authenticated: bool


class CountItem(BaseModel):
    key: str
    label: str
    count: int


class AdminStats(BaseModel):
    total_checks: int
    applicable: int
    not_applicable: int
    review: int
    total_tds: float
    total_amount: float
    unique_clients: int
    by_nature: list[CountItem]
