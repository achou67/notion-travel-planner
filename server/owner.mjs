import { Auth } from "@auth/core";
import { getToken } from "@auth/core/jwt";
import Google from "@auth/core/providers/google";
import { reply } from "./trips.mjs";

const basePath = "/api/auth";
export function siteOrigin() {
  try {
    const url = new URL(process.env.TRAVEL_SITE_ORIGIN ?? "");
    return url.protocol === "https:" && url.origin === url.href.slice(0, -1) ? url.origin : "";
  } catch {
    return "";
  }
}
const cookieName = "__Host-notion-travel-planner.session";
const maxAge = 60 * 60 * 24 * 7;
const routes = new Set(["signin", "signin/google", "callback/google", "signout", "csrf", "providers", "session", "error"]);

function ownerEmail() {
  return (process.env.TRAVEL_OWNER_EMAIL ?? "").trim().toLowerCase();
}

export function ownerConfigured() {
  return Boolean(siteOrigin() && ownerEmail() && process.env.TRAVEL_GOOGLE_CLIENT_ID &&
    process.env.TRAVEL_GOOGLE_CLIENT_SECRET && process.env.TRAVEL_SESSION_SECRET);
}

function viewerEmail() {
  return (process.env.TRAVEL_VIEWER_EMAIL ?? "").trim().toLowerCase();
}

function verifiedGoogleAccess(account, profile) {
  if (account?.provider !== "google" || profile?.email_verified !== true ||
      typeof profile.email !== "string") return null;
  const email = profile.email.toLowerCase();
  if (email === ownerEmail()) return "owner";
  return viewerEmail() && email === viewerEmail() ? "viewer" : null;
}

export async function tripAccess(request) {
  if (!ownerConfigured()) return null;
  const token = await getToken({
    req: { headers: new Headers({ cookie: request.headers.get("cookie") ?? "" }) },
    secret: process.env.TRAVEL_SESSION_SECRET, cookieName, secureCookie: true, salt: cookieName
  });
  const email = typeof token?.email === "string" ? token.email.toLowerCase() : "";
  if (token?.travelOwner === true && email === ownerEmail()) return "owner";
  if (token?.travelViewer === true && viewerEmail() && email === viewerEmail()) return "viewer";
  return null;
}

export async function isOwner(request) {
  return await tripAccess(request) === "owner";
}

export async function authHandler(request) {
  if (!ownerConfigured()) return reply({ error: "管理員的 Google 登入尚未設定。" }, 503);
  const url = new URL(request.url);
  if (url.origin !== siteOrigin()) return reply({ error: "請從旅程規劃的正式網址登入。" }, 403);
  const route = url.pathname.startsWith(basePath + "/")
    ? url.pathname.slice(basePath.length + 1) : url.searchParams.get("travelAuthAction");
  if (!routes.has(route)) return reply({ error: "找不到登入路徑。" }, 404);
  url.pathname = `${basePath}/${route}`;
  url.searchParams.delete("travelAuthAction");
  if (route === "signin/google") url.search = "";
  const response = await Auth(new Request(url, request), {
    basePath, trustHost: true, secret: process.env.TRAVEL_SESSION_SECRET, useSecureCookies: true,
    session: { strategy: "jwt", maxAge },
    cookies: { sessionToken: { name: cookieName, options: { httpOnly: true, sameSite: "lax", path: "/", secure: true } } },
    providers: [Google({ clientId: process.env.TRAVEL_GOOGLE_CLIENT_ID, clientSecret: process.env.TRAVEL_GOOGLE_CLIENT_SECRET })],
    callbacks: {
      signIn({ account, profile }) {
        return verifiedGoogleAccess(account, profile) !== null;
      },
      jwt({ token, account, profile }) {
        if (account?.provider === "google" && typeof profile?.email === "string") {
          const role = verifiedGoogleAccess(account, profile);
          token.travelOwner = role === "owner";
          token.travelViewer = role === "viewer";
          token.email = profile.email;
        }
        return token;
      }
    }
  });
  const result = new Response(response.body, response);
  result.headers.set("Cache-Control", "private, no-store");
  return result;
}
