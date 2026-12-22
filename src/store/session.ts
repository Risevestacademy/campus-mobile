import {
  clearAuthTokens,
  getAuthTokens,
  getHasInvite,
  getOnboarding,
  isRefreshTokenExpired,
  setHasInvite,
  setOnboarding,
} from "@core/auth/tokenStorage";
import { queryClient } from "@shared/lib/react-query";
import { create } from "zustand";

export type SessionStatus = "loading" | "authenticated" | "unauthenticated";

type SessionStore = {
  status: SessionStatus;
  hasInvite: boolean;
  onboarding: boolean;

  hydrate: () => Promise<void>;
  setAuthenticated: (hasInvite?: boolean) => Promise<void>;
  clearHasInvite: () => Promise<void>;
  startOnboarding: () => Promise<void>;
  finishOnboarding: () => Promise<void>;
  clearSession: (reason?: string) => Promise<void>;
};

export const useSessionStore = create<SessionStore>((set, get) => ({
  status: "loading",
  hasInvite: false,
  onboarding: false,
  hydrate: async () => {
    try {
      const tokens = await getAuthTokens();

      if (!tokens?.accessToken || !tokens?.refreshToken) {
        await get().clearSession("expired");
        return;
      }

      if (await isRefreshTokenExpired()) {
        await get().clearSession("expired");
        return;
      }

      const hasInvite = await getHasInvite();
      const onboarding = await getOnboarding();

      set({
        status: "authenticated",
        hasInvite,
        onboarding,
      });
    } catch (error) {
      console.error("Failed to hydrate session:", error);

      await get().clearSession("expired");
    }
  },

  setAuthenticated: async (hasInvite = false) => {
    try {
      await setHasInvite(hasInvite);
    } catch (error) {
      console.error("Failed to persist hasInvite state:", error);
    }

    set({
      status: "authenticated",
      hasInvite,
    });
  },

  clearHasInvite: async () => {
    try {
      await setHasInvite(false);
    } catch (error) {
      console.error("Failed to clear hasInvite state:", error);
    }

    set({
      hasInvite: false,
    });
  },

  startOnboarding: async () => {
    try {
      await Promise.all([setOnboarding(true), setHasInvite(false)]);
    } catch (error) {
      console.error("Failed to persist onboarding state:", error);
    }

    set({
      hasInvite: false,
      onboarding: true,
    });
  },

  finishOnboarding: async () => {
    try {
      await setOnboarding(false);
    } catch (error) {
      console.error("Failed to clear onboarding state:", error);
    }

    set({
      onboarding: false,
    });
  },

  clearSession: async (_reason?: string) => {
    try {
      await queryClient.cancelQueries();
      queryClient.clear();
    } catch (error) {
      console.error("Failed to cancel queries or clear cache:", error);
    }

    try {
      await clearAuthTokens();
    } catch (error) {
      console.error("Failed to clear auth tokens:", error);
    }

    set({
      status: "unauthenticated",
      hasInvite: false,
      onboarding: false,
    });
  },
}));
