import {
  startCallKeepAlive,
  stopCallKeepAlive,
} from "@shared/lib/callKeepAlive";
import { create } from "zustand";

/** What the ongoing notification says while a hold keeps the app running. */
export type HoldNotice = {
  title: string;
  text: string;
  /**
   * Whether your microphone is on. Android can only keep the microphone in
   * the background with a service started after it was granted, so turning
   * it on restarts the service.
   */
  microphone: boolean;
};

export type HoldHandle = {
  release: () => void;
  /** Changes what the notification says without letting go. */
  update: (notice: HoldNotice) => void;
};

type Hold = { id: number; notice: HoldNotice };

type BackgroundHoldStore = {
  /** Oldest first; the first one's notice is the one shown. */
  holds: Hold[];
  nextId: number;
  /** What the running service shows; null while it isn't running. */
  shown: HoldNotice | null;
  /** Keeps the app and its socket running in the background until released. */
  hold: (notice: HoldNotice) => HoldHandle;
};

const sameNotice = (a: HoldNotice | null, b: HoldNotice | null) =>
  a?.title === b?.title &&
  a?.text === b?.text &&
  a?.microphone === b?.microphone;

/**
 * Things that must keep running when the app goes to the background: today,
 * a call with other people in it. While any is held, the world socket stays
 * open in the background and, on Android, a foreground service keeps the
 * process and its microphone alive. iOS does the same for an app with live
 * audio, through the `audio` background mode.
 */
export const useBackgroundHoldStore = create<BackgroundHoldStore>(
  (set, get) => {
    // Starts, updates or stops the service to match the oldest hold.
    const sync = () => {
      const { holds, shown } = get();
      const notice = holds[0]?.notice ?? null;
      if (sameNotice(notice, shown)) return;
      if (notice === null) {
        set({ shown: null });
        void stopCallKeepAlive();
        return;
      }
      set({ shown: notice });
      void startCallKeepAlive(notice.title, notice.text).then((started) => {
        // Refused (e.g. asked from the background): try again next change.
        if (!started && get().shown === notice) set({ shown: null });
      });
    };

    return {
      holds: [],
      nextId: 1,
      shown: null,
      hold: (notice) => {
        const id = get().nextId;
        set(({ holds }) => ({
          holds: [...holds, { id, notice }],
          nextId: id + 1,
        }));
        sync();
        return {
          release: () => {
            set(({ holds }) => ({ holds: holds.filter((h) => h.id !== id) }));
            sync();
          },
          update: (next) => {
            set(({ holds }) => ({
              holds: holds.map((h) => (h.id === id ? { id, notice: next } : h)),
            }));
            sync();
          },
        };
      },
    };
  },
);

/** Whether anything needs the app kept running in the background. */
export const isHeldInBackground = () =>
  useBackgroundHoldStore.getState().holds.length > 0;

// A service left running by a JS reload or crash outlives its holds;
// nothing is held when the app's JS starts, so stop it.
void stopCallKeepAlive();
