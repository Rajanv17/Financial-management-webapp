import { describe, expect, it } from "vitest";
import { parseDecimal } from "./validate.util";

const quantity = { maxIntDigits: 12, maxDecimals: 6 };
const price = { maxIntDigits: 10, maxDecimals: 4, allowZero: true };

describe("parseDecimal", () => {
  it("returns the exact text for numbers and strings", () => {
    expect(parseDecimal(10, "Quantity", quantity)).toBe("10");
    expect(parseDecimal(" 0.25 ", "Quantity", quantity)).toBe("0.25");
    expect(parseDecimal("0.000001", "Quantity", quantity)).toBe("0.000001");
    expect(parseDecimal(123.4567, "Price", price)).toBe("123.4567");
  });

  it("rejects too many decimal places instead of rounding", () => {
    expect(() => parseDecimal("0.0000001", "Quantity", quantity)).toThrow(
      "Quantity must be a positive number with at most 6 decimal places",
    );
    expect(() => parseDecimal("1.00001", "Price", price)).toThrow(
      "Price must be a non-negative number with at most 4 decimal places",
    );
  });

  it("rejects zero unless allowZero is set", () => {
    expect(() => parseDecimal(0, "Quantity", quantity)).toThrow();
    expect(parseDecimal(0, "Price", price)).toBe("0");
  });

  it("rejects negatives, non-numbers, empty values and exponent notation", () => {
    const bad = [
      -1,
      "-1",
      "abc",
      "",
      "  ",
      null,
      undefined,
      {},
      [],
      true,
      1e-7,
    ];
    for (const value of bad) {
      expect(() => parseDecimal(value, "Price", price)).toThrow();
    }
  });

  it("rejects values that are too large for the column", () => {
    expect(() => parseDecimal("1000000000000", "Quantity", quantity)).toThrow();
    expect(parseDecimal("999999999999", "Quantity", quantity)).toBe(
      "999999999999",
    );
  });
});
