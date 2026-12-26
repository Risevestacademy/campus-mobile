import { useEntryRequestStore } from "@features/campus/store/entryRequest";
import type { ServerMessage } from "@shared/lib/ws";
import { useWorldStore } from "@store/world";
import { act, render, screen } from "@testing-library/react-native";
import React from "react";

import RequestLobby from "../../src/app/(app)/space/[id]/request-lobby";

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ id: "pod-1" }),
  useRouter: () => ({ back: jest.fn(), dismissTo: jest.fn() }),
}));

jest.mock("@shared/hooks/useWs", () => ({
  useWs: () => ({ send: jest.fn(() => true), subscribe: () => () => {} }),
}));

jest.mock("@features/campus/hooks/useHappeningNow", () => ({
  useHappeningNow: () => [],
}));

describe("request lobby route", () => {
  beforeEach(() => {
    useWorldStore.getState().reset();
    useEntryRequestStore.getState().clear();
  });

  it("names the space from the map", async () => {
    await render(<RequestLobby />);

    await act(() =>
      useWorldStore.getState().apply({
        type: "snapshot",
        players: [],
        spaces: [{ spaceKey: "pod-1", name: "Study Pod 1" }],
        lockableSpaces: ["pod-1"],
        lockedSpaces: ["pod-1"],
      } as unknown as ServerMessage),
    );

    expect(
      screen.getByText("You haven't asked to join Study Pod 1"),
    ).toBeTruthy();
  });

  it("falls back to the space's key before the map loads", async () => {
    await render(<RequestLobby />);

    expect(screen.getByText("You haven't asked to join pod-1")).toBeTruthy();
  });
});
