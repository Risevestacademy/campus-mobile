import { Spinner, Text } from "@shared/components/atoms";
import { View } from "react-native";

/** Shown until world's first snapshot says what's on the map. */
export function CampusLoading() {
  return (
    <View className="items-center gap-2">
      <Spinner size={20} />
      <Text variant="caption" color="muted">
        Campus is loading…
      </Text>
    </View>
  );
}
