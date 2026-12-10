import { Text } from "@shared/components/atoms";
import SafeArea from "@shared/components/safearea/SafeArea";
import { Map } from "lucide-react-native";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";

/**
 * Shown when there's no cohort to open campus in, since world only admits a
 * socket into a cohort: a member not yet placed in one, or an admin when no
 * cohort exists. Says so instead of waiting for a snapshot that never comes.
 */
export function NoCohort({ isAdmin }: { isAdmin: boolean }) {
  const iconColor = useCSSVariable("--color-text-muted") as string;

  return (
    <SafeArea className="items-center justify-center gap-3 px-8">
      <View className="mb-2 size-16 items-center justify-center rounded-full bg-bg-hover">
        <Map width={28} height={28} color={iconColor} />
      </View>
      <Text variant="h4" className="text-center text-text-primary">
        {isAdmin ? "No cohorts yet" : "You’re not in a cohort yet"}
      </Text>
      <Text variant="body-md" className="text-center text-text-secondary">
        {isAdmin
          ? "Campus opens in a cohort, and there aren’t any yet. Create one on the web app and it’ll open here."
          : "You’ll see your campus once you’re added to a cohort. Ask the Rise team if you think this is wrong."}
      </Text>
    </SafeArea>
  );
}
