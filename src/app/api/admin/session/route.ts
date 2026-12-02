import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/supabase/auth-user";

export async function POST() {
  const { supabase, user } = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { data: isAdmin, error } = await supabase.rpc("is_platform_admin");
  if (error) {
    return NextResponse.json({ error: "Authorization check failed" }, { status: 500 });
  }
  if (!isAdmin) {
    await supabase.auth.signOut();
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  return NextResponse.json({ authorized: true });
}
