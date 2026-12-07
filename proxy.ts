import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_ROUTES = [
  /^\/$/,
  /^\/sign-in/,
  /^\/sign-up/,
  /^\/preview(\/|$)/,
  /^\/auth(\/|$)/,
];

/**
 * Replaces Clerk's middleware: refreshes the Supabase session on every request
 * and sends signed-out visitors to /sign-in, keeping the same public routes
 * the app had before.
 */
export default async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  // A server action is a POST to the page it runs on, so it passes through
  // here too. Each action already calls requireUser(), which rejects an
  // unauthenticated caller, so refreshing the session again only added a
  // second GoTrue round trip to every action: ~200 ms each, measured from a
  // datacenter host to this project. Session refresh still happens on the
  // navigations that need it.
  if (request.method === "POST" && request.headers.has("next-action")) {
    return response;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_ROUTES.some((route) => route.test(path));

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.search = "";
    url.searchParams.set("redirect_url", path);
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
