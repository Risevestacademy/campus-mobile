import { BottomSheet } from "@shared/components";
import { Button, Text } from "@shared/components/atoms";
import { useSheetVisibility } from "@shared/hooks/ui/useSheetVisibility";
import { Linking } from "react-native";

/** Says Campus isn't allowed the microphone or camera, and where to fix it. */
export function MediaBlockedSheet({
  visible,
  onDismiss,
  kind = "microphone",
}: {
  visible: boolean;
  onDismiss: () => void;
  kind?: "microphone" | "camera";
}) {
  const { ref, onDismiss: dismissed } = useSheetVisibility(visible, onDismiss);

  return (
    <BottomSheet ref={ref} onDismiss={dismissed}>
      <Text variant="h4">Campus can&apos;t use your {kind}</Text>
      <Text color="secondary">
        {kind === "microphone"
          ? "Allow microphone access in Settings so people in your space can hear you."
          : "Allow camera access in Settings so people in your space can see you."}
      </Text>
      <Button
        label="Open Settings"
        onPress={() => {
          void Linking.openSettings();
          onDismiss();
        }}
      />
    </BottomSheet>
  );
}
