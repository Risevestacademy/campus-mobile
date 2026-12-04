import { Switch } from "@shared/components/atoms";
import { Hand, Link, UserRound } from "lucide-react-native";
import { useMemo, useState } from "react";

import { ProfileSeparatedCard } from "./ProfileSeperatedCard";

/**
 * What others see at your desk. Local for now: the API has nowhere to keep
 * these yet.
 */
export function DeskSettings() {
  const [showAvailability, setShowAvailability] = useState(true);
  const [allowWaves, setAllowWaves] = useState(true);
  const [showPortfolio, setShowPortfolio] = useState(true);

  const settings = useMemo(
    () => [
      {
        icon: UserRound,
        title: "Show my availability",
        suffix: (
          <Switch
            value={showAvailability}
            onChange={setShowAvailability}
            accessibilityLabel="Show my availability"
            testID="availability-switch"
          />
        ),
      },
      {
        icon: Hand,
        title: "Let people wave at me",
        suffix: (
          <Switch
            value={allowWaves}
            onChange={setAllowWaves}
            accessibilityLabel="Let people wave at me"
            testID="waves-switch"
          />
        ),
      },
      {
        icon: Link,
        title: "Show my portfolio link",
        suffix: (
          <Switch
            value={showPortfolio}
            onChange={setShowPortfolio}
            accessibilityLabel="Show my portfolio link"
            testID="portfolio-switch"
          />
        ),
      },
    ],
    [showAvailability, allowWaves, showPortfolio],
  );

  return <ProfileSeparatedCard data={settings} />;
}
