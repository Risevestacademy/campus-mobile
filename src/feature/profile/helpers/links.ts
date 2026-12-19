import { Code, FileText, Link, PenTool } from "lucide-react-native";
import { withUniwind } from "uniwind";

/** Every kind of project link, in the order they're offered. */
export const LINK_TYPES = {
  design: { label: "Design", icon: withUniwind(PenTool) },
  repo: { label: "Repo", icon: withUniwind(Code) },
  demo: { label: "Demo", icon: withUniwind(Link) },
  docs: { label: "Docs", icon: withUniwind(FileText) },
} as const;

export type ProjectLinkType = keyof typeof LINK_TYPES;

export const LINK_TYPE_KEYS = Object.keys(LINK_TYPES) as ProjectLinkType[];

// Hosts (and their subdomains) that say what a link is.
const HOSTS: [ProjectLinkType, string[]][] = [
  ["repo", ["github.com", "gitlab.com", "bitbucket.org"]],
  ["design", ["figma.com", "behance.net", "dribbble.com"]],
  [
    "docs",
    [
      "docs.google.com",
      "notion.so",
      "notion.site",
      "gitbook.io",
      "readthedocs.io",
    ],
  ],
];

// http(s), a host of dot-separated labels, an optional port, then a path.
const ADDRESS =
  /^(https?):\/\/((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63})(?::\d{1,5})?(?:[/?#]\S*)?$/i;

/** The host of an http(s) address, lower-cased; null if it isn't one. */
export function hostOf(address: string): string | null {
  return ADDRESS.exec(address)?.[2]?.toLowerCase() ?? null;
}

/** What a link is, from the host it points at; a demo when it can't tell. */
export function linkTypeOf(address: string): ProjectLinkType {
  const host = hostOf(withScheme(address.trim()));
  if (!host) return "demo";
  const match = HOSTS.find(([, hosts]) =>
    hosts.some((h) => host === h || host.endsWith(`.${h}`)),
  );
  return match?.[0] ?? "demo";
}

function withScheme(text: string) {
  // A colon followed by a digit is a port (myapp.com:8080), not a scheme.
  return /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(text) ? text : `https://${text}`;
}

/**
 * A typed address as a link of `type`, with https:// added when it has no
 * scheme. Only http(s) addresses with a real host name are accepted, so
 * `javascript:` or `mailto:` never become links. Null otherwise.
 */
export function toProjectLink(
  text: string,
  type: ProjectLinkType,
): { link: string; type: ProjectLinkType } | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const link = withScheme(trimmed);
  return hostOf(link) ? { link, type } : null;
}
