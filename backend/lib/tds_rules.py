"""TDS applicability engine — Income-tax Act, 2025
(in force from 1 April 2026).

Deterministic rules: Section 392 (salary), Section
393(1) Table (residents),
393(2) Table (non-residents), 393(3) Table (special
<PARSED TEXT FOR PAGE: 28 / 50>
payments), 393(6) declarations,
395 lower-deduction certificates and 397(2) higher
rate where PAN is not furnished.
Form numbers follow the Income-tax Rules,
2026.
"""

from __future__ import annotations

import calendar
from
dataclasses import dataclass, field
from datetime import date,
timedelta

FORM_140 = "Form 140 (erstwhile 26Q)"
FORM_138 = "Form 138
(erstwhile 24Q)"
FORM_144 = "Form 144 (erstwhile 27Q)"
FORM_141 = "Form 141
challan-cum-statement (erstwhile 26QB/26QC/26QD/26QE)"
CERT_131 = "Form 131
(erstwhile 16A)"
CERT_132 = "Form 132 (erstwhile 16B/16C/16D/16E)"
CERT_130 =
"Form 130 (erstwhile Form 16)"

NON_SPECIFIED =
"individual_huf_non_audit"


def _rule(code, label, group, residency, section, old,
rate, threshold, form, desc, fields=()):
        return {
      "code": code,
     "label":
label,
      "group": group,
       "residency": residency,
          "section_2025":
section,
        "old_section": old,
    "rate_text": rate,
        "threshold_text":
threshold,
        "statement_form": form,
          "description": desc,
      "fields":
list(fields),
   }


NATURES: list[dict] = [
      _rule("salary", "Salary to an
employee", "Employment", "resident", "Section 392", "Sec 192",
              "Average
rate on estimated annual income (new regime default)",
                   "Income above
rebate limit (₹12 lakh taxable)", FORM_138,
                 "Employer estimates the
employee's annual tax and deducts it monthly.", ["annual"]),
             _rule("contractor",
"Contract work / supply of labour", "Business payments", "resident",

"Section 393(1), Table Sl. No. 6(i)", "Sec 194C", "1% Individual/HUF payee · 2%
others",
         "₹30,000 single sum or ₹1,00,000 aggregate in the tax year",
FORM_140,
            "Payments to contractors and sub-contractors for any work,
including labour supply.",
          ["lower_cert"]),
       _rule("professional_fees",
"Fees for professional services", "Business payments", "resident",
              "Section
393(1), Table Sl. No. 6(iii)", "Sec 194J", "10%",
          "₹50,000 aggregate in the tax
year", FORM_140,
           "Legal, medical, CA, architecture, consultancy and other
professional fees.", ["lower_cert"]),
    _rule("technical_fees", "Fees for technical
services / call centre", "Business payments", "resident",
             "Section 393(1),
Table Sl. No. 6(iii)", "Sec 194J", "2%",
        "₹50,000 aggregate in the tax year",
FORM_140,
            "Technical (non-professional) services, call-centre operations, film
royalty.", ["lower_cert"]),
    _rule("director_remuneration", "Director's sitting
fee / remuneration", "Business payments", "resident",
               "Section 393(1), Table
Sl. No. 6(iii)", "Sec 194J", "10%", "Nil threshold", FORM_140,
           "Remuneration
or fees to a director, other than salary.", ["lower_cert"]),

_rule("commission_brokerage", "Commission or brokerage", "Business payments",
"resident",
        "Section 393(1), Table Sl. No. 1(ii)", "Sec 194H", "2%",

"₹20,000 aggregate in the tax year", FORM_140,
                 "Commission (other than
insurance commission) or brokerage.", ["lower_cert"]),

_rule("insurance_commission", "Insurance commission", "Business payments",
<PARSED TEXT FOR PAGE: 29 / 50>
"resident",
         "Section 393(1), Table Sl. No. 1(i)", "Sec 194D", "2% non-company
payee · 10% company",
             "₹20,000 aggregate in the tax year", FORM_140,

"Remuneration for soliciting or procuring insurance business.", ["declaration",
"lower_cert"]),
      _rule("rent_land_building", "Rent — land, building, furniture",
"Rent & property", "resident",
          "Section 393(1), Table Sl. No. 2", "Sec 194-I /
194-IB", "10% (specified payer) · 2% (others)",
           "₹50,000 for a month or part of
a month", FORM_140,
             "Rent for land, building, factory, furniture or fittings.",
["monthly", "declaration", "lower_cert"]),
      _rule("rent_plant_machinery",
"Rent — plant, machinery, equipment", "Rent & property", "resident",

"Section 393(1), Table Sl. No. 2", "Sec 194-I / 194-IB", "2%",
         "₹50,000 for a
month or part of a month", FORM_140,
                "Hire charges for plant, machinery,
equipment or vehicles.", ["monthly", "lower_cert"]),

_rule("property_purchase", "Purchase of immovable property", "Rent & property",
"resident",
         "Section 393(1), Table Sl. No. 3(i)", "Sec 194-IA", "1% of higher of
consideration or stamp duty value",
              "Consideration of ₹50,00,000 or more",
FORM_141,
             "Buying land (non-agricultural) or a building, flat or house from a
resident seller.",
        ["stamp_duty"]),
    _rule("compulsory_acquisition",
"Compensation on compulsory acquisition", "Rent & property", "resident",

"Section 393(1), Table Sl. No. 3(iii)", "Sec 194LA", "10%",
          "₹5,00,000
aggregate in the tax year", FORM_140,
              "Compensation for compulsory
acquisition of non-agricultural immovable property.", ["lower_cert"]),

_rule("purchase_of_goods", "Purchase of goods", "Goods & e-commerce",
"resident",
         "Section 393(1), Table Sl. No. 8(ii)", "Sec 194Q", "0.1% on amount
above ₹50 lakh",
           "₹50,00,000 aggregate purchases from the seller in the tax
year", FORM_140,
            "Buyer with turnover above ₹10 crore in the preceding year
purchasing goods.",
           ["buyer_turnover", "lower_cert"]),

_rule("ecommerce", "E-commerce sale / service via operator", "Goods & e-
commerce", "resident",
           "Section 393(1), Table Sl. No. 8(v)", "Sec 194-O",
"0.1% of gross amount", "Nil threshold",
            FORM_140, "E-commerce operator
paying a participant for goods sold or services provided.",
               ["lower_cert"]),

_rule("vda_transfer", "Transfer of virtual digital asset", "Goods & e-commerce",
"resident",
         "Section 393(1), Table Sl. No. 8(vi)", "Sec 194S", "1%", "Nil
threshold", FORM_140,
             "Consideration for transfer of crypto or other virtual
digital assets.", []),
   _rule("business_perquisite", "Business benefit or perquisite",
"Goods & e-commerce", "resident",
             "Section 393(1), Table Sl. No. 8(iv)", "Sec
194R", "10% of value",
          "₹20,000 aggregate in the tax year", FORM_140,

"Benefits or perquisites (cash or kind) arising from a resident's business or
profession.", []),
    _rule("interest", "Interest on deposits / loans", "Interest &
investments", "resident",
          "Section 393(1), Table Sl. No. 5(ii) / 5(iii)", "Sec
194A", "10% (rate in force)",
          "Bank: ₹50,000 (₹1,00,000 senior citizen) ·
<PARSED TEXT FOR PAGE: 30 / 50>
Others: ₹10,000", FORM_140,
            "Interest other than on securities — FDs,
recurring deposits, loans, advances.",
          ["senior_citizen", "declaration",
"lower_cert"]),
     _rule("interest_securities", "Interest on securities / bonds",
"Interest & investments", "resident",
         "Section 393(1), Table Sl. No. 5(i)", "Sec
193", "10% (rate in force)",
        "₹10,000 aggregate in the tax year", FORM_140,

"Interest on debentures, bonds and other securities.", ["declaration",
"lower_cert"]),
     _rule("dividend", "Dividend", "Interest & investments",
"resident",
        "Section 393(1), Table Sl. No. 7", "Sec 194", "10%",

"₹10,000 to an individual (non-cash) in the tax year", FORM_140,
              "Dividend
declared by a domestic company, including on preference shares.",

["declaration", "lower_cert"]),
    _rule("mf_units", "Income from mutual fund
units", "Interest & investments", "resident",
        "Section 393(1), Table Sl. No. 4(i)
", "Sec 194K", "10%", "₹10,000 aggregate in the tax year",
         FORM_140,
"Income distributed on units of a mutual fund.", ["declaration", "lower_cert"]),

_rule("partner_remuneration", "Salary / interest / commission to a partner",
"Special payments",
          "resident", "Section 393(3), Table Sl. No. 7", "Sec 194T",
"10%",
        "₹20,000 aggregate in the tax year", FORM_140,

"Remuneration, bonus, commission or interest paid by a firm to its partner.",
["lower_cert"]),
    _rule("lottery_winnings", "Winnings — lottery, game show,
betting", "Special payments", "resident",
         "Section 393(3), Table Sl. No. 1",
"Sec 194B", "30% (rate in force)",
        "₹10,000 for a single transaction",
FORM_140,
            "Winnings from lottery, crossword, card game or betting (other
than online games).", []),
     # --- non-residents: Section 393(2)

_rule("nr_interest", "Interest to a non-resident", "Non-resident payments",
"non_resident",
         "Section 393(2), Table Sl. No. 17", "Sec 195", "20% + cess (or
DTAA rate)", "No threshold",
          FORM_144, "Interest on loans or deposits
payable to a non-resident or foreign company.",
             ["dtaa", "lower_cert"]),

_rule("nr_royalty_fts", "Royalty / fees for technical services to non-resident", "Non-
resident payments",
           "non_resident", "Section 393(2), Table Sl. No. 17", "Sec
195", "20% + cess (or DTAA rate)",
          "No threshold", FORM_144, "Royalty,
licence fees, software, technical or consultancy fees abroad.",
            ["dtaa",
"lower_cert"]),
     _rule("nr_dividend", "Dividend to a non-resident", "Non-
resident payments", "non_resident",
           "Section 393(2), Table Sl. No. 17", "Sec
195", "20% + cess (or DTAA rate)", "No threshold",
          FORM_144, "Dividend
declared by an Indian company to a non-resident shareholder.",
                ["dtaa",
"lower_cert"]),
     _rule("nr_sportsman", "Non-resident sportsman / entertainer",
"Non-resident payments", "non_resident",
            "Section 393(2), Table Sl. No. 1",
"Sec 194E", "20% + cess", "No threshold", FORM_144,
            "Payments to non-
resident sportsmen, entertainers or sports associations.", ["dtaa"]),

_rule("nr_other", "Any other sum chargeable to tax", "Non-resident payments",
<PARSED TEXT FOR PAGE: 31 / 50>
"non_resident",
              "Section 393(2), Table Sl. No. 17", "Sec 195", "30% non-
company · 35% foreign company + cess",
                     "No threshold — only the portion
chargeable to tax in India", FORM_144,
                   "Business income, service fees or
other sums chargeable to tax in India.", ["dtaa", "lower_cert"]),
]

NATURE_MAP
= {n["code"]: n for n in NATURES}
DECLARATION_NATURES = {"interest",
"interest_securities", "dividend", "mf_units", "rent_land_building",

"insurance_commission"}
FORM_141_SECTIONS = {"2(i)", "3(i)", "6(ii)"}


def
inr(v: float) -> str:
      """Indian-grouped rupee string: 5000000 -> ₹50,00,000."""

neg = v < 0
       s = str(int(round(abs(v))))
      if len(s) > 3:
       head, tail = s[:-3],
s[-3:]
         parts = []
       while len(head) > 2:
          parts.insert(0, head[-2:])

head = head[:-2]
              if head:
        parts.insert(0, head)
         s = ",".join(parts) +
"," + tail
     return ("-" if neg else "") + "₹" + s


def pct(v: float) -> str:

return f"{v:g}%" if abs(v - round(v, 2)) < 1e-9 else f"{v:.2f}%"


@dataclass
class
Eval:
    applicable: bool | None # None -> needs advisor review
                   section: str

old_section: str
        rate: float = 0.0
    rate_basis: str = ""
     base: float = 0.0

threshold_text: str = ""
         threshold_limit: float | None = None
          cumulative: float
= 0.0
    reasons: list[str] = field(default_factory=list)
         notes: list[str] =
field(default_factory=list)
          form141: bool = False
       nopan_floor: float = 20.0

cess: bool = False
        statement_form: str = FORM_140
              certificate: str =
CERT_131


def _agg(amount: float, prior: float, limit: float, single: float | None =
None):
      """(crossed, base, total, catch_up_prior)."""
          total = prior + amount

if total > limit:
        if prior <= limit:
         return True, total, total, prior

return True, amount, total, 0.0
            if single is not None and amount > single:

return True, amount, total, 0.0
            return False, 0.0, total, 0.0


def _apply_agg(ev:
Eval, inp, limit: float, single: float | None = None, label: str = "") -> None:
             crossed,
base, total, catch = _agg(inp.amount, inp.prior_aggregate, limit, single)

ev.threshold_limit = limit
           ev.cumulative = total
      if crossed:
        ev.applicable =
True
           ev.base = base
        if single is not None and inp.amount > single and total
<= limit:
            ev.reasons.append(f"Single payment of {inr(inp.amount)} exceeds
the {inr(single)} per-sum limit.")
             else:
         ev.reasons.append(

f"Aggregate {label}for the tax year is {inr(total)}, above the {inr(limit)} threshold.")

if catch > 0:
           ev.reasons.append(
                  f"Threshold crossed with this
payment — TDS also applies on earlier payments of {inr(catch)} "
                             "(catch-
up). Exclude any amount on which TDS was already deducted.")
                       else:

ev.applicable = False
             ev.reasons.append(
            f"Aggregate {label}of
{inr(total)} is within the {inr(limit)} threshold"
                + (f" and the single sum is
within {inr(single)}." if single else "."))
            ev.notes.append("Track further
payments to this payee — TDS starts once the threshold is crossed.")


def
_new_regime_tax(taxable: float) -> float:
            slabs = [(400000, 0), (800000, 0.05),
(1200000, 0.10), (1600000, 0.15),
                (2000000, 0.20), (2400000, 0.25), (float("inf"),
<PARSED TEXT FOR PAGE: 32 / 50>
0.30)]
    tax, lower = 0.0, 0.0
    for upper, r in slabs:
      if taxable > lower:

tax += (min(taxable, upper) - lower) * r
           lower = upper
     if taxable <=
1200000:
        return 0.0
    return min(tax, taxable - 1200000) # marginal relief
over the rebate limit


def _evaluate(inp) -> Eval:
          n = inp.nature
     rule =
NATURE_MAP[n]
          specified = inp.payer_type != NON_SPECIFIED
             ind_payee =
inp.payee_type in ("individual", "huf")
       ev = Eval(applicable=None,
section=rule["section_2025"], old_section=rule["old_section"],

threshold_text=rule["threshold_text"], statement_form=rule["statement_form"])


def to_194m(kind: str) -> Eval:
           ev.section, ev.old_section = "Section 393(1), Table
Sl. No. 6(ii)", "Sec 194M"
       ev.threshold_text = "₹50,00,000 aggregate in the tax
year"
      ev.rate, ev.rate_basis = 2.0, "2% — individual/HUF payer not liable to
audit"
      ev.form141, ev.statement_form, ev.certificate = True, FORM_141,
CERT_132
          ev.reasons.append(
            f"Payer is an individual/HUF below audit
limits, so {kind} is tested under Sl. No. 6(ii) "
         "instead of the regular
provision.")
       _apply_agg(ev, inp, 5000000, label="paid to this payee ")

return ev

      if n == "salary":
      ev.statement_form, ev.certificate = FORM_138,
CERT_130
          taxable = max(0.0, inp.amount - 75000)
           tax =
_new_regime_tax(taxable) * 1.04
             ev.threshold_limit, ev.cumulative, ev.base =
1275000, inp.amount, taxable
             ev.reasons.append(
          f"Estimated taxable
salary {inr(taxable)} after ₹75,000 standard deduction (new regime default).")
                    if
tax <= 0:
         ev.applicable = False
           ev.reasons.append("Tax is nil after the
Section 156 rebate (taxable income up to ₹12 lakh).")
            else:
         ev.applicable
= True
          ev.rate = round(tax / inp.amount * 100, 2)
            ev.rate_basis =
"Average rate incl. 4% health & education cess"
               ev.base = inp.amount

ev.reasons.append(
               f"Annual tax incl. cess ≈ {inr(tax)} — deduct about
{inr(tax / 12)} per month.")
        ev.notes.append("Surcharge applies if income
exceeds ₹50 lakh; old regime may change the figure.")
               return ev

     if n ==
"contractor":
       if not specified:
         return to_194m("payment for contract
work")
       ev.rate = 1.0 if ind_payee else 2.0
        ev.rate_basis = "1% — payee is
an individual/HUF" if ind_payee else "2% — payee is not an individual/HUF"

_apply_agg(ev, inp, 100000, single=30000, label="paid to this contractor ")

ev.notes.append("No TDS on payments to a transporter owning ≤10 goods carriages
who furnishes a declaration with PAN.")
             return ev

    if n in
("professional_fees", "technical_fees", "director_remuneration"):
            if n ==
"director_remuneration":
               ev.rate, ev.rate_basis = 10.0, "10% — director's
remuneration"
            ev.applicable, ev.base, ev.threshold_limit, ev.cumulative =
True, inp.amount, 0, inp.amount
                ev.reasons.append("Director's remuneration
carries no threshold — TDS applies from the first rupee.")
                  return ev
      if
not specified:
          if n == "technical_fees":
           ev.applicable = False

ev.reasons.append("An individual/HUF payer below audit limits has no TDS
<PARSED TEXT FOR PAGE: 33 / 50>
obligation on technical fees.")
                return ev
        return
to_194m("professional fees")
           ev.rate = 10.0 if n == "professional_fees" else
2.0
      ev.rate_basis = "10% — professional services" if n == "professional_fees"
else "2% — technical services / call centre"
            _apply_agg(ev, inp, 50000,
label="fees to this payee ")
        return ev

       if n == "commission_brokerage":

if not specified:
         return to_194m("commission")
             ev.rate, ev.rate_basis =
2.0, "2% — commission or brokerage"
               _apply_agg(ev, inp, 20000,
label="commission to this payee ")
            return ev

     if n ==
"insurance_commission":
             company = inp.payee_type == "company"

ev.rate = 10.0 if company else 2.0
          ev.rate_basis = "10% — company payee" if
company else "2% — payee other than a company"
                   _apply_agg(ev, inp, 20000,
label="commission ")
         return ev

       if n in ("rent_land_building",
"rent_plant_machinery"):
            ev.threshold_limit, ev.cumulative = 50000,
inp.amount
          if specified:
        ev.section = "Section 393(1), Table Sl. No. 2(ii)
"
       ev.old_section = "Sec 194-I"
            ev.rate = 10.0 if n ==
"rent_land_building" else 2.0
            ev.rate_basis = ("10% — land, building or
furniture" if n == "rent_land_building"
                        else "2% — plant,
machinery or equipment")
             else:
        ev.section, ev.old_section = "Section
393(1), Table Sl. No. 2(i)", "Sec 194-IB"
          ev.rate, ev.rate_basis = 2.0, "2% —
rent paid by individual/HUF below audit limits"
                 ev.form141,
ev.statement_form, ev.certificate = True, FORM_141, CERT_132
                    if inp.amount >
50000:
         ev.applicable, ev.base = True, inp.amount

ev.reasons.append(f"Monthly rent of {inr(inp.amount)} exceeds ₹50,000 for the
month.")
      else:
         ev.applicable = False

ev.reasons.append(f"Monthly rent of {inr(inp.amount)} is within the ₹50,000 per-
month threshold.")
         return ev

       if n == "property_purchase":

ev.form141, ev.statement_form, ev.certificate = True, FORM_141, CERT_132

ev.threshold_limit, ev.cumulative = 5000000, inp.amount
                 sdv =
inp.stamp_duty_value or 0
             if inp.amount >= 5000000:
             ev.applicable =
True
         ev.base = max(inp.amount, sdv)
                 ev.rate, ev.rate_basis = 1.0, "1%
of consideration or stamp duty value, whichever is higher"

ev.reasons.append(f"Consideration of {inr(inp.amount)} is ₹50 lakh or more.")

if sdv > inp.amount:
              ev.reasons.append(f"Stamp duty value {inr(sdv)} is
higher, so TDS is computed on it.")
            else:
       ev.applicable = False

ev.reasons.append(f"Consideration of {inr(inp.amount)} is below ₹50 lakh.")

ev.notes.append("No TAN needed — buyer deposits via Form 141 using PAN.
Agricultural land is excluded. "
                    "For multiple buyers/sellers, the ₹50
lakh test applies to the total consideration.")
           return ev

    if n ==
"compulsory_acquisition":
           ev.rate, ev.rate_basis = 10.0, "10% —
compensation"
          _apply_agg(ev, inp, 500000, label="compensation ")

<PARSED TEXT FOR PAGE: 34 / 50>
return ev

       if n == "purchase_of_goods":
        ev.nopan_floor = 5.0

ev.threshold_limit = 5000000
            ev.cumulative = inp.prior_aggregate +
inp.amount
          if not inp.buyer_turnover_above_10cr:
                  ev.applicable =
False
          ev.reasons.append("Buyer's turnover did not exceed ₹10 crore in the
preceding year — no TDS on purchases.")
                  return ev
         ev.rate,
ev.rate_basis = 0.1, "0.1% on purchases above ₹50 lakh"
               excess = max(0.0,
ev.cumulative - 5000000) - max(0.0, inp.prior_aggregate - 5000000)
                  if excess >
0:
        ev.applicable, ev.base = True, excess
              ev.reasons.append(

f"Purchases from this seller total {inr(ev.cumulative)}; TDS applies on {inr(excess)}
above ₹50 lakh.")
         else:
          ev.applicable = False

ev.reasons.append(f"Purchases from this seller total {inr(ev.cumulative)} — within
₹50 lakh.")
        ev.notes.append("Not applicable where TDS/TCS is already applied
under another provision on the same transaction.")
               return ev

          if n ==
"ecommerce":
          ev.nopan_floor = 5.0
         ev.threshold_limit, ev.cumulative = 0,
inp.amount
          if inp.payer_type != "ecommerce_operator":
                 ev.applicable =
None
           ev.reasons.append("This provision applies only to e-commerce
operators — confirm the payer's role.")
               return ev
        ev.applicable, ev.base
= True, inp.amount
           ev.rate, ev.rate_basis = 0.1, "0.1% of gross amount of sales or
services"
        ev.reasons.append("E-commerce operator facilitating a participant's
sale — TDS on the gross amount.")
              if ind_payee:

ev.notes.append("Individual/HUF participants with small annual gross sales who
furnish PAN may be exempt — verify.")
               return ev

      if n == "vda_transfer":

      ev.applicable, ev.base, ev.threshold_limit, ev.cumulative = True, inp.amount, 0,
inp.amount
          ev.rate, ev.rate_basis = 1.0, "1% of consideration"

ev.reasons.append("Consideration for a virtual digital asset attracts TDS at 1%.")

ev.notes.append("Small-value exemptions for certain payers may apply under
Section 393(4) — verify.")
          return ev

     if n == "business_perquisite":
          if
not specified:
           ev.applicable = False
          ev.reasons.append("An
individual/HUF payer below audit limits is not required to deduct on business
perquisites.")
          return ev
         ev.rate, ev.rate_basis = 10.0, "10% of value of
benefit"
       _apply_agg(ev, inp, 20000, label="value of benefits ")

ev.notes.append("If the benefit is in kind, ensure tax is paid before releasing it.")

return ev

       if n == "interest":
     ev.rate, ev.rate_basis = 10.0, "10% — rate in
force for residents"
         if inp.payer_type == "bank":
           ev.section = "Section
393(1), Table Sl. No. 5(ii)"
          limit = 100000 if inp.senior_citizen else 50000

_apply_agg(ev, inp, limit, label="interest ")
          elif specified:
         ev.section =
"Section 393(1), Table Sl. No. 5(iii)"
           _apply_agg(ev, inp, 10000, label="interest
")
     else:
         ev.applicable = False
           ev.reasons.append("Interest paid
by an individual/HUF below audit limits is outside TDS.")
               return ev

        if n ==
"interest_securities":
        ev.rate, ev.rate_basis = 10.0, "10% — rate in force"

<PARSED TEXT FOR PAGE: 35 / 50>
_apply_agg(ev, inp, 10000, label="interest ")
          return ev

       if n == "dividend":

       if inp.payer_type != "company":
            ev.applicable = None

ev.reasons.append("Dividend TDS applies to a domestic company declaring dividend
— confirm the payer.")
              return ev
      ev.rate, ev.rate_basis = 10.0, "10% —
dividend"
        if inp.payee_type == "individual":
            _apply_agg(ev, inp, 10000,
label="dividend ")
          ev.notes.append("The ₹10,000 relief applies only where
dividend is paid otherwise than in cash.")
            else:
         ev.applicable, ev.base,
ev.threshold_limit, ev.cumulative = True, inp.amount, 0, inp.amount

ev.reasons.append("No threshold for non-individual shareholders.")
                     return
ev

     if n == "mf_units":
       ev.rate, ev.rate_basis = 10.0, "10% — mutual fund
income"
        _apply_agg(ev, inp, 10000, label="income ")
            return ev

           if n
== "partner_remuneration":
            if inp.payer_type != "firm_llp":

ev.applicable = None
           ev.reasons.append("This provision applies to payments
by a firm/LLP to its partners — confirm the payer.")
                return ev
          ev.rate,
ev.rate_basis = 10.0, "10% — partner remuneration / interest"
                _apply_agg(ev,
inp, 20000, label="payments to this partner ")
           return ev

       if n ==
"lottery_winnings":
        ev.threshold_limit, ev.cumulative = 10000, inp.amount

ev.rate, ev.rate_basis = 30.0, "30% — rate in force on winnings"
               if inp.amount >
10000:
          ev.applicable, ev.base = True, inp.amount

ev.reasons.append(f"Single winning of {inr(inp.amount)} exceeds ₹10,000.")

else:
        ev.applicable = False
           ev.reasons.append("Single winning is
within ₹10,000.")
       return ev

      # --- non-residents
      ev.statement_form =
FORM_144
       ev.threshold_limit, ev.cumulative = 0, inp.amount
             ev.applicable,
ev.base, ev.cess = True, inp.amount, True
          if n == "nr_other":
       company =
inp.payee_type == "company"
             ev.rate = 35.0 if company else 30.0

ev.rate_basis = ("35% foreign company" if company else "30% non-company") + " +
4% cess (rate in force)"
          ev.notes.append("Deduct only on the portion
chargeable to tax in India; obtain an order under the Act if unsure.")
             else:

ev.rate, ev.rate_basis = 20.0, "20% + 4% cess (rate in force)"

ev.reasons.append("Payments to non-residents have no threshold — TDS applies on
the sum chargeable to tax in India.")
        ev.notes.append("Surcharge may apply
above ₹50 lakh / ₹1 crore depending on payee status.")
            return ev


def
_deposit_due(d: date, form141: bool) -> date:
          if form141:
       last = date(d.year,
d.month, calendar.monthrange(d.year, d.month)[1])
                 return last +
timedelta(days=30)
       if d.month == 3:
         return date(d.year, 4, 30)
     y, m =
(d.year + 1, 1) if d.month == 12 else (d.year, d.month + 1)
         return date(y, m,
7)


def _statement_due(d: date) -> date:
          if d.month in (4, 5, 6):
         return
date(d.year, 7, 31)
    if d.month in (7, 8, 9):
       return date(d.year, 10, 31)
         if
d.month in (10, 11, 12):
       return date(d.year + 1, 1, 31)
        return date(d.year, 5,
31)


def _fmt(d: date) -> str:
      return d.strftime("%d %b %Y")


def
<PARSED TEXT FOR PAGE: 36 / 50>
compute(inp, txn_date: date) -> dict:
       rule = NATURE_MAP[inp.nature]
             ev =
_evaluate(inp)
      higher = False
    ind_payee = inp.payee_type in ("individual",
"huf")

   if ev.applicable and inp.declaration_submitted and inp.nature in
DECLARATION_NATURES and ind_payee:
                    ev.applicable = False

ev.reasons.append("Payee has furnished a no-deduction declaration (erstwhile Form
15G/15H) under Section 393(6).")
          ev.notes.append("Declarations are invalid if
the payee's estimated income exceeds the exemption limit — keep them on file.")


rate = 0.0
   if ev.applicable:
       rate = ev.rate * (1.04 if ev.cess else 1.0)
          if
inp.lower_cert_rate is not None and inp.pan_available:
                 rate =
inp.lower_cert_rate
            ev.rate_basis = f"{pct(rate)} — lower/nil deduction
certificate under Section 395"
            ev.reasons.append("Rate taken from the
payee's Section 395 certificate (within its validity and limit).")
         elif
inp.payee_residency == "non_resident" and inp.trc_form10f and inp.dtaa_rate is not
None:
         if inp.dtaa_rate < rate:
              rate = inp.dtaa_rate

ev.rate_basis = f"{pct(rate)} — treaty (DTAA) rate, beneficial to payee"

ev.reasons.append("Payee holds a Tax Residency Certificate and Form 10F —
beneficial DTAA rate applied.")
            else:
           ev.reasons.append("DTAA
rate is not lower than the domestic rate — domestic rate applied.")
                if not
inp.pan_available:
            nr_exempt = (inp.payee_residency == "non_resident" and
inp.trc_form10f
                    and inp.nature in ("nr_interest", "nr_royalty_fts",
"nr_dividend"))
         if nr_exempt:
              ev.notes.append("Higher no-PAN
rate is relaxed for non-residents furnishing TRC, address and tax ID.")
                     elif
rate < ev.nopan_floor or inp.lower_cert_rate is not None:
                  rate = max(ev.rate
* (1.04 if ev.cess else 1.0), ev.nopan_floor)
             higher = True

ev.rate_basis = f"{pct(rate)} — higher rate as PAN not furnished (Section 397(2))"

ev.reasons.append(
                  f"PAN not furnished/inoperative — deduct at the
higher of the normal rate or {pct(ev.nopan_floor)}.")
            rate = round(rate, 4)


tds = round(ev.base * rate / 100) if ev.applicable else 0
       net = inp.amount - tds


if ev.applicable:
      status = "applicable"
        headline = f"Deduct TDS at
{pct(rate)} — {ev.section}"
     elif ev.applicable is False:
        status =
"not_applicable"
       headline = "No TDS required on this transaction"
            else:

status = "review"
      headline = "Needs advisor review before deciding"


compliance: list[dict] = []
    due = None
      if ev.applicable:
      due =
_deposit_due(txn_date, ev.form141)
            compliance.append({"label": "When to
deduct", "value": "At credit or payment, whichever is earlier"
                            if not
ev.form141 else "At the time of payment / credit"})

compliance.append({"label": "Deposit by", "value": _fmt(due)})
               if
ev.form141:
           compliance.append({"label": "File", "value": f"{FORM_141} by
{_fmt(due)}"})
         compliance.append({"label": "TAN", "value": "Not required
— PAN-based challan"})
          else:
        compliance.append({"label": "Quarterly
<PARSED TEXT FOR PAGE: 37 / 50>
statement",
                      "value": f"{ev.statement_form} by
{_fmt(_statement_due(txn_date))}"})
             compliance.append({"label": "TAN",
"value": "Required"})
        compliance.append({"label": "Certificate to payee",
"value": ev.certificate})
       if inp.payee_residency == "non_resident":

compliance.append({"label": "Remittance", "value": "Form 145 (ex-15CA) & Form
146 (ex-15CB) before remitting"})
          ev.notes.append("Late deduction attracts
interest at 1% p.m.; late deposit at 1.5% p.m. (Section 398).")

        if txn_date <
date(2026, 4, 1):
       ev.notes.insert(0, "Transaction dated before 1 Apr 2026 is
governed by the Income-tax Act, 1961 — "
                         "the equivalent old section
is shown for reference.")

       return {
     "status": status,
     "headline":
headline,
      "nature_code": inp.nature,
           "nature_label": rule["label"],

"section_2025": ev.section,
        "old_section": ev.old_section,
       "rate_percent":
rate,
     "rate_basis": ev.rate_basis,
       "threshold_text": ev.threshold_text,

"threshold_limit": ev.threshold_limit,
        "cumulative_amount": ev.cumulative,

"threshold_crossed": bool(ev.applicable),
            "taxable_base": ev.base if
ev.applicable else 0,
         "tds_amount": tds,
      "net_payable": net,

"higher_rate_no_pan": higher,
          "reasons": ev.reasons,
        "notes": ev.notes,

     "compliance": compliance,
          "deposit_due_date": due.isoformat() if due
else None,
      "statement_form": FORM_141 if ev.form141 else ev.statement_form,

     "transaction_date": txn_date.isoformat(),

}
