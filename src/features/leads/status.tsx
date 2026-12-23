import { CheckCircle2, CircleX, PhoneCall, Sparkles } from "lucide-react";
import type { SelectOption } from "@/components/ui/Select";
import { LEAD_STATUSES, type LeadStatus } from "@/types/lead";

const LOOK: Record<LeadStatus, Pick<SelectOption, "tone" | "icon">> = {
  new: { tone: "info", icon: <Sparkles size={13} aria-hidden /> },
  called: { tone: "warn", icon: <PhoneCall size={13} aria-hidden /> },
  confirmed: { tone: "ok", icon: <CheckCircle2 size={13} aria-hidden /> },
  notinterested: { tone: "bad", icon: <CircleX size={13} aria-hidden /> },
};

export const STATUS_CHOICES: SelectOption[] = LEAD_STATUSES.map((s) => ({ value: s.id, label: s.label, ...LOOK[s.id] }));
