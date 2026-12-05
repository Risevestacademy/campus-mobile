import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { BottomSheet } from "@shared/components";
import { Text } from "@shared/components/atoms";
import { capitalize } from "@shared/helpers";
import { useActiveCohort } from "@shared/hooks/useActiveCohort";
import { cn } from "@shared/utils/style";
import { Check, ChevronDown } from "lucide-react-native";
import React from "react";
import { Pressable, View } from "react-native";
import { withUniwind } from "uniwind";

const StyledCheck = withUniwind(Check);
const StyledChevronDown = withUniwind(ChevronDown);

export function CohortSwitcher() {
  const { memberships, active, setActive } = useActiveCohort();
  const sheet = React.useRef<BottomSheetModal>(null);

  if (memberships.length < 2 || !active) return null;

  const choose = (cohortId: string) => {
    sheet.current?.dismiss();
    if (cohortId !== active.cohortId) void setActive(cohortId);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Switch cohort"
        accessibilityHint="Opens the list of your cohorts"
        onPress={() => sheet.current?.present()}
        className="mb-3 flex-row items-center gap-1.5 self-start rounded-full bg-overlay-white-15 py-1.5 pr-2.5 pl-3.5"
      >
        <Text variant="label" className="text-text-on-dark" numberOfLines={1}>
          {active.cohort?.name ?? "Cohort"}
        </Text>
        <StyledChevronDown size={16} colorClassName="accent-text-on-dark" />
      </Pressable>

      <BottomSheet ref={sheet}>
        <Text variant="h4">Switch cohort</Text>
        <View className="gap-1">
          {memberships.map((place) => {
            const selected = place.cohortId === active.cohortId;
            return (
              <Pressable
                key={place.cohortId}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => choose(place.cohortId)}
                className={cn(
                  "flex-row items-center justify-between rounded-2xl px-4 py-3",
                  selected && "bg-bg-hover",
                )}
              >
                <View className="flex-1 gap-0.5">
                  <Text variant="body-md" numberOfLines={1}>
                    {place.cohort?.name ?? "Cohort"}
                  </Text>
                  <Text variant="caption" color="muted">
                    {[place.cohort?.code, capitalize(place.role)]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                </View>
                {selected ? (
                  <StyledCheck
                    size={18}
                    colorClassName="accent-action-accent"
                  />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>
    </>
  );
}
