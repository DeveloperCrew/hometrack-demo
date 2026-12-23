"use client";

import { useEffect, useState } from "react";
import { toOptions, type SelectOption } from "@/components/ui/Select";
import { memberService } from "@/services/member.service";
import type { Member } from "@/types/member";

/** Active employees as dropdown options, with their role. A name already saved on the lead stays selectable. */
export function useTeamOptions(current: string): SelectOption[] {
  const [team, setTeam] = useState<Member[]>([]);
  useEffect(() => memberService.watchMembers(setTeam), []);
  const options = team.filter((m) => m.active).map((m) => ({ value: m.name, label: m.name, hint: m.role || "No role set" }));
  const extra = current && !options.some((o) => o.value === current) ? toOptions([current]) : [];
  return [{ value: "", label: "Not assigned" }, ...options, ...extra];
}
