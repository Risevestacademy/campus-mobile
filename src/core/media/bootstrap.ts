/**
 * Media setup that has to run once, before anything joins a call. Import it
 * for its side effects from the root layout.
 */
import { registerGlobals } from "@livekit/react-native";
import { polyfillAbortReason } from "@shared/lib/abortReason";

registerGlobals();
// After LiveKit's globals: its cancelled joins read `signal.reason`.
polyfillAbortReason();
