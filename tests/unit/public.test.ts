import { describe, expect, it } from "vitest";
import { ownerAddress } from "../../scripts/public.mjs";

describe("the address of the public database", () => {
  const plain = "postgresql://owner:secret@ep-one-two-123.c-3.eu-west-2.aws.neon.tech/neondb?sslmode=require";
  it("is understood the way people copy it", () => {
    for (const text of [plain, `"${plain}"`, `psql '${plain}'`, `  ${plain}\r`, plain.replace("-123.", "-123-pooler.")]) expect(ownerAddress(text)).toBe(plain);
  });
  it("is refused when it is not complete", () => {
    for (const text of ["", "hello", plain.replace("secret", "****"), plain.replace(":secret", "")]) expect(ownerAddress(text)).toBeNull();
  });
});
