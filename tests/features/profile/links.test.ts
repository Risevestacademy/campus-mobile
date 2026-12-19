import {
  hostOf,
  linkTypeOf,
  toProjectLink,
} from "@features/profile/helpers/links";

describe("linkTypeOf", () => {
  it.each([
    ["https://github.com/ada/gc", "repo"],
    ["gitlab.com/ada/gc", "repo"],
    ["https://www.figma.com/file/x", "design"],
    ["https://docs.google.com/document/d/1", "docs"],
    ["https://ada.notion.site/plan", "docs"],
    ["https://gc.example.com", "demo"],
  ])("calls %s a %s link", (link, type) => {
    expect(linkTypeOf(link)).toBe(type);
  });

  it.each([
    ["https://notgithub.com/ada", "a host that only ends in github.com"],
    ["https://example.com/?ref=github.com", "github.com in the query"],
    ["https://shop.com/docs", "a /docs path on any site"],
    ["not an address", "something that isn't an address"],
  ])("goes by the host, so %s (%s) is a demo", (link) => {
    expect(linkTypeOf(link)).toBe("demo");
  });
});

describe("toProjectLink", () => {
  it.each([
    [" github.com/ada/gc ", "https://github.com/ada/gc"],
    ["http://site.dev", "http://site.dev"],
    ["myapp.com:8080/app", "https://myapp.com:8080/app"],
    [
      "https://my-site.co.uk:8080/a?b=c#d",
      "https://my-site.co.uk:8080/a?b=c#d",
    ],
  ])("accepts %s as %s", (text, link) => {
    expect(toProjectLink(text, "demo")).toEqual({ link, type: "demo" });
  });

  it.each([
    ["", "nothing"],
    [".", "a lone dot"],
    ["a..b", "an empty label"],
    ["localhost", "a host with no dot"],
    ["not a link", "words"],
    ["mailto:a@b.co", "an email address"],
    ["javascript://x.y", "a script"],
    ["ftp://files.example.com", "another scheme"],
  ])("refuses %j (%s)", (text) => {
    expect(toProjectLink(text, "demo")).toBeNull();
  });
});

describe("hostOf", () => {
  it("lower-cases the host", () => {
    expect(hostOf("https://GitHub.com/Ada")).toBe("github.com");
  });
});
