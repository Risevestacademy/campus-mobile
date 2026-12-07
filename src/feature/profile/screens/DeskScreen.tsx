import { Skeleton } from "@shared/components";
import { Card, Row, Text, toast } from "@shared/components/atoms";
import SafeArea from "@shared/components/safearea/SafeArea";
import { useMe } from "@shared/hooks/useMe";
import { useMemberProfile } from "@shared/hooks/useMemberProfile";
import { useWalk } from "@shared/hooks/useWalk";
import { useIsWatching, useSpaceOf } from "@store/world";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, View } from "react-native";

import {
  DeskActions,
  DeskError,
  DeskHeader,
  DeskSettings,
} from "../components";

export function DeskScreen() {
  const { userId } = useLocalSearchParams<{ userId?: string }>();
  const router = useRouter();
  const { data: me, isLoading: isMeLoading } = useMe();
  const profileId = userId ?? me?.user.id;
  const {
    data,
    isLoading: isProfileLoading,
    error,
    refetch,
    isRefetching,
  } = useMemberProfile(profileId);
  const isLoading = isMeLoading || isProfileLoading;

  // Until you're known, a desk opened by id could still turn out to be yours.
  const ownerKnown = !userId || Boolean(me);
  const isOwnDesk = !userId || userId === me?.user.id;
  const isOtherDesk = ownerKnown && !isOwnDesk;

  // The cohort you're in now, else the first one the two of you share.
  const membership =
    data?.memberships.find(
      (e) => e.cohort.id === me?.memberships[0]?.cohortId,
    ) ?? data?.memberships.at(0);
  // Track is null for staff.
  const membershipLine = [membership?.track?.name, membership?.cohort.name]
    .filter(Boolean)
    .join(" · ");
  const bio = data?.bio?.trim();

  // Where they are on campus. World doesn't say which space a desk is in yet,
  // so this can't tell "at their desk" apart from anywhere else.
  const location = useSpaceOf(isOtherDesk ? profileId : undefined);
  const watching = useIsWatching();
  const walk = useWalk();
  const name = data?.displayName ?? "them";

  const goTo = () => {
    if (profileId && walk({ type: "goTo", userId: profileId })) {
      toast.success(`Walking to ${name}`);
    }
  };

  if (error && !data) {
    return (
      <SafeArea className="p-0" edges={[]}>
        <DeskError
          error={error}
          onRetry={() => void refetch()}
          isRetrying={isRefetching}
        />
      </SafeArea>
    );
  }

  return (
    <SafeArea className="p-0" edges={[]}>
      <DeskHeader
        displayName={data?.displayName}
        avatarUrl={data?.avatarUrl}
        membershipLine={membershipLine}
        isLoading={isLoading}
        ownerKnown={ownerKnown}
        isOwnDesk={isOwnDesk}
        location={location}
      />
      <View className="gap-4 p-6">
        {isOtherDesk ? (
          <DeskActions
            name={name}
            onGoTo={goTo}
            canGoTo={Boolean(location) && !watching}
          />
        ) : null}
        <Card>
          <Row justify="between">
            <Text variant="overline" className="text-text-lemon-soft">
              Bio
            </Text>
            {isOwnDesk && (
              <Pressable
                onPress={() => router.push("/edit-profile")}
                accessibilityRole="button"
                accessibilityLabel="Edit bio"
                hitSlop={8}
              >
                <Text color="link" variant="label">
                  Edit
                </Text>
              </Pressable>
            )}
          </Row>
          <Skeleton isLoading={isLoading} radius={8} className="w-full">
            {bio ? (
              <Text>“{bio}”</Text>
            ) : (
              <Text color="secondary">
                {isOwnDesk
                  ? "Add a short bio so people know what you're working on."
                  : "No bio yet."}
              </Text>
            )}
          </Skeleton>
        </Card>
        {isOwnDesk ? <DeskSettings /> : null}
      </View>
    </SafeArea>
  );
}
