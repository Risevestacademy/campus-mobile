import {
  startCallKeepAlive,
  stopCallKeepAlive,
} from "@shared/lib/callKeepAlive";
import { create } from "zustand";

/** What the ongoing notification says while a hold keeps the app running. */
export type HoldNotice = { title: string; text: string };

type Hold = { id: number; notice: HoldNotice };

type BackgroundHoldStore = {
  /** Oldest first; the first one's notice is the one shown. */
  holds: Hold[];
  /** Keeps the app and its socket running in the background until released. */
  hold: (notice: HoldNotice) => () => void;
};

let nextId = 0;

/**
 * Things that must keep running when the app goes to the background: a call
 * you're in, a broadcast you're hearing. While any is held, the world socket
 * stays open in the background and, on Android, a foreground service keeps
 * the process alive. iOS does the same for an app with live audio, through
 * the `audio` background mode.
 */
export const useBackgroundHoldStore = create<BackgroundHoldStore>(
  (set, get) => ({
    holds: [],
    hold: (notice) => {
      const id = ++nextId;
      set(({ holds }) => ({ holds: [...holds, { id, notice }] }));
      sync(get().holds);
      return () => {
        set(({ holds }) => ({ holds: holds.filter((h) => h.id !== id) }));
        sync(get().holds);
      };
    },
  }),
);

/** Whether anything needs the app kept running in the background. */
export const isHeldInBackground = () =>
  useBackgroundHoldStore.getState().holds.length > 0;

// The notice last shown, so a hold coming or going only restarts the
// service when what it says changes.
let shown: HoldNotice | null = null;

function sync(holds: Hold[]) {
  const notice = holds[0]?.notice ?? null;
  if (notice === null) {
    if (shown) void stopCallKeepAlive();
    shown = null;
    return;
  }
  if (shown?.title === notice.title && shown.text === notice.text) return;
  shown = notice;
  void startCallKeepAlive(notice.title, notice.text);
}
