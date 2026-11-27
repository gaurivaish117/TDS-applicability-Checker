import { useMemo, useState } from "react";
import
{ useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import
{ Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead,
TableHeader, TableRow } from "@/components/ui/table";
import SiteHeader from
"@/components/SiteHeader";
import { apiGet } from "@/lib/api";
import type
{ NatureRule } from "@/lib/types";

export default function Rules() {
 const [q, setQ] =
useState("");
 const rulesQ = useQuery({ queryKey: ["rules"], queryFn: () =>
apiGet<NatureRule[]>("/rules") });

 const rows = useMemo(() => {
 const s =
q.trim().toLowerCase();
 const all = rulesQ.data ?? [];
 if (!s) return all;
 return
all.filter((r) =>
 [r.label, r.section_2025, r.old_section, r.rate_text, r.group,
r.statement_form].join(" ").toLowerCase().includes(s),
 );
 }, [q, rulesQ.data]);


return (
 <div className="min-h-screen bg-background">
             <SiteHeader />

<main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
                <div
className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">

<PARSED TEXT FOR PAGE: 49 / 50>
<div className="max-w-2xl">
               <p className="text-xs font-semibold uppercase
tracking-[0.18em] text-teal">Reference</p>
              <h1 className="mt-2 font-heading
text-4xl font-semibold tracking-tight text-slate-900">TDS rate chart — Income-tax Act,
2025</h1>
             <p className="mt-3 text-slate-600">
                Every payment type
the checker evaluates, with its Section 392 / 393 citation, the equivalent 1961 section, rate
and
            threshold. Without a valid PAN, the higher of the normal rate or 20% applies
(5% for goods and e-commerce).
               </p>
        </div>
         <div
className="relative w-full md:w-80">
             <Search className="absolute left-3
top-1/2 size-4 -translate-y-1/2 text-slate-400" />
           <Input data-testid="rules-search-
input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search 194C, rent,
10%…" className="pl-9" />
             </div>
       </div>

        <div className="mt-8
overflow-hidden rounded-xl border border-slate-200 bg-white">
                 <Table data-
testid="rules-table">
           <TableHeader>
            <TableRow className="bg-
slate-50">
             <TableHead>Payment</TableHead>
                       <TableHead>IT Act
2025</TableHead>
                  <TableHead>Earlier</TableHead>

<TableHead>Rate</TableHead>
                    <TableHead>Threshold</TableHead>

<TableHead>Statement</TableHead>
                    </TableRow>
               </TableHeader>

<TableBody>
               {rulesQ.isError && (
            <TableRow><TableCell colSpan={6}
className="py-10 text-center text-slate-500">Rate chart is temporarily
unavailable.</TableCell></TableRow>
                 )}
           {rulesQ.isPending && (

<TableRow><TableCell colSpan={6} className="py-10 text-center text-
slate-400">Loading…</TableCell></TableRow>
                     )}
           {rows.map((r) => (

<TableRow key={r.code} data-testid={`rule-row-${r.code}`} className="align-top">

<TableCell className="max-w-64 whitespace-normal">
                            <p
className="font-medium text-slate-900">{r.label}</p>
                       <p className="text-
xs text-slate-500">{r.group}{r.residency === "non_resident" ? " · Non-resident" :
""}</p>
              </TableCell>
             <TableCell className="whitespace-normal
font-mono text-xs text-slate-800">{r.section_2025}</TableCell>
                      <TableCell
className="font-mono text-xs text-slate-500">{r.old_section}</TableCell>

<TableCell className="max-w-48 whitespace-normal text-sm">{r.rate_text}</TableCell>

<TableCell className="max-w-56 whitespace-normal text-sm text-
slate-600">{r.threshold_text}</TableCell>
                 <TableCell className="max-w-48
whitespace-normal text-xs text-slate-500">{r.statement_form}</TableCell>

</TableRow>
               ))}
        {rulesQ.isSuccess && rows.length === 0 && (

<TableRow><TableCell colSpan={6} className="py-10 text-center text-slate-500">No
payment types match “{q}”.</TableCell></TableRow>
                     )}
         </TableBody>

</Table>
         </div>
      </main>
 </div>

);
}
