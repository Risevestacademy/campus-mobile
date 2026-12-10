import { CampusScreen } from "@features/campus";
import { useCampusCohort } from "@shared/hooks/useCampusCohort";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react-native";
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
  mockUseCampusCohort.mockReturnValue({
    cohortId: null,
    isAdmin: false,
    loading: false,
  });

  await renderCampus();

  expect(screen.getByText("You’re not in a cohort yet")).toBeTruthy();
});

test("an admin is told only when no cohort exists at all", async () => {
  mockUseCampusCohort.mockReturnValue({
    cohortId: null,
    isAdmin: true,
    loading: false,
  });

  await renderCampus();

  expect(screen.getByText("No cohorts yet")).toBeTruthy();
});
