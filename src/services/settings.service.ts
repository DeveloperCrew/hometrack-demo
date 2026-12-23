import { COMPANY, DEFAULT_TERMS } from "@/config/company";
import { clearStorage, readStorage, writeStorage } from "@/lib/storage";
import type { AppSettings, FirstPage, PdfOptions } from "@/types/settings";

export const DEFAULT_LETTER_BODY = [
  "Thank you for giving {company} the opportunity to submit our quotation for your requirements.",
  "We are pleased to present our proposal for a reliable and advanced system designed to serve you well. The attached quotation includes the product details and pricing for your kind consideration.",
  "If you require any further information or clarification, please feel free to contact us. We look forward to serving your organization.",
].join("\n");

export const BRAND_FILES = { logo: "/brand/logo.png", clientsImage: "/brand/clients.png", signature: "/brand/signature.png" } as const;

/** Fills {company}, {phone} and {email} in letter text. */
export const fillPlaceholders = (text: string, b: { name: string; phone: string; email: string }) =>
  text.replaceAll("{company}", b.name).replaceAll("{phone}", b.phone).replaceAll("{email}", b.email);

const KEY = "settings";

export const DEFAULT_PDF: PdfOptions = {
  accent: "#ff8427",
  thanksLine: "THANK YOU FOR BUSINESS WITH US.",
  footerNote: "",
  showSignature: true,
  showContact: true,
  showTerms: true,
  showBank: true,
};

export const DEFAULT_INVOICE_TERMS = [
  "Payment is due by the due date shown above.",
  "Goods once sold will not be taken back.",
  "Warranty as per the terms of the original quotation.",
];

export const newTemplateId = () => `t-${Math.random().toString(36).slice(2, 9)}`;

export const DEFAULT_SETTINGS: AppSettings = {
  admin: { name: COMPANY.signatory, role: "Owner", email: "", phone: "", photo: "" },
  business: {
    name: COMPANY.name,
    tagline: COMPANY.tagline,
    address: COMPANY.address,
    phone: COMPANY.phone,
    email: COMPANY.email,
    signatory: COMPANY.signatory,
  },
  defaults: {
    quoteValidDays: 30,
    invoiceDueDays: 7,
    terms: DEFAULT_TERMS.join("\n"),
    invoiceTerms: DEFAULT_INVOICE_TERMS.join("\n"),
  },
  firstPage: {
    subject: "CCTV Surveillance System Quotation",
    salutation: "Dear Sir/Madam,",
    body: DEFAULT_LETTER_BODY,
    closing: "Thank you.\nYours faithfully,",
    showSignOff: true,
    showClients: true,
    clientsTitle: "OUR CLIENTS",
    logo: "",
    clientsImage: "",
    signature: "",
  } satisfies FirstPage,
  bank: { accountName: "", bankName: "", accountNumber: "", ifsc: "", branch: "", upiId: "", other: "" },
  pdf: {
    quotation: { ...DEFAULT_PDF },
    billing: { ...DEFAULT_PDF, thanksLine: "THANK YOU FOR BUSINESS WITH US." },
  },
  termTemplates: [],
};

/** Merges stored values over the defaults so newly added fields never come back undefined. */
function get(): AppSettings {
  const stored = readStorage<Partial<AppSettings>>(KEY);
  // Older versions kept bank / UPI lines as one text box in defaults. Move them into "other" once.
  const oldLines = (stored?.defaults as { paymentDetails?: string } | undefined)?.paymentDetails?.trim() ?? "";
  const bank = { ...DEFAULT_SETTINGS.bank, ...stored?.bank };
  if (oldLines && !stored?.bank) bank.other = oldLines;
  return {
    admin: { ...DEFAULT_SETTINGS.admin, ...stored?.admin },
    business: { ...DEFAULT_SETTINGS.business, ...stored?.business },
    defaults: { ...DEFAULT_SETTINGS.defaults, ...stored?.defaults },
    firstPage: { ...DEFAULT_SETTINGS.firstPage, ...stored?.firstPage },
    bank,
    pdf: {
      quotation: { ...DEFAULT_SETTINGS.pdf.quotation, ...stored?.pdf?.quotation },
      billing: { ...DEFAULT_SETTINGS.pdf.billing, ...stored?.pdf?.billing },
    },
    termTemplates: stored?.termTemplates ?? [],
  };
}

/**
 * Data access for app settings. Backed by localStorage for now;
 * replace the bodies with Firebase calls without touching consumers.
 */
export const settingsService = {
  get,

  save(settings: AppSettings): AppSettings {
    writeStorage(KEY, settings);
    window.dispatchEvent(new Event("hometrack:settings"));
    return settings;
  },

  reset(): AppSettings {
    return this.save(DEFAULT_SETTINGS);
  },
};

const DATA_KEYS = ["quotations", "invoices", "leads", "settings"] as const;

/** Everything the app stores, as one JSON string, for backup. */
export function exportBackup(): string {
  const data: Record<string, unknown> = {};
  for (const k of DATA_KEYS) data[k] = readStorage(k);
  return JSON.stringify({ app: "hometrack-billing", version: 1, exportedAt: new Date().toISOString(), data }, null, 2);
}

/** Restores a backup made by exportBackup. Throws a readable error on a wrong file. */
export function importBackup(text: string): void {
  let parsed: { app?: string; data?: Record<string, unknown> };
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("That file is not valid JSON.");
  }
  if (parsed.app !== "hometrack-billing" || !parsed.data) throw new Error("That file is not a Hometrack backup.");
  for (const k of DATA_KEYS) if (parsed.data[k] != null) writeStorage(k, parsed.data[k]);
  window.dispatchEvent(new Event("hometrack:settings"));
  window.dispatchEvent(new Event("hometrack:data"));
}

/**
 * Wipes everything the app keeps in this browser: quotations, invoices, receipt numbers, the unfinished
 * quotation draft and all settings (profile, business, images, bank, terms), which go back to their defaults.
 * Quotations and invoices are saved as empty lists rather than removed, because a missing list loads the demo data.
 */
export function clearAllData(): void {
  clearStorage();
  writeStorage("quotations", []);
  writeStorage("invoices", []);
  window.dispatchEvent(new Event("hometrack:settings"));
  window.dispatchEvent(new Event("hometrack:data"));
}
