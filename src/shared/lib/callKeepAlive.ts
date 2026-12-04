import { requireOptionalNativeModule } from "expo";

type CallKeepAliveModule = {
  start(title: string, text: string): Promise<boolean>;
  stop(): Promise<void>;
};

// Android only (modules/call-keep-alive). iOS keeps calls running through
// the `audio` background mode instead, so there's nothing to start there.
const native =
  requireOptionalNativeModule<CallKeepAliveModule>("CallKeepAlive");

/**
 * Runs Android's foreground service, with an ongoing notification, so the
 * app keeps its microphone and socket in the background. Calling it again
 * updates the notification. Resolves false where it can't run.
 */
export async function startCallKeepAlive(
  title: string,
  text: string,
): Promise<boolean> {
  if (!native) return false;
  try {
    return await native.start(title, text);
  } catch (error) {
    console.warn("Couldn't keep the call alive in the background:", error);
    return false;
  }
}

export async function stopCallKeepAlive(): Promise<void> {
  if (!native) return;
  try {
    await native.stop();
  } catch (error) {
    console.warn("Couldn't stop the background call service:", error);
  }
}
