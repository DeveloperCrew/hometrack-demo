import { readStorage, writeStorage } from "@/lib/storage";
import { LEAD_FIELDS, OLD_STATUSES, type Lead, type LeadDetails } from "@/types/lead";

const blank = Object.fromEntries(LEAD_FIELDS.map((f) => [f.key, ""])) as LeadDetails;
// Leads saved earlier lack the newer fields and may carry an old status.
const list = (): Lead[] => (readStorage<Lead[]>("leads") ?? []).map((l) => ({ ...blank, ...l, status: OLD_STATUSES[l.status] ?? l.status }));
const write = (all: Lead[]) => writeStorage("leads", all);

/** Backed by localStorage like invoices; swap these bodies for Firestore to share leads between devices. */
export const leadService = {
  list,
  add: (items: LeadDetails[]) => write([...items.map((l) => ({ ...l, id: crypto.randomUUID() })), ...list()]),
  update: (id: string, change: Partial<LeadDetails>) => write(list().map((l) => (l.id === id ? { ...l, ...change } : l))),
  remove: (ids: string[]) => write(list().filter((l) => !ids.includes(l.id))),
};
