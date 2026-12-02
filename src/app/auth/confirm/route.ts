import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

function redirectResponse(request: NextRequest, path: string) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || request.url;
  return NextResponse.redirect(new URL(path, siteUrl));
}

export async function GET(request: NextRequest) {
  const requestUrl = request.nextUrl;
  const code = requestUrl.searchParams.get("code");
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const type = requestUrl.searchParams.get("type");
  const success = redirectResponse(request, "/register?confirmed=1");
  const failure = redirectResponse(request, "/login?confirmation=failed");
  let response = success;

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
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error("No se pudo completar la confirmación de correo:", error.message);
      response = failure;
    }
    return response;
  }

  if (
    tokenHash &&
    (type === "signup" || type === "email")
  ) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    if (error) {
      console.error("No se pudo verificar el correo:", error.message);
      response = failure;
    }
    return response;
  }

  return failure;
}
