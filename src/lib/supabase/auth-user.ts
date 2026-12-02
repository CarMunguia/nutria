import "server-only";

import {
  isAuthSessionMissingError,
  type User,
} from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export async function getCurrentUser(): Promise<{
  supabase: Awaited<ReturnType<typeof createClient>>;
  user: User | null;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error && !isAuthSessionMissingError(error)) {
    throw new Error(`No se pudo verificar la sesión: ${error.message}`);
  }

  return { supabase, user: data.user };
}
