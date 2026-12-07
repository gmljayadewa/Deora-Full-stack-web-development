import { describe, expect, it } from "vitest";
import { formatChatReply } from "./chat-reply-format";

describe("mobile-friendly chat formatting", () => {
  it("turns product tables into readable bullets", () => {
    const reply = "Try these!\n\n| Product | Price | Category |\n|---|---|---|\n| **Ginger Candy 25g** | Rs. 100 | Others |\n| **Ginger Candy 50g** | Rs. 230 | Others |\n\nWhich size would you prefer?";
    expect(formatChatReply(reply)).toBe("Try these!\n\n- **Ginger Candy 25g** — Rs. 100 — Others\n- **Ginger Candy 50g** — Rs. 230 — Others\n\nWhich size would you prefer?");
  });
  it("preserves safety labels and values", () => {
    const reply = "Product | Safety\n---|:---\nHerbal capsules | Consult a clinician.";
    expect(formatChatReply(reply)).toBe("- Herbal capsules — Safety: Consult a clinician.");
  });
  it("leaves ordinary prose and bullets unchanged", () => {
    const reply = "Here are two options:\n- Tea — Rs. 750\n- Candy — Rs. 100\n\nWhich do you like?";
    expect(formatChatReply(reply)).toBe(reply);
  });
  it("does not misinterpret a normal pipe as a table", () => {
    expect(formatChatReply("Tea | Candy\nChoose one.")).toBe("Tea | Candy\nChoose one.");
  });
});
