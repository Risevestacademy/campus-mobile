import { useActiveCohort } from "@shared/hooks/useActiveCohort";
import { useCohortStore } from "@store/cohort";
import { renderHook } from "@testing-library/react-native";

const mockMe = { data: undefined as unknown };

jest.mock("@shared/hooks/useMe", () => ({
  useMe: () => mockMe,
}));

const place = (cohortId: string, name: string) => ({
  cohortId,
  role: "student",
  cohort: { name, code: name },
});

describe("useActiveCohort", () => {
  beforeEach(() => {
    useCohortStore.setState({ activeCohortId: null });
    mockMe.data = {
      membership: place("c3", "Cohort 3"),
      memberships: [place("c3", "Cohort 3"), place("c2", "Cohort 2")],
    };
  });

  it("starts on the newest cohort", async () => {
    const { result } = await renderHook(() => useActiveCohort());

    expect(result.current.cohortId).toBe("c3");
    expect(result.current.memberships).toHaveLength(2);
  });

  it("follows the cohort the person chose", async () => {
    useCohortStore.setState({ activeCohortId: "c2" });

    const { result } = await renderHook(() => useActiveCohort());

    expect(result.current.cohortId).toBe("c2");
    expect(result.current.active?.cohort?.name).toBe("Cohort 2");
  });

  it("falls back to the newest when the chosen cohort is gone", async () => {
    useCohortStore.setState({ activeCohortId: "left-long-ago" });

    const { result } = await renderHook(() => useActiveCohort());

    expect(result.current.cohortId).toBe("c3");
  });

  it("reads the single membership of an older response", async () => {
    mockMe.data = { membership: place("c1", "Cohort 1") };

    const { result } = await renderHook(() => useActiveCohort());

    expect(result.current.cohortId).toBe("c1");
  });

  it("has no cohort for an account without a place", async () => {
    mockMe.data = { membership: null, memberships: [] };

    const { result } = await renderHook(() => useActiveCohort());

    expect(result.current.cohortId).toBeNull();
    expect(result.current.active).toBeNull();
  });
});
