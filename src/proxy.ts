import { createServerClient } from "@supabase/ssr";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const hasAuthCookie = request.cookies
    .getAll()
    .some(({ name }) => /-auth-token(?:\.\d+)?$/.test(name));
  if (hasAuthCookie) {
    const { error } = await supabase.auth.getUser();
    if (error) {
      if (isAuthSessionMissingError(error)) return response;
      if (error.status === 400 || error.status === 401) {
        const { error: signOutError } = await supabase.auth.signOut({
          scope: "local",
        });
        if (signOutError && !isAuthSessionMissingError(signOutError)) {
          throw new Error(`No se pudo limpiar la sesión vencida: ${signOutError.message}`);
        }
      } else {
        throw new Error(`No se pudo renovar la sesión: ${error.message}`);
      }
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/login/:path*",
    "/register/:path*",
    "/onboarding/:path*",
    "/dashboard/:path*",
    "/admin/:path*",
  ],
};
