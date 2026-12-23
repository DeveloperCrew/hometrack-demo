export const LEAD_STATUSES = [
  { id: "new", label: "New" },
  { id: "called", label: "Called" },
  { id: "confirmed", label: "Confirmed" },
  { id: "notinterested", label: "Not interested" },
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number]["id"];
export const LEAD_SOURCES = ["Walk-in", "Phone call", "Website", "WhatsApp", "Referral", "Social media", "Other"];

/** Every text field of a lead, in form and file order. */
export const LEAD_FIELDS = [
  { key: "date", label: "Lead date", type: "date" },
  { key: "name", label: "Customer name", type: "text" },
  { key: "phone", label: "Phone", type: "tel" },
  { key: "email", label: "Email", type: "email" },
  { key: "location", label: "Place", type: "text" },
  { key: "source", label: "Source", type: "text" },
  { key: "campaign", label: "Campaign", type: "text" },
  { key: "assignee", label: "Assigned to", type: "text" },
  { key: "siteDate", label: "Site / work date", type: "date" },
  { key: "siteTime", label: "Site / work time", type: "time" },
  { key: "callResponse", label: "Call response", type: "text" },
  { key: "requirement", label: "Requirement", type: "text" },
  { key: "value", label: "Expected value", type: "number" },
  { key: "followUp", label: "Follow-up date", type: "date" },
  { key: "notes", label: "Notes", type: "text" },
] as const;
export type LeadDetails = Record<(typeof LEAD_FIELDS)[number]["key"], string> & { status: LeadStatus };
export type Lead = LeadDetails & { id: string };

/** Statuses used before, mapped to the current four so saved leads and old files still load. */
export const OLD_STATUSES: Record<string, LeadStatus> = { contacted: "called", followup: "called", quoted: "called", won: "confirmed", lost: "notinterested" };

export const isOpenLead = (l: Lead) => l.status === "new" || l.status === "called";
