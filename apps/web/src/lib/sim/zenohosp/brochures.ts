/**
 * The three stakeholder brochures generated from zenohosp-brochure.pdf (CEO, Product Manager,
 * Developer). Pre-built and stored; the Generate flow reveals the ones the author selects.
 *
 * Every block cites ZenoHosp source chunks (`zh_*`, see ./source.ts). Nothing here goes beyond
 * the source: no prices, client names, percentages or uptime. Where the source is silent, the
 * brochure says so in a "Not in the source" callout. Copy uses corrected spelling; the module
 * count follows the module map on pp. 4–5 (nine subdomains), not the cover's "8".
 */
import type { Block, ChartDatum, ChartKind, Page } from "@/lib/types";
import type { BrochureVersion, SimBrochure } from "../types";
import { ZH_AUTHOR, ZH_DOC_ID, ZH_ROLES, type ZhRoleId } from "./constants";

const GENERATED_AT = "2026-12-20T10:05:00+05:30";

// ------------------------------------------------------------------ block helpers (as in seed/brochure.ts)

const h = (id: string, text: string, chunks: string[], level: 1 | 2 | 3 = 2): Block => ({
  id,
  type: "heading",
  content: { text, level },
  source_chunk_ids: chunks,
  locked: false,
});
const p = (id: string, html: string, chunks: string[]): Block => ({
  id,
  type: "text",
  content: { html },
  source_chunk_ids: chunks,
  locked: false,
});
const ul = (id: string, items: string[], chunks: string[], ordered = false): Block => ({
  id,
  type: "list",
  content: { items, ordered },
  source_chunk_ids: chunks,
  locked: false,
});
const metric = (id: string, label: string, value: string, chunks: string[], note?: string): Block => ({
  id,
  type: "metric",
  content: { label, value, note },
  source_chunk_ids: chunks,
  locked: false,
});
const table = (id: string, columns: string[], rows: string[][], chunks: string[], caption?: string): Block => ({
  id,
  type: "table",
  content: { columns, rows, caption },
  source_chunk_ids: chunks,
  locked: false,
});
const callout = (id: string, tone: "info" | "warning" | "success", title: string, body: string, chunks: string[]): Block => ({
  id,
  type: "callout",
  content: { tone, title, body },
  source_chunk_ids: chunks,
  locked: false,
});
const chart = (id: string, title: string, data: { label: string; value: number }[], chunks: string[]): Block => ({
  id,
  type: "chart",
  content: { kind: "bar", title, data },
  source_chunk_ids: chunks,
  locked: false,
});

/** Prebuilt visual (steps, donut, progress…) — see components/brochure/VisualBlocks. */
const viz = (id: string, kind: ChartKind, title: string, data: ChartDatum[], chunks: string[], unit?: string): Block => ({
  id,
  type: "chart",
  content: { kind, title, data, ...(unit ? { unit } : {}) },
  source_chunk_ids: chunks,
  locked: false,
});
const step = (label: string, note?: string): ChartDatum => ({ label, value: 0, ...(note ? { note } : {}) });

const page = (role: ZhRoleId, key: string, title: string, order: number, blocks: Block[]): Page => ({
  id: `zp_${role}_${key}`,
  title,
  order,
  role_tags: [ZH_ROLES.find((r) => r.id === role)!.label],
  blocks,
});

/** All module-map chunks (pp. 4–5). */
const MODULE_MAP = ["zh_04_01", "zh_04_02", "zh_05_01", "zh_05_02", "zh_05_03", "zh_05_04", "zh_05_05", "zh_05_06", "zh_05_07"];

/** The title "Not in the source" marks callouts the release checklist looks for. */
export const NOT_IN_SOURCE_PREFIX = "Not in the source";

// ------------------------------------------------------------------ CEO — the business case

const CEO: Page[] = [
  page("ceo", "overview", "One OS for the hospital", 1, [
    h("zb_ceo_ov_h", "Run your hospital on one OS", ["zh_01_01", "zh_17_01"], 1),
    p(
      "zb_ceo_ov_p",
      "<p>ZenoHosp brings the clinical, operational and financial sides of a hospital into one connected platform: from patient registration to discharge, from OT scheduling to inventory, and from billing to GST reporting, working together in real time.</p>",
      ["zh_02_02"],
    ),
    metric("zb_ceo_ov_m1", "Connected modules", "9", MODULE_MAP, "HMS, Lab, Pharmacy, OT, Inventory, Assets, Finance, People and Directory"),
    metric("zb_ceo_ov_m2", "Login for everything", "1", ["zh_01_02", "zh_05_07"], "One identity across every module"),
    metric("zb_ceo_ov_m3", "Manual re-entry", "0", ["zh_01_02", "zh_07_01"], "As stated by ZenoHosp"),
    viz(
      "zb_ceo_ov_v",
      "steps",
      "One platform, end to end",
      [step("Registration", "UHID in HMS"), step("OT and wards", "Scheduling and care"), step("Inventory", "Stock per store"), step("Billing", "OPD, IPD, ambulance"), step("GST reporting", "Returns from Finance")],
      ["zh_02_02"],
    ),
    callout(
      "zb_ceo_ov_c",
      "info",
      "Built from ground reality",
      "The team has hands-on experience with hospital infrastructure, OT set-ups, equipment and day-to-day operations, and built the product around where hospitals lose time and money.",
      ["zh_02_03"],
    ),
  ]),
  page("ceo", "problem", "Where money leaks", 2, [
    h("zb_ceo_pr_h", "Disconnected systems are where money leaks", ["zh_03_01"]),
    p(
      "zb_ceo_pr_p",
      "<p>Most hospitals run on disconnected systems, and critical decisions are made on incomplete data. The result is delays, revenue leakage and a constant dependency on manual processes.</p>",
      ["zh_02_01"],
    ),
    table(
      "zb_ceo_pr_t",
      ["Today", "With ZenoHosp"],
      [
        ["OPD in one system", "HMS: one record per patient, from walk-in to discharge"],
        ["Billing in another", "Consolidated billing across OPD, IPD and ambulance"],
        ["Inventory in Excel", "One inventory engine with real-time stock per store"],
        ["OT on phone calls", "OT booking with conflict detection and a live board"],
        ["Finance in Tally", "Auto journal entries, GST returns, P&L and cash flow"],
      ],
      ["zh_03_01", "zh_06_01", "zh_13_01", "zh_07_01", "zh_07_04", "zh_10_01", "zh_05_06"],
      "The five gaps named on p. 3 of the source, and the module that closes each one",
    ),
  ]),
  page("ceo", "finance", "Financial visibility and GST", 3, [
    h("zb_ceo_fi_h", "Every rupee, one dashboard", ["zh_12_01"]),
    p(
      "zb_ceo_fi_p",
      "<p>Finance gives real-time visibility into the hospital’s financial health: revenue, expenses, vendor payments and cash flow. Multiple bank accounts are connected, with the total balance tracked live.</p>",
      ["zh_12_01"],
    ),
    metric("zb_ceo_fi_m1", "GST returns covered", "4", ["zh_05_06"], "GSTR-1, GSTR-2B, GSTR-3B and GSTR-9"),
    metric("zb_ceo_fi_m2", "Billing streams", "3", ["zh_13_01"], "OPD, IPD and ambulance, tracked separately"),
    viz(
      "zb_ceo_fi_v",
      "steps",
      "GST returns generated from the books",
      [step("GSTR-1", "Outward supplies"), step("GSTR-2B", "Input tax credit"), step("GSTR-3B", "Monthly summary"), step("GSTR-9", "Annual return")],
      ["zh_05_06"],
    ),
    ul(
      "zb_ceo_fi_l",
      [
        "P&L, balance sheet and cash flow, with department and staff cost reports",
        "Every vendor payment tracked as paid, pending or overdue",
        "Bank accounts and reconciliation in the same system",
        "Daily operational expenses logged: utilities, housekeeping, consumables",
      ],
      ["zh_05_06", "zh_13_01"],
    ),
  ]),
  page("ceo", "ot-billing", "OT to billing: nothing is missed", 4, [
    h("zb_ceo_ot_h", "From operating theatre to invoice, nothing is missed", ["zh_11_01"]),
    ul(
      "zb_ceo_ot_l",
      [
        "Surgery planning: OT booked, consumables estimated, team assigned",
        "During surgery: consumables tracked in real time, implants linked to the patient",
        "Automatic inventory deduction: stock reduces instantly, with no post-entry changes",
        "Billing integration: every used item is pushed to billing, so no charge is missed",
        "Profit visibility: cost of each surgery, revenue against expense, by department",
      ],
      ["zh_11_01"],
      true,
    ),
    viz(
      "zb_ceo_ot_v",
      "steps",
      "Surgery to invoice",
      [step("Plan", "OT booked, team assigned"), step("Operate", "Consumables tracked live"), step("Deduct", "Stock reduces instantly"), step("Bill", "Every item pushed to billing"), step("Profit", "Cost vs revenue per surgery")],
      ["zh_11_01"],
    ),
    callout(
      "zb_ceo_ot_c",
      "success",
      "Instant billing handoff",
      "The moment a case is completed, procedure charges are calculated and the invoice goes straight to billing. Zero delay, zero manual entry.",
      ["zh_10_03"],
    ),
  ]),
  page("ceo", "people", "People and compliance", 5, [
    h("zb_ceo_pe_h", "People, payroll and compliance under control", ["zh_16_01", "zh_16_02"]),
    p(
      "zb_ceo_pe_p",
      "<p>ZenoPeople manages the whole workforce, including doctors, nurses, admin staff, housekeeping and external consultants: staff directory, daily attendance and leave with manager approval.</p>",
      ["zh_16_01"],
    ),
    ul(
      "zb_ceo_pe_l",
      [
        "Monthly payroll that accounts for attendance, leave, deductions and allowances",
        "Indian statutory requirements covered, including PF, ESI and PT",
        "Narcotic and Schedule H log at the pharmacy",
        "Pharmacy sales ledger that is audit-ready at any time",
        "Annual maintenance contracts tracked before they lapse",
      ],
      ["zh_16_02", "zh_05_04", "zh_15_01", "zh_08_02"],
    ),
  ]),
  page("ceo", "next", "Next step", 6, [
    h("zb_ceo_nx_h", "See it on your hospital’s workflow", ["zh_17_01"]),
    p(
      "zb_ceo_nx_p",
      "<p>Request a live demo. ZenoHosp walks you through every module, tailored to your hospital’s exact workflow, from the first patient to GST filing.</p><p>Contact: hi@zenohosp.com · Chennai</p>",
      ["zh_17_01"],
    ),
    callout(
      "zb_ceo_nx_c",
      "warning",
      `${NOT_IN_SOURCE_PREFIX}: pricing — ask ZenoHosp`,
      "The brochure doesn’t state pricing, licensing, implementation cost or timelines. Ask for a quote during the demo.",
      ["zh_17_01"],
    ),
  ]),
];

// ------------------------------------------------------------------ Product Manager — modules and workflows

const PM: Page[] = [
  page("pm", "modules", "Module map", 1, [
    h("zb_pm_mo_h", "Nine connected modules, one login", ["zh_05_07"], 1),
    p(
      "zb_pm_mo_p",
      "<p>Each module runs on its own subdomain and shares one identity through Directory. The cover counts eight modules; the module map on pages 4–5 lists nine, including Directory.</p>",
      ["zh_01_02", "zh_05_07"],
    ),
    table(
      "zb_pm_mo_t",
      ["Module", "What it covers"],
      [
        ["HMS", "Registration and UHID, OPD queue, EMR, prescriptions, beds, discharge"],
        ["Lab", "Test catalogues, panels, critical value alerts, PDF reports"],
        ["Pharmacy", "POS counter, prescription pull, FEFO stock, GST invoicing"],
        ["OT", "Booking with conflict detection, team, intra-op notes, live board"],
        ["Inventory", "Vendors, POs, GRN, 3-way match, multi-store stock, expiry"],
        ["Assets", "QR/barcode tagging, transfers, maintenance, AMC"],
        ["Finance", "Chart of accounts, journals, GST returns, ledgers, reports"],
        ["People", "Staff, attendance, leave, appraisals, payroll"],
        ["Directory", "Centralised users, login and app enable/disable"],
      ],
      MODULE_MAP,
      "From the module map, pp. 4–5",
    ),
    chart(
      "zb_pm_mo_c",
      "Features listed per module",
      [
        { label: "HMS", value: 10 },
        { label: "Finance", value: 10 },
        { label: "Inventory", value: 8 },
        { label: "Assets", value: 7 },
        { label: "Pharmacy", value: 7 },
        { label: "OT", value: 7 },
        { label: "Lab", value: 4 },
        { label: "People", value: 4 },
        { label: "Directory", value: 3 },
      ],
      MODULE_MAP,
    ),
    viz(
      "zb_pm_mo_v",
      "donut",
      "Share of listed features by area",
      [
        { label: "Clinical", value: 21, note: "HMS, Lab, Pharmacy" },
        { label: "Operations", value: 22, note: "OT, Inventory, Assets" },
        { label: "Finance", value: 10 },
        { label: "People and access", value: 7, note: "People, Directory" },
      ],
      MODULE_MAP,
      "features",
    ),
  ]),
  page("pm", "journey", "Patient journey", 2, [
    h("zb_pm_jo_h", "One patient, one record, across departments", ["zh_06_01"]),
    ul(
      "zb_pm_jo_l",
      [
        "HMS: the patient is registered with a UHID; an appointment is booked by patient, doctor and slot",
        "Consultation: the doctor works in the electronic medical record and writes a digital prescription",
        "Lab: tests and radiology ordered in HMS flow straight into the lab queue",
        "Results: every report is tagged to the UHID and shows in the patient’s HMS record",
        "Pharmacy: OPD prescriptions appear instantly in the pharmacy queue; IPD ones go to the ward queue, oldest first",
        "Discharge: discharge summary in HMS, discharge medication kit from Pharmacy",
      ],
      ["zh_04_01", "zh_06_02", "zh_09_02", "zh_09_03", "zh_14_01", "zh_05_04"],
      true,
    ),
    viz(
      "zb_pm_jo_v",
      "steps",
      "Patient journey at a glance",
      [step("Register", "UHID and appointment"), step("Consult", "EMR and e-prescription"), step("Lab", "Orders flow to the queue"), step("Results", "Tagged to the UHID"), step("Pharmacy", "Prescription pulled"), step("Discharge", "Summary and med kit")],
      ["zh_04_01", "zh_06_02", "zh_09_02", "zh_09_03", "zh_14_01", "zh_05_04"],
    ),
    callout(
      "zb_pm_jo_c",
      "info",
      "One point of entry",
      "Orders and prescriptions travel digitally from the doctor’s screen to the lab and pharmacy. No phone calls, no paper forms, no manual re-entry.",
      ["zh_09_01", "zh_09_02", "zh_14_01"],
    ),
  ]),
  page("pm", "inventory", "Inventory and smart routing", 3, [
    h("zb_pm_in_h", "One inventory engine for every department", ["zh_07_01"]),
    p(
      "zb_pm_in_p",
      "<p>Each department gets its own store (General Store, Pharmacy, OT Supplies, Housekeeping), managing its own stock. Purchase orders, GRN, vendors and PO bill reconciliation run without leaving the system.</p>",
      ["zh_07_02"],
    ),
    table(
      "zb_pm_in_t",
      ["Product tagged as", "Flows into"],
      [
        ["Pharmacy", "The Pharmacy module"],
        ["Asset", "The Assets module, with allocation, transfers and maintenance"],
      ],
      ["zh_07_03", "zh_08_01"],
      "Smart product routing: tag once, no manual sync, no duplication",
    ),
    ul(
      "zb_pm_in_l",
      ["Real-time stock levels per store", "Low stock alerts before a crisis hits", "Expiry management (FEFO)", "Complete dispense audit trail"],
      ["zh_07_04", "zh_04_02"],
    ),
  ]),
  page("pm", "ot", "OT case pipeline", 4, [
    h("zb_pm_ot_h", "Every surgery moves through one pipeline", ["zh_10_02"]),
    viz(
      "zb_pm_ot_l",
      "steps",
      "OT case pipeline",
      [step("Requested"), step("Confirmed"), step("In Progress"), step("Sanitation", "Timestamped"), step("Completed", "Invoice to billing")],
      ["zh_10_02", "zh_10_03"],
    ),
    table(
      "zb_pm_ot_t",
      ["Moment", "What the OT module handles"],
      [
        ["Booking", "Rooms, surgeons, procedures and slots, with no double bookings"],
        ["In theatre", "Intra-op notes, anaesthesia record, consumables and implants logged"],
        ["Between cases", "Sanitation stage with a timestamp; post-op handover and cleaning"],
        ["On completion", "Charges calculated and the invoice sent to billing"],
      ],
      ["zh_10_01", "zh_10_02", "zh_10_03", "zh_05_05"],
    ),
    p("zb_pm_ot_p", "<p>The live board shows every active OT: what’s running, what’s next and what’s pending.</p>", ["zh_10_01"]),
  ]),
  page("pm", "finance", "Finance and billing streams", 5, [
    h("zb_pm_fi_h", "How each department reaches billing", ["zh_13_01"]),
    table(
      "zb_pm_fi_t",
      ["Stream", "How it reaches billing"],
      [
        ["OPD consultations", "Consolidated billing, tracked separately"],
        ["IPD admissions", "Consolidated billing, tracked separately"],
        ["Ambulance services", "Consolidated billing, tracked separately"],
        ["Pharmacy counter", "Bill generated instantly at the POS; stock deducted"],
        ["OT procedures", "Invoice submitted when the case is completed"],
      ],
      ["zh_13_01", "zh_15_01", "zh_10_03"],
    ),
    ul(
      "zb_pm_fi_l",
      [
        "Auto journal entries against the chart of accounts",
        "GSTR-1, GSTR-2B, GSTR-3B and GSTR-9",
        "Patient and vendor ledgers; vendor payments as paid, pending or overdue",
        "P&L, balance sheet, cash flow, department and staff cost reports",
      ],
      ["zh_05_06", "zh_13_01"],
    ),
  ]),
  page("pm", "assets-people", "Assets and people", 6, [
    h("zb_pm_ap_h", "Assets and workforce in the same system", ["zh_08_01", "zh_16_01"]),
    ul(
      "zb_pm_ap_l1",
      [
        "Assets: catalogue with category, vendor, purchase date and status",
        "Allocation to rooms, departments or staff, with a full transfer log",
        "Preventive and breakdown maintenance; AMC renewals before they lapse",
      ],
      ["zh_08_01", "zh_08_02", "zh_08_03"],
    ),
    ul(
      "zb_pm_ap_l2",
      [
        "People: staff directory and daily attendance across departments",
        "Leave with manager approval and automatic balances",
        "Payroll with PF, ESI and PT",
      ],
      ["zh_16_01", "zh_16_02"],
    ),
  ]),
  page("pm", "next", "Next step", 7, [
    h("zb_pm_nx_h", "Walk your workflows through it", ["zh_17_01"]),
    p(
      "zb_pm_nx_p",
      "<p>Request a live demo. ZenoHosp walks through every module, tailored to your hospital’s exact workflow. Contact: hi@zenohosp.com · Chennai.</p>",
      ["zh_17_01"],
    ),
    callout(
      "zb_pm_nx_c",
      "warning",
      `${NOT_IN_SOURCE_PREFIX}: rollout and configuration — ask ZenoHosp`,
      "The brochure doesn’t describe the rollout plan, configuration effort, training or how existing data moves across. Bring these to the demo.",
      ["zh_17_01"],
    ),
  ]),
];

// ------------------------------------------------------------------ Developer — architecture and data

const DEV: Page[] = [
  page("dev", "architecture", "Platform architecture", 1, [
    h("zb_dev_ar_h", "One identity, nine module subdomains", ["zh_05_07"], 1),
    p(
      "zb_dev_ar_p",
      "<p>Each module is served from its own subdomain under zenohosp.com. Directory provides centralised user management, a centralised login and per-app enable/disable, so one login reaches every module.</p>",
      ["zh_05_07", "zh_01_02"],
    ),
    table(
      "zb_dev_ar_t",
      ["Module", "Subdomain"],
      [
        ["HMS", "hms.zenohosp.com"],
        ["Inventory", "inventory.zenohosp.com"],
        ["Lab", "lab.zenohosp.com"],
        ["Assets", "assets.zenohosp.com"],
        ["People", "people.zenohosp.com"],
        ["Pharmacy", "pharmacy.zenohosp.com"],
        ["OT", "ot.zenohosp.com"],
        ["Finance", "finance.zenohosp.com"],
        ["Directory", "directory.zenohosp.com"],
      ],
      MODULE_MAP,
      "Module map, pp. 4–5",
    ),
    callout(
      "zb_dev_ar_c",
      "info",
      "Check the Assets host",
      "The module map lists assets.zenohosp.com; the Inventory and Assets pages print asset.zenohosp.com. Confirm the canonical host.",
      ["zh_05_02", "zh_07_03", "zh_08_01"],
    ),
  ]),
  page("dev", "flows", "Data flows between modules", 2, [
    h("zb_dev_fl_h", "What moves between modules, and when", ["zh_09_02", "zh_14_01"]),
    table(
      "zb_dev_fl_t",
      ["Flow", "From → to", "Trigger"],
      [
        ["Prescription pull", "HMS → Pharmacy queue", "OPD prescription written"],
        ["Ward dispensing", "HMS → ward queue", "Pending IPD prescription, oldest first"],
        ["Lab order", "HMS → Lab queue", "Doctor orders a test or scan"],
        ["Results", "Lab → HMS patient record", "Report tagged to the UHID"],
        ["Consumption", "OT → Inventory", "Item logged during a procedure"],
        ["Billing handoff", "OT → Billing", "Case marked completed"],
        ["Counter sale", "Pharmacy POS → Inventory", "Bill generated"],
      ],
      ["zh_05_04", "zh_14_01", "zh_09_02", "zh_09_03", "zh_10_02", "zh_10_03", "zh_15_01"],
    ),
    ul(
      "zb_dev_fl_l",
      [
        "Consumables tracked in real time; implants linked to the patient",
        "Stock reduces instantly, with no post-entry manipulation",
        "All used items pushed to billing",
        "Cost of surgery calculated against revenue",
      ],
      ["zh_11_01"],
      true,
    ),
  ]),
  page("dev", "routing", "Product routing and stock", 3, [
    h("zb_dev_ro_h", "Tag once, route automatically", ["zh_07_03"]),
    p(
      "zb_dev_ro_p",
      "<p>A product is tagged once. Tagged Pharmacy, it appears in the Pharmacy module; tagged Asset, it flows into the Assets module. No manual sync and no duplicate records.</p>",
      ["zh_07_03"],
    ),
    ul(
      "zb_dev_ro_l",
      [
        "Multi-store stock: each store (General, Pharmacy, OT Supplies, Housekeeping) keeps its own stock",
        "Procurement: purchase order → GRN and quality check → purchase bill 3-way match",
        "Expiry handled FEFO in both Inventory and Pharmacy",
        "Pharmacy stock dashboard powered by ZenoInventory, with no manual reconciliation",
      ],
      ["zh_07_02", "zh_04_02", "zh_05_04", "zh_15_01"],
    ),
  ]),
  page("dev", "records", "Records and audit trails", 4, [
    h("zb_dev_re_h", "Records and audit trails", ["zh_07_04", "zh_08_02", "zh_15_01"]),
    table(
      "zb_dev_re_t",
      ["Record", "Keyed by", "What is captured"],
      [
        ["Patient record", "UHID", "Registration to room allocation; lab and radiology reports"],
        ["Transfer log", "Asset", "Every movement with timestamp and authorised user"],
        ["Asset timeline", "Asset", "Purchase, allocation, maintenance and transfer events"],
        ["Dispense audit", "Dispense", "Complete dispense audit trail"],
        ["Sales ledger", "Pharmacy transaction", "Every transaction, audit-ready at any time"],
        ["Narcotic & Schedule H log", "Pharmacy", "Listed as a Pharmacy feature"],
        ["Sanitation stage", "OT case", "Timestamp between cases"],
      ],
      ["zh_04_01", "zh_06_02", "zh_09_03", "zh_08_02", "zh_08_03", "zh_07_04", "zh_15_01", "zh_05_04", "zh_10_02"],
    ),
  ]),
  page("dev", "compliance", "Compliance-relevant data", 5, [
    h("zb_dev_co_h", "Compliance-relevant data", ["zh_05_06", "zh_16_02"]),
    table(
      "zb_dev_co_t",
      ["Area", "Output", "Module"],
      [
        ["GST returns", "GSTR-1, GSTR-2B, GSTR-3B, GSTR-9", "Finance"],
        ["Invoicing", "GST-compliant invoices", "Pharmacy"],
        ["Payroll", "PF, ESI and PT", "People"],
        ["Accounting", "Auto journal entries, patient and vendor ledgers", "Finance"],
      ],
      ["zh_05_06", "zh_05_04", "zh_16_02"],
    ),
    metric("zb_dev_co_m1", "GST returns", "4", ["zh_05_06"], "Outward supplies, input tax credit, monthly summary, annual return"),
    metric("zb_dev_co_m2", "Statutory deductions", "3", ["zh_16_02"], "PF, ESI, PT"),
  ]),
  page("dev", "open-questions", "Open questions", 6, [
    h("zb_dev_oq_h", "What to ask before you integrate", ["zh_17_01"]),
    callout(
      "zb_dev_oq_c",
      "warning",
      `${NOT_IN_SOURCE_PREFIX}: hosting, security, APIs, data migration — ask ZenoHosp`,
      "The brochure doesn’t cover deployment or hosting, security controls or certifications, public APIs, data migration from existing systems, or how modules sync. Treat these as open questions for the technical demo.",
      ["zh_17_01"],
    ),
    p(
      "zb_dev_oq_p",
      "<p>Request a live demo tailored to your hospital’s workflow: hi@zenohosp.com · Chennai.</p>",
      ["zh_17_01"],
    ),
  ]),
];

/** The common brochure: the core pages every reader needs, re-used from the stakeholder brochures. */
const reuse = (from: Page, key: string, order: number): Page => ({
  ...page("general", key, from.title, order, from.blocks.map((b) => ({ ...b, id: `zb_gen_${b.id}` }) as Block)),
});
const pick = (pages: Page[], id: string) => pages.find((p) => p.id === id)!;
const GENERAL: Page[] = [
  reuse(pick(CEO, "zp_ceo_overview"), "overview", 1),
  reuse(pick(PM, "zp_pm_modules"), "modules", 2),
  reuse(pick(PM, "zp_pm_journey"), "journey", 3),
  reuse(pick(CEO, "zp_ceo_finance"), "finance", 4),
  reuse(pick(CEO, "zp_ceo_next"), "next", 5),
];

export const ZH_PAGES: Record<ZhRoleId, Page[]> = { ceo: CEO, pm: PM, dev: DEV, general: GENERAL };

export const ZH_SIM_BROCHURES: SimBrochure[] = ZH_ROLES.map((r) => ({
  id: r.brochureId,
  documentId: ZH_DOC_ID,
  title: r.id === "general" ? "ZenoHosp — General brochure" : `ZenoHosp for the ${r.label}`,
  theme: { primary: "#0B7D93", font: "Geist" },
  createdAt: GENERATED_AT,
  liveVersion: 0,
}));

/** v1 of each brochure — status "draft" until the author releases it. */
export const ZH_SEED_VERSIONS: Record<string, BrochureVersion[]> = Object.fromEntries(
  ZH_ROLES.map((r) => [
    r.brochureId,
    [
      {
        brochureId: r.brochureId,
        version: 1,
        label: `v1 — Generated for the ${r.label}`,
        status: "draft",
        createdAt: GENERATED_AT,
        author: ZH_AUTHOR.name,
        documentId: ZH_DOC_ID,
        changeSummary: [`Generated from the 17-page ZenoHosp brochure for the ${r.label}`],
        pages: ZH_PAGES[r.id],
      } satisfies BrochureVersion,
    ],
  ]),
);
