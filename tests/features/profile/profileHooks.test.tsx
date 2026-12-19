import { useUpdateProfile } from "@features/profile/hooks";
import { ProfileService } from "@services/profile";
import { useMemberProfile } from "@shared/hooks/useMemberProfile";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import React from "react";

function setup() {
  const client = new QueryClient({
    // No garbage-collection timers left running after the test.
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

describe("useMemberProfile", () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it("waits while the id is unknown, then fetches it", async () => {
    const view = jest
      .spyOn(ProfileService, "viewMemberProfile")
      .mockResolvedValue({ id: "bo" } as never);
    const { wrapper } = setup();

    const { result, rerender } = await renderHook(
      ({ id }: { id?: string }) => useMemberProfile(id),
      { wrapper, initialProps: { id: undefined } },
    );
    expect(view).not.toHaveBeenCalled();

    await rerender({ id: "bo" });

    await waitFor(() => expect(result.current.data).toEqual({ id: "bo" }));
    expect(view).toHaveBeenCalledWith("bo");
  });
});

describe("useUpdateProfile", () => {
  it("refetches every member card, so the desk shows your new bio", async () => {
    jest
      .spyOn(ProfileService, "updateProfile")
      .mockResolvedValue(undefined as never);
    const { client, wrapper } = setup();
    const invalidate = jest.spyOn(client, "invalidateQueries");

    const { result } = await renderHook(() => useUpdateProfile(), { wrapper });
    await act(() => result.current.update({ bio: "Drawing." } as never));

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["profile/member"] });
  });
});
