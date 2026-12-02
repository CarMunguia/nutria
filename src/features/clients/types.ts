export const clientStatuses = ["active", "inactive", "archived"] as const;
export type ClientStatus = (typeof clientStatuses)[number];

export const clientGenders = [
  "male",
  "female",
  "other",
  "prefer_not_to_say",
] as const;
export type ClientGender = (typeof clientGenders)[number];

export type ClientListItem = {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  status: ClientStatus;
  created_at: string;
};

export type ClientTheme = {
  primary_color: string;
  accent_color: string;
  background_color: string;
  text_color: string;
  font_family: string;
};
