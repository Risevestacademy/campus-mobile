import { useSessionStore } from "@store/session";
import { Redirect } from "expo-router";

export default function Index() {
  const status = useSessionStore((state) => state.status);
  const hasInvite = useSessionStore((state) => state.hasInvite);
  const onboarding = useSessionStore((state) => state.onboarding);

  if (status === "authenticated") {
    if (hasInvite) {
      return <Redirect href="/(auth)/CreatePassword" />;
    }
    if (onboarding) {
      return <Redirect href="/(auth)/AccountVerified" />;
    }
    return <Redirect href="/(app)/(tabs)/(campus)" />;
  }

  return <Redirect href="/SignIn" />;
}
