import { create } from "zustand";
import { combine } from "zustand/middleware";

import type { Project, ProjectLink, ProjectLinkType } from "../types";

/** Sample projects until the API has somewhere to keep them. */
const SAMPLE: Project[] = [
  {
    id: "project-1",
    title: "Campus onboarding redesign",
    description: "A calmer first day: fewer screens, clearer next steps.",
    statusText: "Reworking the sign-in screens",
    isPinned: true,
    links: [
      { link: "https://figma.com/file/onboarding", type: "design" },
      { link: "https://github.com/ada/onboarding", type: "repo" },
      { link: "https://onboarding.example.com", type: "demo" },
    ],
  },
  {
    id: "project-2",
    title: "Writing a garbage collector",
    description: "A mark-and-sweep collector for a toy language.",
    statusText: "Restructuring the language",
    isPinned: false,
    links: [
      { link: "https://github.com/ada/gc", type: "repo" },
      { link: "https://gc.example.com", type: "demo" },
    ],
  },
];

let nextId = SAMPLE.length + 1;

/** What a link is, from where it points. */
export function linkTypeOf(link: string): ProjectLinkType {
  const url = link.toLowerCase();
  if (/github\.com|gitlab\.com|bitbucket\.org/.test(url)) return "repo";
  if (/figma\.com|behance\.net|dribbble\.com/.test(url)) return "design";
  if (/docs\.google\.com|notion\.(so|site)|\/docs?\b/.test(url)) return "docs";
  return "demo";
}

/**
 * A typed address as a project link of `type`, with https:// added when it
 * has no scheme. Null when it's empty or can't be an address.
 */
export function toProjectLink(
  text: string,
  type: ProjectLinkType,
): ProjectLink | null {
  const trimmed = text.trim();
  if (!trimmed || /\s/.test(trimmed) || !trimmed.includes(".")) return null;
  const link = /^[a-z]+:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return { link, type };
}

export const useProjectsStore = create(
  combine({ projects: SAMPLE }, (set) => ({
    /**
     * Adds a project, or replaces the one with its id. Only one project can
     * be pinned to your desk, so pinning this one unpins the rest.
     */
    save: (project: Omit<Project, "id"> & { id?: string }) => {
      const saved: Project = {
        ...project,
        id: project.id ?? `project-${nextId++}`,
      };
      set(({ projects }) => {
        const others = projects.map((p) =>
          saved.isPinned && p.id !== saved.id ? { ...p, isPinned: false } : p,
        );
        const exists = others.some((p) => p.id === saved.id);
        return {
          projects: exists
            ? others.map((p) => (p.id === saved.id ? saved : p))
            : [...others, saved],
        };
      });
      return saved;
    },

    remove: (id: string) =>
      set(({ projects }) => ({
        projects: projects.filter((p) => p.id !== id),
      })),
  })),
);

export const useProject = (id: string | undefined) =>
  useProjectsStore((state) => state.projects.find((p) => p.id === id));
