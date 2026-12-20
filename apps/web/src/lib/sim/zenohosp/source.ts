/**
 * ZenoHosp product brochure (zenohosp-brochure.pdf, 17 pages) as source passages.
 * Text is taken from the PDF (pypdf extraction), lightly reflowed; spelling is kept as printed
 * because Furrow AI reports the source's own typos. Chunk ids: "zh_<page 2-digit>_<n>".
 */
import type { SourceChunk, SourceDocument } from "../types";
import { ZH_AUTHOR, ZH_DOC_ID, ZH_FILENAME, ZH_PAGE_COUNT, ZH_SIZE_BYTES, ZH_TITLE } from "./constants";
import { ZH_UPDATE_CHUNKS } from "./updates";

type C = Omit<SourceChunk, "origin" | "kind" | "sectionId"> & { kind?: SourceChunk["kind"]; sectionId: string };

const RAW: C[] = [
  // p1 — cover
  { id: "zh_01_01", page: 1, section: "Cover", sectionId: "zs_cover", text: "ZenoHosp — The Operating System for Hospitals. The hospital, finally on one OS. ZenoHosp is the operating system your hospital has been waiting for. Eight modules. One identity. Every workflow connected, from patient registration to GST filing.", entities: ["Eight modules"] },
  { id: "zh_01_02", page: 1, section: "Cover", sectionId: "zs_cover", kind: "list", text: "8 Integrated Modules · 1 Login. Everything. · 0 Manual Re-entry · ∞ Scalability. Modules shown: HMS, Finance, Assets, Inventory, HR and Payroll (People), Pharmacy, Lab, OT, Maintanence, User & Apps (Directory).", entities: ["8", "1", "0", "∞"] },
  // p2 — about
  { id: "zh_02_01", page: 2, section: "About us", sectionId: "zs_about", text: "Zeno Hosp is built to solve one problem: hospitals are operationally broken. Most hospitals today run on disconnected systems, HMS in one place, billing in another, inventory in spreadsheets, and critical decisions based on incomplete data. This leads to delays, revenue leakage, and constant dependency on manual processes." },
  { id: "zh_02_02", page: 2, section: "About us", sectionId: "zs_about", text: "We are building a unified operating system that brings every part of a hospital, clinical, operational, and financial into one connected platform. From patient registration to discharge, from OT scheduling to inventory tracking, from billing to GST reporting everything works together, in real time." },
  { id: "zh_02_03", page: 2, section: "Why we built this", sectionId: "zs_about", text: "The team behind Zeno Hosp has deep, hands-on experience working with hospitals — from infrastructure and OT setups to equipment and day-to-day operations. We've seen where hospitals lose time, where money leaks, and where systems fail. This product is built from that ground reality, not assumptions." },
  { id: "zh_02_04", page: 2, section: "Our approach", sectionId: "zs_about", kind: "list", text: "Eliminate operational chaos. Give complete visibility. Reduce dependency on manual processes. Help hospitals scale with control. Zeno Hosp is not just software. It's the control system your hospital never had." },
  { id: "zh_02_05", page: 2, section: "Our clients", sectionId: "zs_about", text: "Our Clients: +70", entities: ["+70"] },
  // p3 — problem
  { id: "zh_03_01", page: 3, section: "The problem", sectionId: "zs_problem", kind: "list", text: "Hospitals are running on disconnected systems: OPD in one system, billing in another, inventory in Excel, OT on phone calls, finance in Tally. This is where money leaks. This is where time is lost. What if everything worked as one system?" },
  // p4–5 — module map
  { id: "zh_04_01", page: 4, section: "HMS · hms.zenohosp.com", sectionId: "zs_modules", kind: "list", text: "Patient Registration & UHID; OPD Appointments & Queue; Electronic Medical Record; Digital Prescriptions; Discharge Summary; Doctor Profiles & Schedules; Room & Bed Allocation; Blood Bank & Radiology; Telemedicine & Insurance; Ambulance & Visitor Management." },
  { id: "zh_04_02", page: 4, section: "Inventory · inventory.zenohosp.com", sectionId: "zs_modules", kind: "list", text: "Vendor Management; Purchase Orders; GRN & Quality Check; Purchase Bill 3-way Match; Multi-Store Stock; Stock Overview & Log; Expiry Management (FEFO); Consumption Analytics." },
  { id: "zh_05_01", page: 5, section: "Lab · lab.zenohosp.com", sectionId: "zs_modules", kind: "list", text: "Test Catalogs; Test Panels & Profiles; Critical Value Alerts; PDF Reports." },
  { id: "zh_05_02", page: 5, section: "Assets · assets.zenohosp.com", sectionId: "zs_modules", kind: "list", text: "Asset Tagging (QR/Barcode); Staff/Department Assignment; Transfers Logs; Preventive Maintenance; Breakdown Maintenance; AMC Management; Maintenance Cost Report." },
  { id: "zh_05_03", page: 5, section: "People · people.zenohosp.com", sectionId: "zs_modules", kind: "list", text: "Staff and Attendance; Leave Apply; Appraisals; Payrolls, Payslips." },
  { id: "zh_05_04", page: 5, section: "Pharmacy · pharmacy.zenohosp.com", sectionId: "zs_modules", kind: "list", text: "POS Counter; HMS Prescription Pull; Discharge Medication Kit; Stock Management & FEFO; Expiry Tracking; Narcotic & Schedule H Log; GST-Compliant Invoicing." },
  { id: "zh_05_05", page: 5, section: "OT Room · ot.zenohosp.com", sectionId: "zs_modules", kind: "list", text: "OT Booking & Conflict Detection; Surgical Team Assignment; Post-op Handover & Cleaning; Live OT Schedule Dashboard; Emergency Surgery Slot; Intra-op Surgical Notes; Anaesthesia Record." },
  { id: "zh_05_06", page: 5, section: "Finance · finance.zenohosp.com", sectionId: "zs_modules", kind: "list", text: "Chart of Accounts (COA); Auto Journal Entries; GSTR-1 — Outward Supplies; GSTR-2B — Input Tax Credit; GSTR-3B — Monthly Summary; GSTR-9 — Annual Return; Bank Accounts & Reconciliation; Patient & Vendor Ledger; P&L · Balance Sheet · Cash Flow; Department & Staff Cost Reports." },
  { id: "zh_05_07", page: 5, section: "Directory · directory.zenohosp.com", sectionId: "zs_modules", kind: "list", text: "Centralized User Management; Apps Enable/Disable; Centralized Login." },
  // p6 — HMS
  { id: "zh_06_01", page: 6, section: "HMS", sectionId: "zs_hms", text: "One Platform. Zero Gaps. From walk-in to discharge — every touchpoint managed in a single system built for Indian hospitals." },
  { id: "zh_06_02", page: 6, section: "HMS screens", sectionId: "zs_hms", kind: "list", text: "Dashboard: your hospital at a glance — patients, revenue, admissions, and doctor availability updated in real time. Patient Profile: every patient, one record, from registration to room allocation, all history in one place. Appointment Booking: schedule in seconds — search by patient, choose a doctor, pick a slot." },
  // p7 — inventory
  { id: "zh_07_01", page: 7, section: "Inventory management", sectionId: "zs_inventory", text: "One Inventory. Every Department. From purchase order to last dispense — every stock movement, fully traceable. ZenoHosp gives you a single inventory engine that powers your pharmacy, tracks your assets, and logs every dispense — with zero double entry." },
  { id: "zh_07_02", page: 7, section: "Store & purchase management", sectionId: "zs_inventory", text: "Create dedicated stores for each department — General Store, Pharmacy, OT Supplies, Housekeeping. Each store manages its own stock independently. Raise purchase orders, receive stock via GRN, manage vendors, and reconcile PO bills — full procurement cycle without leaving the system." },
  { id: "zh_07_03", page: 7, section: "Smart product routing", sectionId: "zs_inventory", text: "Tag a product once. Mark it as Pharmacy — it appears in pharmacy.zenohosp.com. Mark it as Asset — it flows into asset.zenohosp.com. No manual sync. No duplication.", entities: ["asset.zenohosp.com"] },
  { id: "zh_07_04", page: 7, section: "Stat callouts", sectionId: "zs_inventory", kind: "list", text: "Real-time stock levels per store; Auto-routed to Pharmacy & Assets; Complete dispense audit trail; Low stock alerts before crisis hits." },
  // p8 — assets
  { id: "zh_08_01", page: 8, section: "Assets management · asset.zenohosp.com", sectionId: "zs_assets", text: "Know Where Every Asset Is. Always. Real-time health and distribution metrics for every institutional asset — from ICU equipment to office furniture. Maintain a complete catalogue of every hospital asset — with category, vendor, purchase date, and current status.", entities: ["asset.zenohosp.com"] },
  { id: "zh_08_02", page: 8, section: "AMC, allocation & transfers", sectionId: "zs_assets", text: "Track Annual Maintenance Contracts per asset — contract periods, vendor commitments, and upcoming renewals before they lapse. Assign assets to rooms, departments, or individual staff. Move assets between rooms, wards, or departments with a full transfer log; every movement recorded with timestamp and authorized user." },
  { id: "zh_08_03", page: 8, section: "Asset history & maintenance", sectionId: "zs_assets", text: "Every event — purchase, allocation, maintenance, transfer — stacked into a single timeline per asset. Log every maintenance event against an asset — scheduled or breakdown — what was done, when, and by whom." },
  // p9 — lab
  { id: "zh_09_01", page: 9, section: "Lab & radiology managemen", sectionId: "zs_lab", text: "LAB & RADIOLOGY MANAGEMEN. Results Faster. Records Cleaner. From doctor's order to final report — ZenoLab manages your entire diagnostic workflow, for both pathology and radiology, without a single paper form." },
  { id: "zh_09_02", page: 9, section: "Test queue & radiology", sectionId: "zs_lab", text: "Lab tests ordered by doctors in HMS flow directly into the lab queue — no phone calls, no manual entry. Handle X-Ray, MRI, CT scan, and ultrasound requests end to end; requests raised in HMS appear instantly in the radiology queue." },
  { id: "zh_09_03", page: 9, section: "Reports & HMS integration", sectionId: "zs_lab", text: "Every report tagged to the patient's UHID — accessible instantly from their HMS profile. Doctors see lab and radiology results directly inside the patient's record in HMS. Generate clean, printable PDF reports with hospital branding." },
  // p10 — OT
  { id: "zh_10_01", page: 10, section: "OT management", sectionId: "zs_ot", text: "Every Surgery. Perfectly Orchestrated. Schedule surgeries across multiple OT rooms with assigned surgeons, procedures, and time slots. No double bookings. No room conflicts. Live Board: real-time view of every active OT — what's running, what's next, and what's pending." },
  { id: "zh_10_02", page: 10, section: "Case pipeline", sectionId: "zs_ot", text: "Every case moves through a clear pipeline — Requested → Confirmed → In Progress → Sanitation → Completed. Log every item consumed during a procedure — medicines, consumables, implants; inventory deducted automatically. Built-in sanitation stage between cases, with a timestamp." },
  { id: "zh_10_03", page: 10, section: "Instant billing handoff", sectionId: "zs_ot", text: "The moment a case is completed, procedure charges are calculated and the invoice is submitted directly to billing. Zero delay. Zero manual entry." },
  // p11 — worked flow
  { id: "zh_11_01", page: 11, section: "How it actually works", sectionId: "zs_flow", kind: "list", text: "Step 1 — Surgery Planning: OT booked, required consumables estimated, team assigned. Step 2 — During Surgery: consumables tracked in real time, implants linked to patient. Step 3 — Automatic Inventory Deduction: stock reduces instantly, no post-entry manipulation. Step 4 — Billing Integration: all used items pushed to billing, no missed charges. Step 5 — Profit Visibility: cost of surgery calculated, revenue vs expense shown, department-wise insights." },
  // p12–13 — finance
  { id: "zh_12_01", page: 12, section: "Finance management", sectionId: "zs_finance", text: "Every Rupee. One Dashboard. Real-time visibility into your hospital's complete financial health — revenue, expenses, vendor payments, and cash flow. Connect multiple bank accounts and track your total balance in real time. Visual credits vs expenses chart across any date range." },
  { id: "zh_13_01", page: 13, section: "Billing, vendors & expenses", sectionId: "zs_finance", text: "Consolidated billing across OPD consultations, IPD admissions, and Ambulance services, each tracked separately. Record and track every vendor payment — paid, pending, overdue. Complete transaction history per vendor. Log daily operational expenses — utilities, housekeeping, consumables, miscellaneous." },
  // p14–15 — pharmacy
  { id: "zh_14_01", page: 14, section: "Pharmacy management", sectionId: "zs_pharmacy", text: "The Right Drug. The Right Patient. Every Time. Medicines prescribed during OPD consultations in HMS appear instantly in the pharmacy queue — the prescription travels digitally from doctor's screen to pharmacy counter. Pending IPD prescriptions flow into the ward dispensing queue, oldest first; one click to dispense, stock updated instantly." },
  { id: "zh_14_02", page: 14, section: "Dispensing flow diagram", sectionId: "zs_pharmacy", text: "Doctor Consulation → OPD/IPD Prescription in HMS SOftware → Pharmacy Module → POS / Dispense OPD/IPD Ward. IPD & Ward Dispensin." },
  { id: "zh_15_01", page: 15, section: "POS, drug master & ledger", sectionId: "zs_pharmacy", text: "Walk-in and OPD prescription sales at the counter — bill generated instantly, stock deducted automatically. Drug Master: the single source of truth for every medicine dispensed. Stock Dashboard powered by ZenoInventory — no manual reconciliation. Sales Ledger: every pharmacy transaction, audit-ready at any time." },
  // p16 — people
  { id: "zh_16_01", page: 16, section: "People management", sectionId: "zs_people", text: "Doctors, nurses, admin staff, housekeeping, external consultants — ZenoPeople manages your entire workforce. Staff directory, daily attendance across departments, leave applications with manager approval and automatic balances." },
  { id: "zh_16_02", page: 16, section: "Payroll", sectionId: "zs_people", text: "Run accurate payroll every month — factoring in attendance, leave, deductions, and allowances. Fully compliant with Indian statutory requirements including PF, ESI, and PT." },
  // p17 — close
  { id: "zh_17_01", page: 17, section: "Contact", sectionId: "zs_contact", text: "Run your hospital on one OS. Request a live demo. We'll walk you through every module tailored to your hospital's exact workflow from first patient to GST filing. Contact: hi@zenohosp.com · Chennai." },
];

export const ZH_CHUNKS: SourceChunk[] = RAW.map((c) => ({ kind: "paragraph", origin: "source", ...c }) as SourceChunk);
/** Lookup for citations: the original passages plus the product-update passages (v2 cites those). */
export const ZH_CHUNKS_BY_ID: Record<string, SourceChunk> = Object.fromEntries([...ZH_CHUNKS, ...ZH_UPDATE_CHUNKS].map((c) => [c.id, c]));

const SECTIONS: [string, string, string, number][] = [
  ["zs_cover", "1", "Cover", 1],
  ["zs_about", "2", "About us", 2],
  ["zs_problem", "3", "The problem", 3],
  ["zs_modules", "4", "Module map", 4],
  ["zs_hms", "5", "HMS", 6],
  ["zs_inventory", "6", "Inventory", 7],
  ["zs_assets", "7", "Assets", 8],
  ["zs_lab", "8", "Lab & radiology", 9],
  ["zs_ot", "9", "OT management", 10],
  ["zs_flow", "10", "OT → inventory → billing", 11],
  ["zs_finance", "11", "Finance", 12],
  ["zs_pharmacy", "12", "Pharmacy", 14],
  ["zs_people", "13", "People", 16],
  ["zs_contact", "14", "Contact", 17],
];

const PAGE_SECTION: Record<number, string> = { 1: "zs_cover", 2: "zs_about", 3: "zs_problem", 4: "zs_modules", 5: "zs_modules", 6: "zs_hms", 7: "zs_inventory", 8: "zs_assets", 9: "zs_lab", 10: "zs_ot", 11: "zs_flow", 12: "zs_finance", 13: "zs_finance", 14: "zs_pharmacy", 15: "zs_pharmacy", 16: "zs_people", 17: "zs_contact" };

export const ZH_SOURCE_DOCUMENT: SourceDocument = {
  id: ZH_DOC_ID,
  title: "ZenoHosp brochure",
  filename: ZH_FILENAME,
  mimeType: "application/pdf",
  sizeBytes: ZH_SIZE_BYTES,
  pageCount: ZH_PAGE_COUNT,
  origin: "upload",
  status: "analysed",
  uploadedAt: "2026-12-20T10:00:00+05:30",
  analysedAt: "2026-12-20T10:00:08+05:30",
  uploadedBy: ZH_AUTHOR.name,
  detectedType: "Product brochure · hospital operations software (India)",
  summary: `${ZH_TITLE}: nine connected modules (HMS, Inventory, Lab, Assets, People, Pharmacy, OT, Finance, Directory) on one login, with a worked OT → inventory → billing example.`,
  pages: Array.from({ length: ZH_PAGE_COUNT }, (_, i) => {
    const sectionId = PAGE_SECTION[i + 1]!;
    return { number: i + 1, title: SECTIONS.find((s) => s[0] === sectionId)![2], sectionId };
  }),
  sections: SECTIONS.map(([id, number, title, page]) => ({ id, number, title, page, chunkIds: ZH_CHUNKS.filter((c) => c.sectionId === id).map((c) => c.id) })),
  chunkIds: ZH_CHUNKS.map((c) => c.id),
  keyFacts: [
    { label: "Modules", value: "9 module subdomains (cover says 8)", chunkId: "zh_05_07" },
    { label: "Features listed", value: "60 across the module map", chunkId: "zh_04_01" },
    { label: "Login", value: "One identity · centralized login", chunkId: "zh_05_07" },
    { label: "Compliance", value: "GSTR-1 / 2B / 3B / 9 · PF, ESI, PT", chunkId: "zh_05_06" },
    { label: "Clients", value: "+70 (no unit or context)", chunkId: "zh_02_05" },
    { label: "Pricing", value: "Not stated", chunkId: "zh_17_01" },
  ],
};

/** "p. 7 · Smart product routing" — evidence label for ZenoHosp chunks. */
export function zhChunkLabel(id: string): string {
  const c = ZH_CHUNKS_BY_ID[id];
  return c ? `p. ${c.page} · ${c.section}` : id;
}
