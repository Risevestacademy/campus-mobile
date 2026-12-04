import { Card, Text } from "@shared/components/atoms";
import { cn } from "@shared/utils/style";
import { Hand, MessageCircle, Navigation } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { withUniwind } from "uniwind";

const StyledHand = withUniwind(Hand);
const StyledMessageCircle = withUniwind(MessageCircle);
const StyledNavigation = withUniwind(Navigation);

type DeskActionsProps = {
  name: string;
  onGoTo: () => void;
  /** Only when they're on campus, and this device stands for you. */
  canGoTo: boolean;
};

/** What you can do at someone else's desk. */
export function DeskActions({ name, onGoTo, canGoTo }: DeskActionsProps) {
  // Wave and Message wait on their own flows: world has no wave yet.
  const actions = [
    { text: "Wave", icon: StyledHand },
    { text: "Message", icon: StyledMessageCircle },
    {
      text: "Go to",
      icon: StyledNavigation,
      onPress: onGoTo,
      canPress: canGoTo,
    },
  ];

  return (
    <View className="flex-row gap-2">
      {actions.map((e) => {
        const Icon = e.icon;
        const disabled = !e.onPress || !e.canPress;
        return (
          <Pressable
            key={e.text}
            className={cn("flex-1", disabled && "opacity-50")}
            onPress={e.onPress}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={`${e.text} ${name}`}
            accessibilityState={{ disabled }}
          >
            <Card className="items-center justify-center gap-1 rounded-lg border border-border-default px-2 py-3">
              <Icon colorClassName="accent-text-link" />
              <Text className="text-center" variant="body-md">
                {e.text}
              </Text>
            </Card>
          </Pressable>
        );
      })}
    </View>
  );
}
