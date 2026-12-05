import * as SecureStore from "expo-secure-store";
import { create } from "zustand";

const ACTIVE_COHORT_KEY = "active_cohort_id";

type CohortStore = {
  activeCohortId: string | null;

  hydrate: () => Promise<void>;
  setActive: (cohortId: string) => Promise<void>;
  clear: () => Promise<void>;
};

export const useCohortStore = create<CohortStore>((set) => ({
  activeCohortId: null,

  hydrate: async () => {
    try {
      const stored = await SecureStore.getItemAsync(ACTIVE_COHORT_KEY);
      if (stored) set({ activeCohortId: stored });
    } catch (error) {
      console.error("Failed to hydrate active cohort:", error);
    }
  },

  setActive: async (cohortId) => {
    set({ activeCohortId: cohortId });

    try {
      await SecureStore.setItemAsync(ACTIVE_COHORT_KEY, cohortId);
    } catch (error) {
      console.error("Failed to persist active cohort:", error);
    }
  },

  clear: async () => {
    set({ activeCohortId: null });

    try {
      await SecureStore.deleteItemAsync(ACTIVE_COHORT_KEY);
    } catch (error) {
      console.error("Failed to clear active cohort:", error);
    }
  },
}));
