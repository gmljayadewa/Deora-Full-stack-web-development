import { describe, expect, it } from "vitest";
import { isAdminConsolePath } from "./admin-navigation";

describe("Admin chrome routing", () => {
  it.each(["/admin", "/admin/", "/admin/login", "/admin/orders", "/admin/blog", "/admin/inventory"])(
    "does not show storefront chrome for %s",
    (path) => expect(isAdminConsolePath(path)).toBe(true),
  );

  it.each(["/", "/shop", "/account", "/administrator", "/admin/blog/herbal-tea", "/admin/blog/herbal-tea/"])(
    "preserves storefront chrome for %s",
    (path) => expect(isAdminConsolePath(path)).toBe(false),
  );
});
