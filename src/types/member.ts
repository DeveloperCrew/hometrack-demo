export interface Member {
  id: string;
  name: string;
  email: string;
  role: string;
  phone: string;
  /** yyyy-mm-dd */
  joining: string;
  /** Inactive members stay on record but cannot sign in. */
  active: boolean;
}

export type MemberDetails = Omit<Member, "id">;

/** One sign-in, and how it ended. */
export interface ActivityEntry {
  id: string;
  userId: string;
  name: string;
  signedIn: string;
  lastSeen: string;
  signedOut?: string;
  endedBy?: "signout" | "closed";
}
