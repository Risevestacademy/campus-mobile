import { ApiError } from "@core/api/error";
import CreatePasswordScreen from "@features/auth/screens/CreatePasswordScreen";
import { useSessionStore } from "@store/session";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import React from "react";

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockRouter = { push: mockPush, replace: mockReplace };

const mockRedirect = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  Redirect: ({ href }: { href: string }) => {
    mockRedirect(href);
    return null;
  },
}));

const mockDecideOnInvite = jest.fn();
const mockValidateData = {
  id: "invite-123",
  user: { email: "student@campus.com", displayName: "Student Name" },
  cohortRole: "Student",
  cohort: { name: "Cohort 1", startDate: "2026-09-01T00:00:00Z" },
  track: { name: "Software Development" },
};

type ValidateResult = {
  data: typeof mockValidateData | undefined;
  error: unknown;
  isLoading: boolean;
  isRefetching: boolean;
  refetch: jest.Mock;
};

const mockRefetch = jest.fn();

const validateResult = (
  overrides: Partial<ValidateResult> = {},
): ValidateResult => ({
  data: mockValidateData,
  error: null,
  isLoading: false,
  isRefetching: false,
  refetch: mockRefetch,
  ...overrides,
});

let mockValidateResult = validateResult();

const mockInviteDecisionHookResult = {
  decideOnInvite: mockDecideOnInvite,
  isLoading: false,
};

jest.mock("@features/auth/hooks", () => ({
  useInviteDecision: () => mockInviteDecisionHookResult,
  useInviteValidate: () => mockValidateResult,
}));

const renderWithProviders = (ui: React.ReactElement) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
};

describe("CreatePasswordScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockValidateResult = validateResult();
  });

  it("renders invitation details card with validate data", async () => {
    await renderWithProviders(<CreatePasswordScreen />);

    expect(screen.getByText("Are your details correct?")).toBeTruthy();
    expect(screen.getByText("student@campus.com")).toBeTruthy();
    expect(screen.getByText("Student")).toBeTruthy();
  });

  it("submits decision to accept invite when Continue is pressed", async () => {
    mockDecideOnInvite.mockResolvedValueOnce({ success: true });

    await renderWithProviders(<CreatePasswordScreen />);

    await fireEvent.press(screen.getByText("Continue"));

    await waitFor(() => {
      expect(mockDecideOnInvite).toHaveBeenCalledWith({
        decision: "accept",
        token: "invite-123",
      });
      expect(mockReplace).toHaveBeenCalledWith("/(auth)/AccountVerified");
      expect(useSessionStore.getState().onboarding).toBe(true);
      expect(useSessionStore.getState().hasInvite).toBe(false);
    });
  });

  it("displays expired link modal when invite is declined", async () => {
    const inviteDeclinedError = new ApiError(400, {
      code: "INVITE_ALREADY_DECLINED",
      message: "Declined",
    });
    mockDecideOnInvite.mockRejectedValueOnce(inviteDeclinedError);

    await renderWithProviders(<CreatePasswordScreen />);

    await fireEvent.press(screen.getByText("Continue"));

    await waitFor(() => {
      expect(screen.getByText("Invite link expired")).toBeTruthy();
    });
  });

  it("redirects to InvalidInvitation when invite is already accepted", async () => {
    const inviteAcceptedError = new ApiError(400, {
      code: "INVITE_ALREADY_ACCEPTED",
      message: "Already accepted",
    });
    mockDecideOnInvite.mockRejectedValueOnce(inviteAcceptedError);

    await renderWithProviders(<CreatePasswordScreen />);

    await fireEvent.press(screen.getByText("Continue"));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/(auth)/InvalidInvitation");
    });
  });

  it("falls back to the cohort name when the cohort has no start date", async () => {
    mockValidateResult = validateResult({
      data: {
        ...mockValidateData,
        cohort: { name: "Cohort 1", startDate: null as unknown as string },
      },
    });

    await renderWithProviders(<CreatePasswordScreen />);

    expect(screen.getByText("Cohort 1")).toBeTruthy();
  });

  it("shows no blank card while leaving when there is no invite to answer", async () => {
    mockValidateResult = validateResult({
      data: undefined,
      error: new ApiError(404, {
        code: "NOT_FOUND",
        message: "No invite",
      }),
    });

    await renderWithProviders(<CreatePasswordScreen />);

    expect(screen.queryByText("Are your details correct?")).toBeNull();
    expect(screen.queryByText("Continue")).toBeNull();
    expect(screen.queryByText("Try again")).toBeNull();
  });

  it("redirects to InvalidInvitation when validate says the invite was accepted", async () => {
    mockValidateResult = validateResult({
      data: undefined,
      error: new ApiError(409, {
        code: "INVITE_ALREADY_ACCEPTED",
        message: "Already accepted",
      }),
    });

    await renderWithProviders(<CreatePasswordScreen />);

    expect(mockRedirect).toHaveBeenCalledWith("/(auth)/InvalidInvitation");
    expect(screen.queryByText("Continue")).toBeNull();
  });

  it("shows the expired modal when the invite has lapsed", async () => {
    mockValidateResult = validateResult({
      data: undefined,
      error: new ApiError(403, { code: "INVITE_EXPIRED", message: "Expired" }),
    });

    await renderWithProviders(<CreatePasswordScreen />);

    expect(screen.getByText("Invite link expired")).toBeTruthy();
    expect(screen.queryByText("Continue")).toBeNull();
  });

  it("offers a retry when the invite can't be loaded", async () => {
    mockValidateResult = validateResult({
      data: undefined,
      error: new Error("Network request failed"),
    });

    await renderWithProviders(<CreatePasswordScreen />);

    expect(screen.queryByText("Continue")).toBeNull();
    await fireEvent.press(screen.getByText("Try again"));
    expect(mockRefetch).toHaveBeenCalled();
  });
});
