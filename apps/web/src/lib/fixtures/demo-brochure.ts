import type { Brochure, Citation, ShareResponse } from "@/lib/types";
import { DEFAULT_LANGUAGES } from "@/lib/types";

/**
 * Demo fixture: a realistic 3-page pricing proposal (fictional companies, INR values).
 * Used by /demo and by tests. Every factual block points at source chunks below.
 */
export const DEMO_DOCUMENT_ID = "doc_demo_proposal";

export const demoBrochure: Brochure = {
  id: "bro_demo",
  title: "Kestrel Insights — Retail Analytics Proposal for Meridian Stores",
  version: 3,
  status: "published",
  theme: { primary: "#0f766e", font: "Inter" },
  pages: [
    {
      id: "pg_overview",
      title: "Overview",
      order: 1,
      role_tags: ["CEO / Executive", "Product Manager"],
      blocks: [
        {
          id: "blk_ov_h",
          type: "heading",
          content: { text: "One view of every store, updated every 15 minutes", level: 1 },
          source_chunk_ids: ["chk_001"],
          locked: false,
        },
        {
          id: "blk_ov_intro",
          type: "text",
          content: {
            html: "<p>Kestrel Insights connects Meridian's <strong>142 stores</strong>, POS systems and warehouse data into a single analytics workspace. Regional managers get near-real-time sales, stock and footfall dashboards; head office gets forecasting and margin analysis.</p><p>This proposal covers a 36-month subscription, a fixed-scope implementation and optional premium support.</p>",
          },
          source_chunk_ids: ["chk_001", "chk_002"],
          locked: false,
        },
        {
          id: "blk_ov_m1",
          type: "metric",
          content: { label: "Projected annual savings", value: "₹1.8", unit: "Cr", note: "From reduced stock-outs and markdowns (pilot data)" },
          source_chunk_ids: ["chk_003"],
          locked: true,
        },
        {
          id: "blk_ov_m2",
          type: "metric",
          content: { label: "Payback period", value: "7", unit: "months", note: "Based on Year-1 total cost" },
          source_chunk_ids: ["chk_003"],
          locked: true,
        },
        {
          id: "blk_ov_m3",
          type: "metric",
          content: { label: "Stores onboarded", value: "142", note: "All regions in phase 2" },
          source_chunk_ids: ["chk_002"],
          locked: false,
        },
        {
          id: "blk_ov_img",
          type: "image",
          content: {
            url: "/demo/dashboard.svg",
            alt: "Illustrative Kestrel Insights store performance dashboard",
            caption: "Illustrative dashboard. Final layout is agreed during discovery.",
          },
          source_chunk_ids: [],
          locked: false,
        },
        {
          id: "blk_ov_list",
          type: "list",
          content: {
            items: [
              "Live sales, stock and footfall by store, region and category",
              "Demand forecasting at SKU-store level (12-week horizon)",
              "Markdown and margin analysis for category managers",
              "Role-based access with SSO (Azure AD / Google Workspace)",
            ],
            ordered: false,
          },
          source_chunk_ids: ["chk_002"],
          locked: false,
        },
      ],
    },
    {
      id: "pg_pricing",
      title: "Pricing",
      order: 2,
      role_tags: ["Procurement", "CEO / Executive"],
      blocks: [
        {
          id: "blk_pr_h",
          type: "heading",
          content: { text: "Pricing and commercial terms", level: 2 },
          source_chunk_ids: ["chk_010"],
          locked: false,
        },
        {
          id: "blk_pr_table",
          type: "table",
          content: {
            columns: ["Item", "Billing", "Price (INR, excl. GST)"],
            rows: [
              ["Platform subscription — Enterprise (up to 150 stores)", "Annual", "₹24,00,000"],
              ["Implementation & data integration", "One-time", "₹4,50,000"],
              ["Premium support (24×7, 2-hour response)", "Annual, optional", "₹3,60,000"],
              ["Additional store beyond 150", "Annual, per store", "₹14,000"],
            ],
            caption: "All prices exclude 18% GST. Valid until 31 March 2027.",
          },
          source_chunk_ids: ["chk_010", "chk_011"],
          locked: true,
        },
        {
          id: "blk_pr_callout",
          type: "callout",
          content: {
            tone: "warning",
            title: "Price lock requires a 36-month term",
            body: "Subscription pricing is fixed for 36 months when signed before 31 March 2027. Shorter terms are subject to an annual uplift of up to 7%.",
          },
          source_chunk_ids: ["chk_012"],
          locked: true,
        },
        {
          id: "blk_pr_chart",
          type: "chart",
          content: {
            kind: "bar",
            title: "Year-1 cost breakdown (₹ lakh, excl. GST)",
            data: [
              { label: "Subscription", value: 24 },
              { label: "Implementation", value: 4.5 },
              { label: "Premium support", value: 3.6 },
            ],
          },
          source_chunk_ids: ["chk_010"],
          locked: false,
        },
        {
          id: "blk_pr_text",
          type: "text",
          content: {
            html: "<p>Year-1 total with premium support is <strong>₹32,10,000</strong> excluding GST. From Year 2 onward, only the subscription and any optional support renew.</p>",
          },
          source_chunk_ids: ["chk_010", "chk_011"],
          locked: false,
        },
      ],
    },
    {
      id: "pg_implementation",
      title: "Implementation & terms",
      order: 3,
      role_tags: ["Product Manager", "Developer", "Procurement"],
      blocks: [
        {
          id: "blk_im_h",
          type: "heading",
          content: { text: "Implementation plan", level: 2 },
          source_chunk_ids: ["chk_020"],
          locked: false,
        },
        {
          id: "blk_im_list",
          type: "list",
          content: {
            items: [
              "Weeks 1–2: Discovery, data access and success metrics",
              "Weeks 3–6: POS and warehouse integration, pilot in 12 stores",
              "Weeks 7–10: Rollout to all 142 stores, training for 60 users",
              "Week 11 onward: Hypercare, then hand-over to support",
            ],
            ordered: true,
          },
          source_chunk_ids: ["chk_020"],
          locked: false,
        },
        {
          id: "blk_im_chart",
          type: "chart",
          content: {
            kind: "line",
            title: "Stores live by week",
            data: [
              { label: "W2", value: 0 },
              { label: "W4", value: 6 },
              { label: "W6", value: 12 },
              { label: "W8", value: 70 },
              { label: "W10", value: 142 },
            ],
          },
          source_chunk_ids: ["chk_020"],
          locked: false,
        },
        {
          id: "blk_im_pay",
          type: "chart",
          content: {
            kind: "pie",
            title: "Implementation fee payment schedule (%)",
            data: [
              { label: "On signing", value: 40 },
              { label: "Pilot sign-off", value: 30 },
              { label: "Full rollout", value: 30 },
            ],
          },
          source_chunk_ids: ["chk_021"],
          locked: true,
        },
        {
          id: "blk_im_callout",
          type: "callout",
          content: {
            tone: "success",
            title: "Data stays in India",
            body: "All Meridian data is hosted in the Mumbai region and is never used to train shared models.",
          },
          source_chunk_ids: ["chk_022"],
          locked: true,
        },
        {
          id: "blk_im_info",
          type: "callout",
          content: {
            tone: "info",
            title: "What Meridian provides",
            body: "Read-only access to POS exports and the warehouse database, a project owner, and two days of store-manager time for training.",
          },
          source_chunk_ids: ["chk_020"],
          locked: false,
        },
      ],
    },
  ],
};

export const demoShare: ShareResponse = {
  brochure: demoBrochure,
  roles: ["CEO / Executive", "Product Manager", "Developer", "Procurement", "Other"],
  priorities: ["ROI", "Cost", "Security", "Customer value", "Technical feasibility", "Implementation time"],
  languages: DEFAULT_LANGUAGES,
};

/** Source chunks the mock chat cites. */
export const demoCitations: Record<string, Citation> = {
  chk_003: {
    chunk_id: "chk_003",
    document_id: DEMO_DOCUMENT_ID,
    page_number: 2,
    section: "1.3 Business case",
    quote: "Pilot stores reduced stock-outs by 18% and end-of-season markdowns by 9%, equivalent to ₹1.8 crore annually across 142 stores.",
  },
  chk_010: {
    chunk_id: "chk_010",
    document_id: DEMO_DOCUMENT_ID,
    page_number: 6,
    section: "4.1 Fees",
    quote: "Enterprise subscription (up to 150 stores): ₹24,00,000 per year. Implementation and data integration: ₹4,50,000 one-time.",
  },
  chk_011: {
    chunk_id: "chk_011",
    document_id: DEMO_DOCUMENT_ID,
    page_number: 6,
    section: "4.2 Optional services",
    quote: "Premium support (24×7, two-hour response) is optional at ₹3,60,000 per year. Stores beyond 150 are billed at ₹14,000 per store per year.",
  },
  chk_012: {
    chunk_id: "chk_012",
    document_id: DEMO_DOCUMENT_ID,
    page_number: 7,
    section: "4.4 Price validity",
    quote: "Subscription fees are fixed for 36 months for agreements executed on or before 31 March 2027.",
  },
  chk_020: {
    chunk_id: "chk_020",
    document_id: DEMO_DOCUMENT_ID,
    page_number: 9,
    section: "5.1 Delivery plan",
    quote: "Rollout completes in ten weeks: two weeks of discovery, a 12-store pilot by week six, and all 142 stores live by week ten.",
  },
  chk_021: {
    chunk_id: "chk_021",
    document_id: DEMO_DOCUMENT_ID,
    page_number: 10,
    section: "5.3 Payment milestones",
    quote: "The implementation fee is invoiced 40% on signing, 30% on pilot sign-off and 30% on full rollout.",
  },
  chk_022: {
    chunk_id: "chk_022",
    document_id: DEMO_DOCUMENT_ID,
    page_number: 11,
    section: "6.2 Data residency",
    quote: "Customer data is stored in the Mumbai (ap-south-1) region and is not used to train shared models.",
  },
};
