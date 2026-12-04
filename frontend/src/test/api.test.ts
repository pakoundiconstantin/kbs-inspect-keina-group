import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api";

describe("requêtes authentifiées", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.cookie = "XSRF-TOKEN=; Max-Age=0; path=/";
  });

  it("rafraîchit le jeton CSRF avant chaque validation", async () => {
    document.cookie = "XSRF-TOKEN=ancien-jeton; path=/";
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith("/auth/csrf")) {
        document.cookie = "XSRF-TOKEN=nouveau-jeton; path=/";
        return new Response(
          JSON.stringify({ headerName: "X-XSRF-TOKEN", token: "nouveau-jeton" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      expect((init?.headers as Record<string, string>)["X-XSRF-TOKEN"]).toBe("nouveau-jeton");
      return new Response(JSON.stringify({ id: "inspection-1" }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    await api.createInspection({
      equipmentKey: "ria",
      referentialId: "ref-1",
      company: "Société",
      site: "Site",
      equipmentNumber: "RIA-1",
      position: "Hall",
      details: {},
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
