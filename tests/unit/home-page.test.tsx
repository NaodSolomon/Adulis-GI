import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Home from "../../src/app/page";

describe("landing page", () => {
  const html = renderToStaticMarkup(<Home />);

  it("states that the build is not ready for confidential data", () => {
    expect(html).toContain("Adulis Growth Intelligence");
    expect(html).toContain("not ready for confidential data");
    expect(html).toContain("Do not enter, upload or store real confidential business information.");
  });

  it("offers no data entry or sign-in surface (no fake authentication)", () => {
    expect(html).not.toMatch(/<form|<input|<textarea|<select|type="password"/i);
  });

  it("links to no unimplemented modules", () => {
    expect(html).not.toMatch(/<a\s/i);
  });
});
