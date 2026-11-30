// Hand-written mirrors of backend/models/tds.py — keep in sync.

export type PayerType =
  | "individual_huf_non_audit"
  | "individual_huf_audit"
  | "company"
  | "firm_llp"
  | "trust_aop"
  | "government"
  | "bank"
  | "ecommerce_operator";

export type PayeeType = "individual" | "huf" | "company" | "firm_llp" | "other";
export type Residency = "resident" | "non_resident";
export type CheckStatus = "applicable" | "not_applicable" | "review";

export interface CheckInput {
  client_name: string;
  client_contact: string;
  payer_type: PayerType;
  payee_residency: Residency;
  payee_type: PayeeType;
  pan_available: boolean;
  nature: string;
  amount: number;
  prior_aggregate: number;
  transaction_date: string | null;
  senior_citizen: boolean;
  declaration_submitted: boolean;
  buyer_turnover_above_10cr: boolean;
  stamp_duty_value: number;
  lower_cert_rate: number | null;
  dtaa_rate: number | null;
  trc_form10f: boolean;
}

export interface ComplianceItem {
  label: string;
  value: string;
}

export interface CheckResult {
  status: CheckStatus;
  headline: string;
  nature_code: string;
  nature_label: string;
  section_2025: string;
  old_section: string;
  rate_percent: number;
  rate_basis: string;
  threshold_text: string;
  threshold_limit: number | null;
  cumulative_amount: number;
  threshold_crossed: boolean;
  taxable_base: number;
  tds_amount: number;
  net_payable: number;
  higher_rate_no_pan: boolean;
  reasons: string[];
  notes: string[];
  compliance: ComplianceItem[];
  deposit_due_date: string | null;
  statement_form: string;
  transaction_date: string;
}

export interface TdsCheck {
  id: string;
  created_at: string;
  client_name: string;
  client_contact: string;
  input: CheckInput;
  result: CheckResult;
}

export interface NatureRule {
  code: string;
  label: string;
  group: string;
  residency: Residency;
  section_2025: string;
  old_section: string;
  rate_text: string;
  threshold_text: string;
  statement_form: string;
  description: string;
  fields: string[];
}

export interface AdminSession {
  authenticated: boolean;
}

export interface CountItem {
  key: string;
  label: string;
  count: number;
}

export interface AdminStats {
  total_checks: number;
  applicable: number;
  not_applicable: number;
  review: number;
  total_tds: number;
  total_amount: number;
  unique_clients: number;
  by_nature: CountItem[];
}

export const PAYER_LABELS: Record<PayerType, string> = {
  individual_huf_non_audit: "Individual / HUF — below audit limits",
  individual_huf_audit: "Individual / HUF — turnover above audit limits",
  company: "Company",
  firm_llp: "Partnership firm / LLP",
  trust_aop: "Trust / AOP / BOI / Society",
  government: "Government / local authority",
  bank: "Bank / co-op bank / post office",
  ecommerce_operator: "E-commerce operator",
};

export const PAYEE_LABELS: Record<PayeeType, string> = {
  individual: "Individual",
  huf: "Hindu Undivided Family (HUF)",
  company: "Company",
  firm_llp: "Firm / LLP",
  other: "Trust / AOP / others",
};

export const STATUS_LABELS: Record<CheckStatus, string> = {
  applicable: "TDS applicable",
  not_applicable: "No TDS",
  review: "Needs review",
};
