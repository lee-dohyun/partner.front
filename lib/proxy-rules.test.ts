import { describe, expect, it } from "vitest";
import { isAllowed } from "./proxy-rules";

const SAMPLE_UUID = "123e4567-e89b-12d3-a456-426614174000";

describe("BFF 중계 allow-list", () => {
  it.each([
    ["GET", "products"],
    ["POST", "products"],
    ["GET", "products/counts"],
    ["GET", "products/12"],
    ["PUT", "products/12"],
    ["DELETE", "products/12"],
    ["PATCH", "products/12/status"],
    ["GET", "products/12/attributes"],
    ["PUT", "products/12/attributes"],
    ["GET", "products/12/submission"],
    ["POST", "products/12/submission"],
    ["GET", "categories/9105/requirement"],
    ["PUT", "products/12/options"],
    ["GET", "products/12/policy"],
    ["PUT", "products/12/policy"],
    ["PUT", "products/12/variants/34"],
    ["PATCH", "products/12/variants/34/stock"],
    ["GET", "questions"],
    ["PUT", `questions/${SAMPLE_UUID}/answer`],
    ["GET", "reviews"],
    ["PUT", "reviews/34/reply"],
    ["DELETE", "reviews/34/reply"],
  ])("허용: %s %s", (m, p) => expect(isAllowed(m, p)).toBe(true));

  it.each([
    ["DELETE", "products"],
    ["PUT", "products"],
    ["POST", "products/counts"],
    ["GET", "products/0"],
    ["GET", "products/abc"],
    ["GET", "products/12/../../admin"],
    ["GET", "products/12/submission/extra"],
    ["POST", "products/12/status"],
    ["PUT", "products/12/variants/34/stock"],
    ["GET", "sellers"],
    ["GET", ""],
    ["POST", "categories/1/requirement"],
    ["GET", "products/12/options"],
    ["POST", "products/12/policy"],
    ["DELETE", "products/12/variants/34"],
    ["PUT", "products/12/variants/abc"],
    ["DELETE", `questions/${SAMPLE_UUID}`],
    ["PUT", "questions/not-a-uuid/answer"],
    ["POST", "reviews/34/reply"],
    ["GET", "reviews/0/reply"],
  ])("거부: %s %s", (m, p) => expect(isAllowed(m, p)).toBe(false));
});
