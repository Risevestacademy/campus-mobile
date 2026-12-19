import { isApiError } from "@core/api/error";
import { Back } from "@shared/components";
import { Button, Text } from "@shared/components/atoms";
import { View } from "react-native";

type DeskErrorProps = {
  error: unknown;
  onRetry: () => void;
  isRetrying: boolean;
};

/** In place of a desk that didn't load. */
export function DeskError({ error, onRetry, isRetrying }: DeskErrorProps) {
  // The API hides profiles of people you share no cohort with.
  const hidden = isApiError(error) && error.status === 404;

  return (
    <View className="gap-6 p-6 pt-safe-offset-3">
      <Back />
      <View className="items-center gap-3 py-6">
        <Text variant="body-md" color="muted" className="text-center">
          {hidden
            ? "You can only see the desks of people in your cohorts."
            : "Couldn't load this desk."}
        </Text>
        {hidden ? null : (
          <Button
            variant="secondary"
            size="sm"
            label="Try again"
            loading={isRetrying}
            onPress={onRetry}
          />
        )}
      </View>
    </View>
  );
}
