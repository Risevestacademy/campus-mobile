import { create } from "zustand";
import { combine } from "zustand/middleware";

import type { Project } from "../types";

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

export const useProjectsStore = create(
  combine({ projects: SAMPLE, nextId: SAMPLE.length + 1 }, (set, get) => ({
    /**
     * Adds a project, or replaces the one with its id. Only one project can
     * be pinned to your desk, so pinning this one unpins the rest.
     */
    save: (project: Omit<Project, "id"> & { id?: string }) => {
      const id = project.id ?? `project-${get().nextId}`;
      const saved: Project = { ...project, id };
      if (!project.id) set(({ nextId }) => ({ nextId: nextId + 1 }));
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
