import { requireOptionalNativeModule } from "expo";
import { PermissionsAndroid, Platform } from "react-native";

type CallKeepAliveModule = {
  start(title: string, text: string): Promise<boolean>;
  stop(): Promise<void>;
};

// Android only (modules/call-keep-alive). iOS keeps calls running through
// the `audio` background mode instead, so there's nothing to start there.
const native =
  requireOptionalNativeModule<CallKeepAliveModule>("CallKeepAlive");

// Asked once per launch: after that, Android remembers the answer.
let askedForNotifications = false;

/**
 * Android 13+ hides the service's notification without this permission,
 * leaving no way back to the call from the notification shade. Asked after
 * the service has started, because the dialog can count as the app being in
 * the background, where the service can't start. True once it's granted now.
 */
async function askForNotifications(): Promise<boolean> {
  if (askedForNotifications) return false;
  if (Platform.OS !== "android" || Number(Platform.Version) < 33) return false;
  askedForNotifications = true;
  const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
  if (await PermissionsAndroid.check(permission)) return false;
  const answer = await PermissionsAndroid.request(permission);
  return answer === PermissionsAndroid.RESULTS.GRANTED;
}

/**
 * Runs Android's foreground service, with an ongoing notification, so the
 * app keeps its microphone and socket in the background. Calling it again
 * updates the notification. Resolves false where it can't run, including
 * iOS and when the native module is missing.
 */
export async function startCallKeepAlive(
  title: string,
  text: string,
): Promise<boolean> {
  if (!native) return false;
  try {
    const started = await native.start(title, text);
    // Granted just now: post the notification again so it shows.
    if (started && (await askForNotifications())) {
      await native.start(title, text);
    }
    return started;
  } catch (error) {
    console.warn("Couldn't keep the call alive in the background:", error);
    return false;
  }
}

/** Stops the service; does nothing where there's none. */
export async function stopCallKeepAlive(): Promise<void> {
  if (!native) return;
  try {
    await native.stop();
  } catch (error) {
    console.warn("Couldn't stop the background call service:", error);
  }
}
