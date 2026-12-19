import { CampusScreen } from "@features/campus";
import { useCampusCohort } from "@shared/hooks/useCampusCohort";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react-native";
import React from "react";

jest.mock("@shared/hooks/useCampusCohort", () => ({
  useCampusCohort: jest.fn(),
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
}));

jest.mock("@core/realtime", () => ({
  useAvailability: () => ({
    status: "online",
    until: null,
    setStatus: jest.fn(),
  }),
}));

const mockUseCampusCohort = jest.mocked(useCampusCohort);

function campusCohort(
  state: Partial<ReturnType<typeof useCampusCohort>>,
): ReturnType<typeof useCampusCohort> {
  return {
    cohortId: null,
    isAdmin: false,
    loading: false,
    failed: false,
    retry: jest.fn(),
    retrying: false,
    ...state,
  };
}

async function renderCampus() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, enabled: false } },
  });
  await render(
    <QueryClientProvider client={queryClient}>
      <CampusScreen />
    </QueryClientProvider>,
  );
}

test("a member in no cohort is told they'll see campus once added", async () => {
  mockUseCampusCohort.mockReturnValue(campusCohort({}));

  await renderCampus();

  expect(screen.getByText("You’re not in a cohort yet")).toBeTruthy();
});

test("an admin is told only when no cohort exists at all", async () => {
  mockUseCampusCohort.mockReturnValue(campusCohort({ isAdmin: true }));

  await renderCampus();

  expect(screen.getByText("No cohorts yet")).toBeTruthy();
});

test("a failed lookup offers a retry instead of saying there's no cohort", async () => {
  const retry = jest.fn();
  mockUseCampusCohort.mockReturnValue(
    campusCohort({ isAdmin: true, failed: true, retry }),
  );

  await renderCampus();

  expect(screen.getByText("Couldn’t load campus")).toBeTruthy();
  expect(screen.queryByText("No cohorts yet")).toBeNull();
  await fireEvent.press(screen.getByText("Try again"));
  expect(retry).toHaveBeenCalledTimes(1);
});
