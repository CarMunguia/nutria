import type { ClientTheme } from "@/features/clients/types";

export const organizationRoles = [
  "owner",
  "admin",
  "professional",
  "assistant",
] as const;
export type OrganizationRole = (typeof organizationRoles)[number];

export const organizationMemberStatuses = [
  "active",
  "pending",
  "suspended",
  "removed",
] as const;
export type OrganizationMemberStatus = (typeof organizationMemberStatuses)[number];

export const professionalSpecialties = [
  "nutrition",
  "fitness",
  "both",
  "other",
] as const;
export type ProfessionalSpecialty = (typeof professionalSpecialties)[number];

export type OrganizationTeamContext = {
  organization: {
    id: string;
    name: string;
    logo_url: string | null;
  };
  theme: ClientTheme;
  currentMemberId: string;
  currentRole: OrganizationRole;
};

export type OrganizationTeamMember = {
  member_id: string;
  profile_id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  role: OrganizationRole;
  specialty: ProfessionalSpecialty | null;
  status: OrganizationMemberStatus;
  joined_at: string | null;
  created_at: string;
  active_client_count: number;
};

export type AssignedClientSummary = {
  client_id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  client_status: "active" | "inactive" | "archived";
  assigned_at: string;
};
