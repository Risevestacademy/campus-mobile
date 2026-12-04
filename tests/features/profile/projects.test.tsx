import { EditProjectScreen, ProjectsScreen } from "@features/profile";
import {
  linkTypeOf,
  toProjectLink,
  useProjectsStore,
} from "@features/profile/store";
import { fireEvent, render, screen } from "@testing-library/react-native";
import React from "react";

let mockParams: { id?: string } = {};
const mockPush = jest.fn();
const mockBack = jest.fn();

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ push: mockPush, back: mockBack }),
}));

const SAMPLE = useProjectsStore.getState().projects;
const projects = () => useProjectsStore.getState().projects;

describe("projects", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
    useProjectsStore.setState({ projects: SAMPLE });
  });

  describe("store", () => {
    it("keeps only one project pinned", () => {
      const other = projects().find((p) => !p.isPinned)!;

      useProjectsStore.getState().save({ ...other, isPinned: true });

      expect(
        projects()
          .filter((p) => p.isPinned)
          .map((p) => p.id),
      ).toEqual([other.id]);
    });

    it("adds a new project with its own id", () => {
      const { id } = useProjectsStore.getState().save({
        title: "New",
        description: "",
        statusText: "",
        links: [],
        isPinned: false,
      });

      expect(projects()).toHaveLength(SAMPLE.length + 1);
      expect(SAMPLE.map((p) => p.id)).not.toContain(id);
    });

    it.each([
      ["https://github.com/ada/gc", "repo"],
      ["https://www.figma.com/file/x", "design"],
      ["https://ada.notion.site/plan", "docs"],
      ["https://gc.example.com", "demo"],
    ])("calls %s a %s link", (link, type) => {
      expect(linkTypeOf(link)).toBe(type);
    });

    it("adds https:// to a link without a scheme, and refuses non-addresses", () => {
      expect(toProjectLink(" github.com/ada/gc ", "repo")).toEqual({
        link: "https://github.com/ada/gc",
        type: "repo",
      });
      expect(toProjectLink("http://site.dev", "demo")?.link).toBe(
        "http://site.dev",
      );
      expect(toProjectLink("", "demo")).toBeNull();
      expect(toProjectLink("not a link", "demo")).toBeNull();
      expect(toProjectLink("localhost", "demo")).toBeNull();
    });
  });

  describe("My Projects", () => {
    it("lists the pinned project first, then the others, with the note", async () => {
      await render(<ProjectsScreen />);

      expect(screen.getByText("My Projects")).toBeTruthy();
      expect(screen.getByText("Pinned to my desk")).toBeTruthy();
      expect(screen.getByText("Other projects")).toBeTruthy();
      expect(
        screen.getByText(/Projects belong to you, not your desk/),
      ).toBeTruthy();
      // A pin on the pinned one, a chevron on the rest.
      expect(
        screen.getAllByTestId("project-pinned", {
          includeHiddenElements: true,
        }),
      ).toHaveLength(1);
      expect(
        screen.getAllByTestId("project-chevron", {
          includeHiddenElements: true,
        }),
      ).toHaveLength(SAMPLE.length - 1);
    });

    it("leaves out the pinned heading when nothing is pinned", async () => {
      useProjectsStore.setState({
        projects: SAMPLE.map((p) => ({ ...p, isPinned: false })),
      });
      await render(<ProjectsScreen />);

      expect(screen.queryByText("Pinned to my desk")).toBeNull();
      expect(screen.getByText("Other projects")).toBeTruthy();
    });

    it("opens a project to edit, and New for a new one", async () => {
      await render(<ProjectsScreen />);

      await fireEvent.press(screen.getByLabelText(`Edit ${SAMPLE[0]!.title}`));
      expect(mockPush).toHaveBeenCalledWith({
        pathname: "/projects/[id]",
        params: { id: SAMPLE[0]!.id },
      });

      await fireEvent.press(screen.getByLabelText("New project"));
      expect(mockPush).toHaveBeenLastCalledWith({
        pathname: "/projects/[id]",
        params: { id: "new" },
      });
    });
  });

  describe("edit project", () => {
    it("adds a new project with a link, pinned", async () => {
      mockParams = { id: "new" };
      await render(<EditProjectScreen />);

      expect(screen.getByText("New project")).toBeTruthy();
      expect(screen.queryByLabelText("Delete project")).toBeNull();
      // Nothing to save until it has a title.
      expect(screen.queryByText("Save")).toBeNull();

      await fireEvent.changeText(
        screen.getByPlaceholderText("Campus onboarding redesign"),
        "Pixel editor",
      );
      // The sheet: where it points, then what it is.
      await fireEvent.press(screen.getByLabelText("Add a link"));
      await fireEvent.changeText(
        screen.getByPlaceholderText("github.com/you/project"),
        "github.com/ada/pixels",
      );
      // A guess from the address until you choose.
      expect(screen.getByLabelText("Repo")).toBeSelected();
      await fireEvent.press(screen.getByLabelText("Demo"));
      expect(screen.getByLabelText("Demo")).toBeSelected();
      await fireEvent.press(screen.getByText("Add link"));

      // The card says what the link is. The mocked sheet stays rendered, so
      // its Demo chip is the other one.
      expect(screen.getAllByText("Demo")).toHaveLength(2);
      expect(screen.getByText("https://github.com/ada/pixels")).toBeTruthy();

      await fireEvent(screen.getByTestId("pinned-switch"), "press");
      await fireEvent.press(screen.getByLabelText("Save project"));

      const added = projects().find((p) => p.title === "Pixel editor")!;
      expect(added.links).toEqual([
        { link: "https://github.com/ada/pixels", type: "demo" },
      ]);
      expect(added.isPinned).toBe(true);
      expect(projects().filter((p) => p.isPinned)).toHaveLength(1);
      expect(mockBack).toHaveBeenCalled();
    });

    it("removes a link", async () => {
      const project = SAMPLE[0]!;
      mockParams = { id: project.id };
      await render(<EditProjectScreen />);

      await fireEvent.press(
        screen.getByLabelText(`Remove ${project.links[0]!.link}`),
      );
      await fireEvent.press(screen.getByLabelText("Save project"));

      expect(projects().find((p) => p.id === project.id)!.links).toEqual(
        project.links.slice(1),
      );
    });

    it("deletes a project once you confirm", async () => {
      const project = SAMPLE[1]!;
      mockParams = { id: project.id };
      await render(<EditProjectScreen />);

      await fireEvent.press(screen.getByLabelText("Delete project"));
      expect(screen.getByText("Delete this project?")).toBeTruthy();
      expect(projects().some((p) => p.id === project.id)).toBe(true);

      await fireEvent.press(screen.getByText("Delete"));

      expect(projects().some((p) => p.id === project.id)).toBe(false);
      expect(mockBack).toHaveBeenCalled();
    });
  });
});
