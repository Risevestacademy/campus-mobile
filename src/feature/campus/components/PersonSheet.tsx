import { BottomSheetModal } from "@gorhom/bottom-sheet";
import { BottomSheet, ProjectCard, Skeleton } from "@shared/components";
import {
  Avatar,
  AvatarStatus,
  Card,
  Row,
  Text,
} from "@shared/components/atoms";
import { capitalize, getInitials } from "@shared/helpers";
import { useMe } from "@shared/hooks/useMe";
import { useMemberProfile } from "@shared/hooks/useMemberProfile";
import type { Status } from "@shared/lib/generated/world-protocol";
import type { Project } from "@shared/types";
import { cn } from "@shared/utils/style";
import { Armchair, Hand, MessageCircle, Navigation } from "lucide-react-native";
import React from "react";
import { Pressable, View } from "react-native";
import { withUniwind } from "uniwind";

const StyledArmchair = withUniwind(Armchair);
const StyledHand = withUniwind(Hand);
const StyledMessageCircle = withUniwind(MessageCircle);
const StyledNavigation = withUniwind(Navigation);

type PersonSheetProps = {
  /** Whose card it is; null until one is opened. */
  userId: string | null;
  status?: Status | null;
  /** The space they're in. */
  location?: string;
  onGoTo: () => void;
  /** Only while they're on campus and this device stands for you. */
  canGoTo: boolean;
  onViewDesk: () => void;
  /** The project pinned to their desk, when there's one to show. */
  pinnedProject?: Project;
};

/**
 * Someone you can see on campus, without leaving the map: who they are,
 * what they're about, and a way to walk over or open their desk.
 */
export const PersonSheet = React.forwardRef<BottomSheetModal, PersonSheetProps>(
  (
    { userId, status, location, onGoTo, canGoTo, onViewDesk, pinnedProject },
    ref,
  ) => {
    const { data, isLoading, error } = useMemberProfile(userId ?? undefined);
    const { data: me } = useMe();

    // The cohort you're in now, else the first one the two of you share.
    const membership =
      data?.memberships.find(
        (e) => e.cohort.id === me?.memberships[0]?.cohortId,
      ) ?? data?.memberships.at(0);
    // Track is null for staff.
    const membershipLine = [
      capitalize(membership?.role ?? ""),
      membership?.track?.name,
    ]
      .filter(Boolean)
      .join(" · ");
    const name = data?.displayName ?? "Someone";
    const bio = data?.bio?.trim();

    return (
      <BottomSheet ref={ref} scrollable>
        <Row gap="md">
          <Skeleton isLoading={isLoading} radius="round">
            <AvatarStatus
              status={status}
              hideDot={!status}
              // 16 px, ringed in the sheet's colour.
              ringClassName="size-4 border-[3px] border-bg-card"
              testID="person-status"
            >
              <Avatar
                size={60}
                imageUrl={data?.avatarUrl ?? undefined}
                placeholder={getInitials(data?.displayName ?? "", {
                  onlyFirst: true,
                })}
              />
            </AvatarStatus>
          </Skeleton>
          <View className="flex-1 items-start gap-1">
            <Skeleton isLoading={isLoading} width={160} radius={8}>
              <Text variant="h5" numberOfLines={1}>
                {name}
              </Text>
            </Skeleton>
            {isLoading || membershipLine ? (
              <Skeleton isLoading={isLoading} width={120} radius={8}>
                <Text variant="body-sm" color="secondary">
                  {membershipLine}
                </Text>
              </Skeleton>
            ) : null}
          </View>
        </Row>

        <Skeleton isLoading={isLoading} radius={8} className="w-full">
          {error && !data ? (
            <Text color="secondary">Couldn&apos;t load their profile.</Text>
          ) : bio ? (
            <Text>{bio}</Text>
          ) : (
            <Text color="secondary">No bio yet.</Text>
          )}
        </Skeleton>

        <Row>
          {/* Wave and Message wait on their own flows: world has no wave yet. */}
          <ActionButton icon={StyledHand} label="Wave" name={name} />
          <ActionButton
            icon={StyledMessageCircle}
            label="Message"
            name={name}
          />
          <ActionButton
            icon={StyledNavigation}
            label="Go to"
            name={name}
            onPress={canGoTo ? onGoTo : undefined}
          />
        </Row>

        <Card className="bg-bg-raised-cool">
          <Row>
            <StyledArmchair size={16} colorClassName="accent-text-muted" />
            <View className="flex-1">
              <Text variant="label" numberOfLines={1}>
                {location ?? "Not on campus"}
              </Text>
            </View>
            <Pressable
              onPress={onViewDesk}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`View ${name}'s desk`}
            >
              <Text variant="label" color="link">
                View Desk
              </Text>
            </Pressable>
          </Row>
        </Card>

        <View className="gap-2">
          <Text variant="overline" color="secondary">
            Pinned to their desk
          </Text>
          {pinnedProject ? (
            <ProjectCard project={pinnedProject} />
          ) : (
            <Text variant="caption" color="secondary">
              Nothing pinned yet.
            </Text>
          )}
        </View>
      </BottomSheet>
    );
  },
);

PersonSheet.displayName = "PersonSheet";

/** Outlined and fully rounded; dimmed with no `onPress`. */
function ActionButton({
  icon: Icon,
  label,
  name,
  onPress,
}: {
  icon: typeof StyledHand;
  label: string;
  name: string;
  onPress?: () => void;
}) {
  const disabled = !onPress;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${label} ${name}`}
      accessibilityState={{ disabled }}
      className={cn(
        "flex-1 rounded-full border border-border-strong px-3 py-2",
        disabled && "opacity-50",
      )}
    >
      <Row gap="xs" justify="center" className="h-7">
        <Icon size={16} colorClassName="accent-text-primary" />
        <Text variant="label">{label}</Text>
      </Row>
    </Pressable>
  );
}
