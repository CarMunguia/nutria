import type { ClientManagementContext } from "@/features/clients/lib/context";
import { OrganizationWorkspaceShell } from "@/features/organizations/components/organization-workspace-shell";

type Props = {
  context: ClientManagementContext;
  title: string;
  description: string;
  children: React.ReactNode;
};

export function ClientModuleShell({ context, title, description, children }: Props) {
  return (
    <OrganizationWorkspaceShell
      organization={context.organization}
      theme={context.theme}
      section="clients"
      title={title}
      description={description}
    >
      {children}
    </OrganizationWorkspaceShell>
  );
}
