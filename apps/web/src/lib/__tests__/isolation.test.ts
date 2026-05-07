import { describe, it, expect, vi } from "vitest";
import { getEffectiveLocationId, validateLocationOwnership } from "../auth-guard.js";

describe("Auth Guard: Multi-tenant Isolation", () => {
  describe("getEffectiveLocationId", () => {
    it("should return null for internal user without requestedLocationId", () => {
      const session = { userId: "u1", role: "internal", locationId: null };
      expect(getEffectiveLocationId(session as any, null)).toBe(null);
    });

    it("should return requestedLocationId for internal user", () => {
      const session = { userId: "u1", role: "internal", locationId: null };
      expect(getEffectiveLocationId(session as any, "loc_requested")).toBe("loc_requested");
    });

    it("should return session.locationId for client user regardless of request", () => {
      const session = { userId: "u1", role: "client", locationId: "loc_client" };
      expect(getEffectiveLocationId(session as any, "loc_other")).toBe("loc_client");
      expect(getEffectiveLocationId(session as any, null)).toBe("loc_client");
    });
  });

  describe("validateLocationOwnership", () => {
    it("should pass for internal user", () => {
      const session = { userId: "u1", role: "internal", locationId: null };
      expect(() => validateLocationOwnership(session as any, "any_loc")).not.toThrow();
    });

    it("should pass for client user owning the location", () => {
      const session = { userId: "u1", role: "client", locationId: "my_loc" };
      expect(() => validateLocationOwnership(session as any, "my_loc")).not.toThrow();
    });

    it("should pass for client user when target location is null (system)", () => {
      const session = { userId: "u1", role: "client", locationId: "my_loc" };
      expect(() => validateLocationOwnership(session as any, null)).not.toThrow();
    });

    it("should throw error for client user accessing different location", () => {
      const session = { userId: "u1", role: "client", locationId: "my_loc" };
      expect(() => validateLocationOwnership(session as any, "other_loc")).toThrow(/permisos/);
    });
  });
});
