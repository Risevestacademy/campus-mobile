import { SpaceInfoScreen } from "@features/campus";
import { useEntryRequestStore } from "@features/campus/store/entryRequest";
import type { Space, SpacePerson } from "@features/campus/types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import React from "react";

const mockSend = jest.fn(() => true);
const mockPush = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
    back: jest.fn(),
    canGoBack: () => true,
  }),
}));

jest.mock("@shared/hooks/useWs", () => ({
  useWs: () => ({
    send: mockSend,
    subscribe: () => () => {},
    status: "open",
    socket: null,
  }),
}));

const mockToastError = jest.fn();
jest.mock("@shared/components/atoms", () => ({
  ...jest.requireActual("@shared/components/atoms"),
  toast: {
    success: jest.fn(),
    error: (...args: unknown[]) => mockToastError(...args),
  },
}));

/** People by name; "You" is you. */
const named = (...names: string[]): SpacePerson[] =>
  names.map((name) =>
    name === "You"
      ? { id: "me", name: "Me", isYou: true }
      : { id: name.toLowerCase(), name, isYou: false },
  );

// The facts follow the status given, unless a test sets them itself.
const space = (overrides: Partial<Space>): Space => ({
  key: "pod-1",
  title: "Study Pod 1",
  subtitle: "",
  people: [],
  youAreHere: false,
  participants: 0,
  status: "empty",
  live: overrides.status === "live",
  locked: overrides.status === "locked",
  type: "private",
  ...overrides,
});

describe("SpaceInfoScreen", () => {
  beforeEach(() => {
    mockSend.mockClear();
    mockPush.mockClear();
    mockToastError.mockClear();
    useEntryRequestStore.getState().clear();
  });

  it("goes back to the open request instead of asking again", async () => {
    useEntryRequestStore.getState().start("pod-1", "Study Pod 1");
    await render(<SpaceInfoScreen space={space({ status: "locked" })} />);

    await fireEvent.press(screen.getByText("View request"));

    expect(mockSend).not.toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/(app)/space/[id]/request-lobby",
      params: { id: "pod-1" },
    });
  });

  it("offers Ask to join for a locked room with a meeting on", async () => {
    await render(
      <SpaceInfoScreen
        space={space({
          status: "live",
          live: true,
          locked: true,
          meeting: "Design crit",
          participants: 2,
        })}
      />,
    );

    expect(screen.getByText("Ask to join")).toBeTruthy();
    expect(screen.queryByText("Join")).toBeNull();
    expect(
      screen.getByText(/Design crit is on now, behind a locked door/),
    ).toBeTruthy();
  });

  it("offers to ask to join a locked space, walking to its door", async () => {
    await render(
      <SpaceInfoScreen
        space={space({
          status: "locked",
          people: named("Ada", "Bo", "Cy", "Dee"),
          participants: 4,
        })}
      />,
    );

    expect(
      screen.getByText(
        "Locked for a private session. Ask to join and anyone inside can let you in.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("Ada, Bo and 2 others")).toBeTruthy();

    await fireEvent.press(screen.getByText("Ask to join"));

    expect(mockSend).toHaveBeenCalledWith({
      type: "goToSpace",
      spaceKey: "pod-1",
    });
    // The request waits in the lobby.
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/(app)/space/[id]/request-lobby",
      params: { id: "pod-1" },
    });
  });

  it.each([
    [named("Catherine", "David"), false, "Catherine and David"],
    [named("You", "David"), true, "You and David"],
    [named("You"), true, "Just you"],
  ])("says who's here (%#): %s", async (people, youAreHere, text) => {
    await render(
      <SpaceInfoScreen
        space={space({ people, youAreHere, participants: people.length })}
      />,
    );

    expect(screen.getByText(text)).toBeTruthy();
  });

  it("says so when you can't ask because campus isn't connected", async () => {
    mockSend.mockReturnValueOnce(false);
    await render(<SpaceInfoScreen space={space({ status: "locked" })} />);

    await fireEvent.press(screen.getByText("Ask to join"));

    expect(mockToastError).toHaveBeenCalledWith(
      "You're not connected to campus right now.",
      "Can't ask",
    );
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("offers to ask again after a request ended, saying why", async () => {
    const store = useEntryRequestStore.getState();
    store.start("pod-1", "Study Pod 1");
    store.update({ phase: "ended", reason: "They said no this time." });
    await render(<SpaceInfoScreen space={space({ status: "locked" })} />);

    expect(screen.getByText("They said no this time.")).toBeTruthy();
    await fireEvent.press(screen.getByText("Ask again"));

    expect(mockSend).toHaveBeenCalledWith({
      type: "goToSpace",
      spaceKey: "pod-1",
    });
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/(app)/space/[id]/request-lobby",
      params: { id: "pod-1" },
    });
  });

  it("walks straight into an open space", async () => {
    await render(<SpaceInfoScreen space={space({ type: "common" })} />);

    expect(screen.getByText("Nobody is here")).toBeTruthy();
    expect(screen.queryByText("Ask to join")).toBeNull();

    await fireEvent.press(screen.getByText("Go there"));

    expect(mockSend).toHaveBeenCalledWith({
      type: "goToSpace",
      spaceKey: "pod-1",
    });
  });

  it("names the meeting on in a live space, and offers to join it", async () => {
    await render(
      <SpaceInfoScreen
        space={space({
          status: "live",
          meeting: "Design crit",
          people: named("Ada"),
          participants: 1,
        })}
      />,
    );

    expect(
      screen.getByText("Design crit is on now. Walk in to join."),
    ).toBeTruthy();
    expect(screen.getByText("Ada")).toBeTruthy();
    expect(screen.getByText("Join")).toBeTruthy();
  });
});
