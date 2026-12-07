import { Switch } from "@shared/components/atoms";
import { Hand, Link, type LucideIcon, UserRound } from "lucide-react-native";

import { ProfileSeparatedCard } from "./ProfileSeperatedCard";

const SETTINGS: { icon: LucideIcon; title: string; testID: string }[] = [
  {
    icon: UserRound,
    title: "Show my availability",
    testID: "availability-switch",
  },
  { icon: Hand, title: "Let people wave at me", testID: "waves-switch" },
  { icon: Link, title: "Show my portfolio link", testID: "portfolio-switch" },
];

/**
 * What others see at your desk. The API has nowhere to keep these yet, so
 * each shows how it works today (on) and can't be changed: a switch that
 * reset on leaving would let you think waves were off when they weren't.
 */
export function DeskSettings() {
  return (
    <ProfileSeparatedCard
      data={SETTINGS.map(({ icon, title, testID }) => ({
        icon,
        title,
        subtitle: "Coming soon",
        suffix: (
          <Switch
            value
            onChange={() => {}}
            disabled
            accessibilityLabel={title}
            testID={testID}
          />
        ),
      }))}
    />
  );
}
