import { useCohortStore } from "@store/cohort";
import * as SecureStore from "expo-secure-store";

describe("cohort store", () => {
  beforeEach(() => {
    (SecureStore as unknown as { __clearStore: () => void }).__clearStore();
    useCohortStore.setState({ activeCohortId: null });
  });

  it("remembers the cohort the person chose", async () => {
    await useCohortStore.getState().setActive("c2");

    expect(useCohortStore.getState().activeCohortId).toBe("c2");
    expect(await SecureStore.getItemAsync("active_cohort_id")).toBe("c2");
  });

  it("restores the saved cohort on hydrate", async () => {
    await SecureStore.setItemAsync("active_cohort_id", "c3");

    await useCohortStore.getState().hydrate();

    expect(useCohortStore.getState().activeCohortId).toBe("c3");
  });

  it("stays unset when nothing was saved", async () => {
    await useCohortStore.getState().hydrate();

    expect(useCohortStore.getState().activeCohortId).toBeNull();
  });

  it("forgets the choice on clear", async () => {
    await useCohortStore.getState().setActive("c2");

    await useCohortStore.getState().clear();

    expect(useCohortStore.getState().activeCohortId).toBeNull();
    expect(await SecureStore.getItemAsync("active_cohort_id")).toBeNull();
  });
});
