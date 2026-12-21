/** Presentation-only path rules. Authorization is enforced on the server. */
export function isAdminConsolePath(pathname: string | null): boolean {
  const path = (pathname ?? "").replace(/\/+$/, "");
  // Published articles have historically been served from this public URL.
  if (/^\/admin\/blog\/[^/]+$/.test(path)) return false;
  return path === "/admin" || path.startsWith("/admin/");
}
