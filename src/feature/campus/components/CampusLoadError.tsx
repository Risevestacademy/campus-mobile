import { Button, Text } from "@shared/components/atoms";
import SafeArea from "@shared/components/safearea/SafeArea";
import { WifiOff } from "lucide-react-native";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";

type CampusLoadErrorProps = {
  onRetry: () => void;
  isRetrying: boolean;
};

/**
 * Shown when the cohort campus opens in couldn't be looked up. Kept apart
 * from NoCohort: a failed request must never read as "you have no cohort".
 */
export function CampusLoadError({ onRetry, isRetrying }: CampusLoadErrorProps) {
  const iconColor = useCSSVariable("--color-text-muted") as string;

  return (
    <SafeArea className="items-center justify-center gap-3 px-8">
      <View className="mb-2 size-16 items-center justify-center rounded-full bg-bg-hover">
        <WifiOff width={28} height={28} color={iconColor} />
      </View>
      <Text variant="h4" className="text-center text-text-primary">
        Couldn’t load campus
      </Text>
      <Text variant="body-md" className="text-center text-text-secondary">
        Check your connection and try again.
      </Text>
      <Button
        variant="secondary"
        size="sm"
        label="Try again"
        loading={isRetrying}
        onPress={onRetry}
      />
    </SafeArea>
  );
}
