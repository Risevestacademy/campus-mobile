import { useSessionStore } from "@store/session";
import { render } from "@testing-library/react-native";
import React from "react";

import RootLayout from "../../src/app/_layout";

jest.mock("../../src/global.css", () => ({}));

const mockProtectedCalls: { name?: string; guard?: boolean }[] = [];

jest.mock("expo-router", () => {
  const mockReact = jest.requireActual("react");
  const MockScreen = ({ name }: { name?: string }) =>
    mockReact.createElement("Screen", { name });
  const MockProtected = ({
    guard,
    children,
  }: {
    guard?: boolean;
    children?: React.ReactNode;
  }) => {
    mockReact.Children.forEach(children, (child: unknown) => {
      if (
        child &&
        typeof child === "object" &&
        "props" in child &&
        child.props &&
        typeof child.props === "object"
      ) {
        const props = child.props as { name?: string };
        mockProtectedCalls.push({
          name: props.name,
          guard,
        });
      }
    });
    return mockReact.createElement("Protected", { guard }, children);
  };

  const MockStack = ({ children }: { children?: React.ReactNode }) =>
    mockReact.createElement("Stack", null, children);
  MockStack.Screen = MockScreen;
  MockStack.Protected = MockProtected;

  return {
    useRouter: () => ({ push: jest.fn() }),
    Stack: MockStack,
  };
});

jest.mock("uniwind", () => ({
  ...jest.requireActual("uniwind"),
  useResolveClassNames: () => ({}),
}));

// The guards don't depend on the socket or the profile; the real ones would
// open a socket and fetch /me, leaving retries running after the tests end.
jest.mock("@shared/components/providers/ws", () => ({
  WebSocketProvider: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock("@shared/hooks/useWs", () => ({
  useWs: () => ({ status: "idle", subscribe: () => () => {} }),
}));

jest.mock("@shared/hooks/useMe", () => ({
  useMe: () => ({ data: undefined }),
}));

describe("RootLayout Protected Route Guards", () => {
  beforeEach(() => {
    mockProtectedCalls.length = 0;
    // Real hydrate finds no stored tokens and signs the session out mid-test.
    useSessionStore.setState({
      status: "loading",
      hasInvite: false,
      onboarding: false,
      hydrate: async () => {},
    });
  });

  it("allows access to (auth) with loading state and blocks (app) while hydration is in progress", async () => {
    useSessionStore.setState({ status: "loading", hasInvite: false });
    await render(<RootLayout />);

    const authCall = mockProtectedCalls.find((c) => c.name === "(auth)");
    const appCall = mockProtectedCalls.find((c) => c.name === "(app)");

    expect(authCall?.guard).toBe(true);
    expect(appCall?.guard).toBe(false);
  });

  it("allows access to (auth) and disallows (app) when unauthenticated", async () => {
    useSessionStore.setState({ status: "unauthenticated", hasInvite: false });
    await render(<RootLayout />);

    const authCall = mockProtectedCalls.find((c) => c.name === "(auth)");
    const appCall = mockProtectedCalls.find((c) => c.name === "(app)");

    expect(authCall?.guard).toBe(true);
    expect(appCall?.guard).toBe(false);
  });

  it("allows access to (auth) and disallows (app) when authenticated with pending invite", async () => {
    useSessionStore.setState({ status: "authenticated", hasInvite: true });
    await render(<RootLayout />);

    const authCall = mockProtectedCalls.find((c) => c.name === "(auth)");
    const appCall = mockProtectedCalls.find((c) => c.name === "(app)");

    expect(authCall?.guard).toBe(true);
    expect(appCall?.guard).toBe(false);
  });

  it("allows access to (app) and disallows (auth) when authenticated with accepted invite", async () => {
    useSessionStore.setState({ status: "authenticated", hasInvite: false });
    await render(<RootLayout />);

    const authCall = mockProtectedCalls.find((c) => c.name === "(auth)");
    const appCall = mockProtectedCalls.find((c) => c.name === "(app)");

    expect(authCall?.guard).toBe(false);
    expect(appCall?.guard).toBe(true);
  });

  it("keeps (auth) open and (app) closed while onboarding after accepting the invite", async () => {
    useSessionStore.setState({
      status: "authenticated",
      hasInvite: false,
      onboarding: true,
    });
    await render(<RootLayout />);

    const authCall = mockProtectedCalls.find((c) => c.name === "(auth)");
    const appCall = mockProtectedCalls.find((c) => c.name === "(app)");

    expect(authCall?.guard).toBe(true);
    expect(appCall?.guard).toBe(false);
  });
});
