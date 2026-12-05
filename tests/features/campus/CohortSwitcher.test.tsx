import { fireEvent, render, screen } from "@testing-library/react-native";

import { CohortSwitcher } from "../../../src/feature/campus/components/CohortSwitcher";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

const mockSetActive = jest.fn();
const mockCohort = {
  memberships: [] as {
    cohortId: string;
    role: string;
    cohort: { name: string; code: string };
  }[],
  activeId: "c3",
};

jest.mock("@shared/hooks/useActiveCohort", () => ({
  useActiveCohort: () => ({
    memberships: mockCohort.memberships,
    active:
      mockCohort.memberships.find((m) => m.cohortId === mockCohort.activeId) ??
      null,
    cohortId: mockCohort.activeId,
    setActive: mockSetActive,
  }),
}));

const place = (cohortId: string, name: string, role = "student") => ({
  cohortId,
  role,
  cohort: { name, code: name.replace(" ", "") },
});

describe("CohortSwitcher", () => {
  beforeEach(() => {
    mockSetActive.mockReset();
    mockCohort.activeId = "c3";
    mockCohort.memberships = [
      place("c3", "Cohort 3"),
      place("c2", "Cohort 2", "mentor"),
    ];
  });

  it("shows nothing for a single cohort", async () => {
    mockCohort.memberships = [place("c3", "Cohort 3")];

    await render(<CohortSwitcher />);

    expect(screen.queryByLabelText("Switch cohort")).toBeNull();
  });

  it("names the active cohort and lists them all", async () => {
    await render(<CohortSwitcher />);

    expect(screen.getByLabelText("Switch cohort")).toBeTruthy();
    expect(screen.getAllByText("Cohort 3").length).toBeGreaterThan(0);
    expect(screen.getByText("Cohort 2")).toBeTruthy();
    expect(screen.getByText("Cohort2 · Mentor")).toBeTruthy();
  });

  it("switches to the cohort that is picked", async () => {
    await render(<CohortSwitcher />);

    await fireEvent.press(screen.getByText("Cohort 2"));

    expect(mockSetActive).toHaveBeenCalledWith("c2");
  });

  it("does nothing when the active cohort is picked again", async () => {
    await render(<CohortSwitcher />);

    await fireEvent.press(screen.getAllByText("Cohort 3").at(-1)!);

    expect(mockSetActive).not.toHaveBeenCalled();
  });
});
