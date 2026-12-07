import { EditProjectScreen, ProjectsScreen } from "@features/profile";
import { useProjectsStore } from "@features/profile/store";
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
const pinned = () => SAMPLE.find((p) => p.isPinned)!;
const unpinned = () => SAMPLE.find((p) => !p.isPinned)!;

const typeTitle = (title: string) =>
  fireEvent.changeText(
    screen.getByPlaceholderText("Campus onboarding redesign"),
    title,
  );

describe("projects", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
    useProjectsStore.setState({
      projects: SAMPLE,
      nextId: SAMPLE.length + 1,
    });
  });

  describe("store", () => {
    it("keeps only one project pinned", () => {
      useProjectsStore.getState().save({ ...unpinned(), isPinned: true });

      expect(
        projects()
          .filter((p) => p.isPinned)
          .map((p) => p.id),
      ).toEqual([unpinned().id]);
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

    it("leaves nothing pinned once the pinned project is deleted", () => {
      useProjectsStore.getState().remove(pinned().id);

      expect(projects().some((p) => p.isPinned)).toBe(false);
    });
  });

  describe("My Projects", () => {
    it("lists the pinned project under its own heading", async () => {
      await render(<ProjectsScreen />);

      expect(screen.getByText("My Projects")).toBeTruthy();
      expect(screen.getByText("Pinned to my desk")).toBeTruthy();
      expect(
        screen.getAllByTestId("project-pinned", {
          includeHiddenElements: true,
        }),
      ).toHaveLength(1);
    });

    it("lists the rest under Other projects, each with a chevron", async () => {
      await render(<ProjectsScreen />);

      expect(screen.getByText("Other projects")).toBeTruthy();
      expect(
        screen.getAllByTestId("project-chevron", {
          includeHiddenElements: true,
        }),
      ).toHaveLength(SAMPLE.length - 1);
    });

    it("ends with a note that projects move with you", async () => {
      await render(<ProjectsScreen />);

      expect(
        screen.getByText(/Projects belong to you, not your desk/),
      ).toBeTruthy();
    });

    it("leaves out the pinned heading when nothing is pinned", async () => {
      useProjectsStore.setState({
        projects: SAMPLE.map((p) => ({ ...p, isPinned: false })),
      });
      await render(<ProjectsScreen />);

      expect(screen.queryByText("Pinned to my desk")).toBeNull();
      expect(screen.getByText("Other projects")).toBeTruthy();
    });

    it("opens a project to edit", async () => {
      await render(<ProjectsScreen />);

      await fireEvent.press(screen.getByLabelText(`Edit ${SAMPLE[0]!.title}`));

      expect(mockPush).toHaveBeenCalledWith({
        pathname: "/projects/[id]",
        params: { id: SAMPLE[0]!.id },
      });
    });

    it("opens a blank project from New", async () => {
      await render(<ProjectsScreen />);

      await fireEvent.press(screen.getByLabelText("New project"));

      expect(mockPush).toHaveBeenCalledWith({
        pathname: "/projects/[id]",
        params: { id: "new" },
      });
    });
  });

  describe("a new project", () => {
    beforeEach(() => {
      mockParams = { id: "new" };
    });

    it("starts blank, with nothing to delete", async () => {
      await render(<EditProjectScreen />);

      expect(screen.getByText("New project")).toBeTruthy();
      expect(screen.queryByLabelText("Delete project")).toBeNull();
    });

    it("offers Save only once it has a title", async () => {
      await render(<EditProjectScreen />);
      expect(screen.queryByText("Save")).toBeNull();

      await typeTitle("   ");
      expect(screen.queryByText("Save")).toBeNull();

      await typeTitle("Pixel editor");
      expect(screen.getByText("Save")).toBeTruthy();
    });

    it("guesses the link type from the address until you choose", async () => {
      await render(<EditProjectScreen />);
      await fireEvent.press(screen.getByLabelText("Add a link"));

      await fireEvent.changeText(
        screen.getByPlaceholderText("github.com/you/project"),
        "github.com/ada/pixels",
      );
      expect(screen.getByLabelText("Repo")).toBeSelected();

      await fireEvent.press(screen.getByLabelText("Demo"));
      expect(screen.getByLabelText("Demo")).toBeSelected();
    });

    it("shows what each link is on its card", async () => {
      await render(<EditProjectScreen />);
      await fireEvent.press(screen.getByLabelText("Add a link"));
      await fireEvent.changeText(
        screen.getByPlaceholderText("github.com/you/project"),
        "github.com/ada/pixels",
      );

      await fireEvent.press(screen.getByText("Add link"));

      // The mocked sheet stays rendered: its Repo chip is the other one.
      expect(screen.getAllByText("Repo")).toHaveLength(2);
      expect(screen.getByText("https://github.com/ada/pixels")).toBeTruthy();
    });

    it("saves it pinned, unpinning the last one", async () => {
      await render(<EditProjectScreen />);
      await typeTitle("Pixel editor");
      await fireEvent(screen.getByTestId("pinned-switch"), "press");

      await fireEvent.press(screen.getByLabelText("Save project"));

      const added = projects().find((p) => p.title === "Pixel editor")!;
      expect(added.isPinned).toBe(true);
      expect(projects().filter((p) => p.isPinned)).toEqual([added]);
      expect(mockBack).toHaveBeenCalledTimes(1);
    });

    it("saves once, however fast you tap", async () => {
      await render(<EditProjectScreen />);
      await typeTitle("Pixel editor");
      const save = screen.getByLabelText("Save project");

      await fireEvent.press(save);
      await fireEvent.press(save);

      expect(projects().filter((p) => p.title === "Pixel editor")).toHaveLength(
        1,
      );
      expect(mockBack).toHaveBeenCalledTimes(1);
    });
  });

  describe("an existing project", () => {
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

    it("asks before deleting", async () => {
      mockParams = { id: unpinned().id };
      await render(<EditProjectScreen />);

      await fireEvent.press(screen.getByLabelText("Delete project"));

      expect(screen.getByText("Delete this project?")).toBeTruthy();
      expect(projects().some((p) => p.id === unpinned().id)).toBe(true);
    });

    it("deletes once you confirm, and goes back", async () => {
      mockParams = { id: unpinned().id };
      await render(<EditProjectScreen />);
      await fireEvent.press(screen.getByLabelText("Delete project"));

      await fireEvent.press(screen.getByText("Delete"));

      expect(projects().some((p) => p.id === unpinned().id)).toBe(false);
      expect(mockBack).toHaveBeenCalledTimes(1);
      // No "isn't here any more" on the way out.
      expect(screen.queryByText(/isn't here any more/)).toBeNull();
    });

    it("says so when the project isn't there", async () => {
      mockParams = { id: "gone" };
      await render(<EditProjectScreen />);

      expect(screen.getByText(/This project isn't here any more/)).toBeTruthy();
      expect(screen.queryByLabelText("Save project")).toBeNull();
    });
  });
});
