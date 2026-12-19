import { CohortsService } from "@services/cohorts";
import {
  pickAdminCohort,
  useCampusCohort,
} from "@shared/hooks/useCampusCohort";
import { useMe } from "@shared/hooks/useMe";
import { useSessionStore } from "@store/session";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import React from "react";

jest.mock("@shared/hooks/useMe", () => ({ useMe: jest.fn() }));
jest.mock("@services/cohorts", () => ({
  CohortsService: { list: jest.fn() },
}));

const mockUseMe = jest.mocked(useMe);
const list = jest.mocked(CohortsService.list);

function cohort(id: string, status: "upcoming" | "active" | "completed") {
  return {
    id,
    status,
    name: id,
    code: id.toUpperCase(),
    startDate: null,
    endDate: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

function signedInAs(
  systemRole: "user" | "admin" | "super_admin",
  membership: { cohortId: string } | null,
) {
  mockUseMe.mockReturnValue({
    data: { membership, memberships: [], user: { systemRole } },
    isPending: false,
  } as unknown as ReturnType<typeof useMe>);
}

function wrapper({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

beforeEach(() => {
  list.mockReset();
  useSessionStore.setState({ status: "authenticated" });
});

describe("pickAdminCohort", () => {
  test("prefers the newest active cohort", () => {
    expect(
      pickAdminCohort([
        cohort("next", "upcoming"),
        cohort("now", "active"),
        cohort("older", "active"),
      ])?.id,
    ).toBe("now");
  });

  test("falls back to upcoming, then completed", () => {
    expect(
      pickAdminCohort([cohort("old", "completed"), cohort("next", "upcoming")])
        ?.id,
    ).toBe("next");
    expect(pickAdminCohort([cohort("old", "completed")])?.id).toBe("old");
  });

  test("is null with no cohorts", () => {
    expect(pickAdminCohort([])).toBeNull();
  });
});

test("a member enters their own cohort without listing cohorts", async () => {
  signedInAs("user", { cohortId: "mine" });

  const { result } = await renderHook(() => useCampusCohort(), { wrapper });

  expect(result.current).toEqual(
    expect.objectContaining({
      cohortId: "mine",
      isAdmin: false,
      loading: false,
      failed: false,
    }),
  );
  expect(list).not.toHaveBeenCalled();
});

test("an admin with no cohort enters the newest active one", async () => {
  signedInAs("admin", null);
  list.mockResolvedValue({
    items: [cohort("next", "upcoming"), cohort("now", "active")],
    meta: { page: 1, perPage: 100, total: 2, totalPages: 1 },
  });

  const { result } = await renderHook(() => useCampusCohort(), { wrapper });

  await waitFor(() => expect(result.current.cohortId).toBe("now"));
  expect(result.current).toEqual(
    expect.objectContaining({
      cohortId: "now",
      isAdmin: true,
      loading: false,
      failed: false,
    }),
  );
});

test("a member in no cohort has none, and cohorts aren't listed", async () => {
  signedInAs("user", null);

  const { result } = await renderHook(() => useCampusCohort(), { wrapper });

  expect(result.current).toEqual(
    expect.objectContaining({
      cohortId: null,
      isAdmin: false,
      loading: false,
      failed: false,
    }),
  );
  expect(list).not.toHaveBeenCalled();
});

test("an admin whose cohort list fails is told so, not that none exist", async () => {
  signedInAs("admin", null);
  list.mockRejectedValueOnce(new Error("offline"));

  const { result } = await renderHook(() => useCampusCohort(), { wrapper });

  await waitFor(() => expect(result.current.failed).toBe(true));
  expect(result.current).toEqual(
    expect.objectContaining({ cohortId: null, isAdmin: true, loading: false }),
  );

  list.mockResolvedValue({
    items: [cohort("now", "active")],
    meta: { page: 1, perPage: 100, total: 1, totalPages: 1 },
  });
  await act(async () => result.current.retry());

  await waitFor(() => expect(result.current.cohortId).toBe("now"));
  expect(result.current.failed).toBe(false);
});

test("a failed profile load is a failure, not a member without a cohort", async () => {
  const refetch = jest.fn();
  mockUseMe.mockReturnValue({
    data: undefined,
    isPending: false,
    isError: true,
    isRefetching: false,
    refetch,
  } as unknown as ReturnType<typeof useMe>);

  const { result } = await renderHook(() => useCampusCohort(), { wrapper });

  expect(result.current).toEqual(
    expect.objectContaining({ cohortId: null, loading: false, failed: true }),
  );
  result.current.retry();
  expect(refetch).toHaveBeenCalledTimes(1);
  expect(list).not.toHaveBeenCalled();
});
