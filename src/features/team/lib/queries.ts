import "server-only";

import { getOrganizationTeamContext } from "@/features/team/lib/context";
import type {
  AssignedClientSummary,
  OrganizationTeamContext,
  OrganizationTeamMember,
} from "@/features/team/types";
import type { createClient } from "@/lib/supabase/server";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export async function getOrganizationTeamDirectory(
  supabase: SupabaseClient,
  userId: string
): Promise<{
  context: OrganizationTeamContext;
  members: OrganizationTeamMember[];
}> {
  const context = await getOrganizationTeamContext(supabase, userId);
  const { data, error } = await supabase.rpc("get_organization_team_directory", {
    p_organization_id: context.organization.id,
  });

  if (error) {
    throw new Error(`No se pudo cargar el directorio de integrantes: ${error.message}`);
  }

  return {
    context,
    members: (data ?? []) as OrganizationTeamMember[],
  };
}

export async function getOrganizationMemberProfile(
  supabase: SupabaseClient,
  userId: string,
  memberId: string
): Promise<{
  context: OrganizationTeamContext;
  member: OrganizationTeamMember | null;
  clients: AssignedClientSummary[];
}> {
  const { context, members } = await getOrganizationTeamDirectory(supabase, userId);
  const member = members.find((item) => item.member_id === memberId);
  if (!member) return { context, member: null, clients: [] };

  if (member.role !== "professional") {
    return { context, member, clients: [] };
  }

  const { data, error } = await supabase.rpc("get_organization_member_clients", {
    p_member_id: member.member_id,
  });
  if (error) {
    throw new Error(`No se pudieron cargar los clientes asignados: ${error.message}`);
  }

  return {
    context,
    member,
    clients: (data ?? []) as AssignedClientSummary[],
  };
}
