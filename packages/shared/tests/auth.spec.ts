import { describe, it, expect } from "vitest";
import { loginSchema, registerSchema } from "../src/auth/auth";

describe("Auth schemas", () => {
  describe("loginSchema", () => {
    it("accepts a valid email and password", () => {
      const result = loginSchema.safeParse({
        email: "user@example.com",
        password: "secret123",
      });
      expect(result.success).toBe(true);
    });

    it("rejects an invalid email", () => {
      const result = loginSchema.safeParse({
        email: "not-an-email",
        password: "secret123",
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.flatten().fieldErrors).toHaveProperty("email");
      }
    });

    it("rejects a password shorter than 6 characters", () => {
      const result = loginSchema.safeParse({
        email: "user@example.com",
        password: "12345",
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.flatten().fieldErrors).toHaveProperty("password");
      }
    });
  });

  describe("registerSchema", () => {
    it("accepts valid registration details", () => {
      const result = registerSchema.safeParse({
        firstName: "Ada",
        lastName: "Lovelace",
        email: "ada@example.com",
        password: "secret123",
        phone: "+1234567890",
      });
      expect(result.success).toBe(true);
    });

    it("allows phone to be omitted", () => {
      const result = registerSchema.safeParse({
        firstName: "Ada",
        lastName: "Lovelace",
        email: "ada@example.com",
        password: "secret123",
      });
      expect(result.success).toBe(true);
    });

    it("requires a first and last name", () => {
      const result = registerSchema.safeParse({
        firstName: "",
        lastName: "",
        email: "ada@example.com",
        password: "secret123",
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        const errors = result.error.flatten().fieldErrors;
        expect(errors).toHaveProperty("firstName");
        expect(errors).toHaveProperty("lastName");
      }
    });
  });
});
