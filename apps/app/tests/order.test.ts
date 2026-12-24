import { describe, expect, it } from "bun:test";

import { getSwatch } from "../src/lib/color";
import { reportTarget, ReportType } from "../src/lib/server/community";
import { describeOrder } from "../src/lib/server/order";

describe("order summaries", () => {
  it("names what was ordered without repeating a product", () => {
    expect(describeOrder({ productNames: ["Mug"] })).toBe("Mug");
    expect(describeOrder({ productNames: ["Mug", "Mug", "Cap"] })).toBe("Mug and Cap");
    expect(describeOrder({ productNames: ["Mug", "Cap", "Hoodie"] })).toBe("Mug and 2 more");
    expect(describeOrder({ productNames: [] })).toBe("Order");
  });
});

describe("color swatches", () => {
  it("matches catalog colors in any case and leaves unknown names without a color", () => {
    expect(getSwatch("NAVY")).toBe(getSwatch("Navy"));
    expect(getSwatch("Navy")).toStartWith("#");
    expect(getSwatch("Mystery Blend")).toBeUndefined();
  });
});

describe("reports", () => {
  it("names only the reported item", () => {
    expect(reportTarget(ReportType.Post, "1")).toEqual({ postId: "1", reportType: ReportType.Post });
    expect(reportTarget(ReportType.Comment, "1")).toEqual({ commentId: "1", reportType: ReportType.Comment });
    expect(reportTarget(ReportType.User, "1")).toEqual({ reportedUserId: "1", reportType: ReportType.User });
  });
});
