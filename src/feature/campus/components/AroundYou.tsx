import { BottomSheetModal } from "@gorhom/bottom-sheet";
import type { CallParticipant } from "@shared/components";
import {
  AvatarStatus,
  Card,
  Divider,
  MultiAvatar,
  Row,
  Text,
  toast,
} from "@shared/components/atoms";
import { deskRoute, formatParticipantPresentation } from "@shared/helpers";
import { useWalk } from "@shared/hooks/useWalk";
import type { Status } from "@shared/lib/generated/world-protocol";
import {
  type Presence,
  useAroundMe,
  useIsWatching,
  usePresence,
  useSpaceOf,
  useWorldReady,
} from "@store/world";
import { useRouter } from "expo-router";
import { AudioLines, Hand, Navigation } from "lucide-react-native";
import React from "react";
import { Pressable, View } from "react-native";
import { withUniwind } from "uniwind";

import { useCurrentCall } from "../hooks";
import { PersonSheet } from "./PersonSheet";

const StyledAudioLines = withUniwind(AudioLines);
const StyledHand = withUniwind(Hand);
const StyledNavigation = withUniwind(Navigation);

function nameOf(player: Presence) {
  return player.displayName ?? "Someone";
}

/**
 * Who is around you on campus: the conversation within earshot, then anyone
 * else standing in your space. Hidden until world's first snapshot.
 */
export function HappeningAroundYou() {
  const ready = useWorldReady();
  const { space, earshot, inMySpace } = useAroundMe();
  const walk = useWalk();
  const call = useCurrentCall();
  const router = useRouter();
  // Only the device standing for you can walk.
  const watching = useIsWatching();
  const personSheet = React.useRef<BottomSheetModal>(null);
  const [personId, setPersonId] = React.useState<string | null>(null);
  // Followed anywhere on campus, not just in your space: walking into
  // earshot or another room doesn't take them off it.
  const person = usePresence(personId);
  const personLocation = useSpaceOf(personId ?? undefined);

  if (!ready) return null;

  const spaceName = space?.name ?? "";

  const openPerson = (userId: string) => {
    setPersonId(userId);
    personSheet.current?.present();
  };

  const goTo = (userId: string) => walk({ type: "goTo", userId });

  const joinConversation = () => {
    router.push({
      pathname: "/(app)/space/[id]",
      params: { id: space?.spaceKey ?? "" },
    });
  };

  const happenings: HappeningProps[] = [
    ...(earshot.length > 0
      ? [
          {
            id: "earshot",
            // The call you're in, you first, as the floating call shows it.
            participants:
              call?.participants ??
              earshot.map((player) => ({ name: nameOf(player) })),
            desc: spaceName,
            onJoin: joinConversation,
          },
        ]
      : []),
    ...inMySpace.map((player) => ({
      onNavigate: watching ? undefined : () => goTo(player.userId),
      onOpen: () => openPerson(player.userId),
      id: player.userId,
      participants: [{ id: player.userId, name: nameOf(player) }],
      desc: spaceName,
      status: player.status,
      person: true,
    })),
  ];

  return (
    <Card className="mx-6 gap-1 bg-bg-ink-card">
      <Row justify="between">
        <Text variant="overline" className="text-text-turquoise">
          AROUND YOU
        </Text>
        <Text className="text-text-rail" variant="caption">
          {spaceName}
        </Text>
      </Row>

      {happenings.length === 0 ? (
        <Text variant="caption" className="py-2 text-text-rail">
          Nobody else is here right now.
        </Text>
      ) : (
        happenings.map((happening, i) => (
          <View key={happening.id}>
            <Happening {...happening} />
            {i < happenings.length - 1 && (
              <View className="py-1">
                <Divider dividerBgClassName="bg-bg-ink-divider" />
              </View>
            )}
          </View>
        ))
      )}
      <PersonSheet
        ref={personSheet}
        userId={personId}
        status={person?.status}
        location={personLocation}
        canGoTo={Boolean(person) && !watching}
        onGoTo={() => {
          if (!personId || !goTo(personId)) return;
          toast.success(`Walking to ${person ? nameOf(person) : "them"}`);
          personSheet.current?.dismiss();
        }}
        onViewDesk={() => {
          personSheet.current?.dismiss();
          if (personId) router.push(deskRoute(personId));
        }}
      />
    </Card>
  );
}

type HappeningProps = {
  id: string;
  participants: CallParticipant[];
  desc?: string;
  /** Only the conversation within earshot can be joined. */
  onJoin?: () => void;
  /** Rows for one person, outside the call, get Wave and Navigate. */
  person?: boolean;
  onWave?: () => void;
  onNavigate?: () => void;
  status?: Status;
  onOpen?: () => void;
};

function Happening({
  participants,
  desc,
  onJoin,
  person,
  onWave,
  onNavigate,
  onOpen,
  status,
}: HappeningProps) {
  const who = formatParticipantPresentation(participants.map((p) => p.name));

  return (
    <Row className="border-text-on-accent">
      <Pressable
        onPress={onOpen}
        disabled={!onOpen}
        accessibilityRole={onOpen ? "button" : undefined}
        accessibilityLabel={onOpen ? `Open ${who}'s card` : undefined}
        // The dot says this to sighted people.
        accessibilityValue={status ? { text: status } : undefined}
        className="flex-1 flex-row items-center gap-2"
      >
        <AvatarStatus
          status={status}
          hideDot={!status}
          ringClassName="border-bg-ink-card"
          testID="status-dot"
        >
          <MultiAvatar
            size={36}
            participants={participants.map((p) => ({
              id: p.id,
              imageUrl: p.imageUrl,
              placeholder: p.initial ?? p.name[0] ?? "",
            }))}
            ringClassName="border-bg-ink-card border-[2px]"
          />
        </AvatarStatus>
        <View className="flex-1">
          <Text
            variant="label"
            numberOfLines={1}
            className="overflow-hidden text-ellipsis text-text-on-dark"
          >
            {who}
          </Text>
          {desc ? (
            <Text
              variant="caption"
              numberOfLines={1}
              className="overflow-hidden text-ellipsis text-text-rail"
            >
              {desc}
            </Text>
          ) : null}
        </View>
      </Pressable>
      {onJoin ? (
        <Pressable
          onPress={onJoin}
          accessibilityRole="button"
          accessibilityLabel={`Join ${who}`}
        >
          <Row className="gap-1 rounded-full bg-action-primary px-3 py-1">
            <StyledAudioLines colorClassName="accent-text-on-dark" size={14} />
            <Text className="text-text-on-dark" variant="label">
              Join
            </Text>
          </Row>
        </Pressable>
      ) : person ? (
        <Row className="gap-2">
          <RoundButton label={`Wave at ${who}`} onPress={onWave}>
            <StyledHand colorClassName="accent-text-on-dark" size={18} />
          </RoundButton>
          {onNavigate ? (
            <RoundButton label={`Navigate to ${who}`} onPress={onNavigate}>
              <StyledNavigation
                colorClassName="accent-text-on-dark"
                size={18}
              />
            </RoundButton>
          ) : null}
        </Row>
      ) : null}
    </Row>
  );
}

function RoundButton({
  children,
  label,
  onPress,
}: {
  children: React.ReactNode;
  label: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="size-9 items-center justify-center rounded-full bg-overlay-white-15/14"
    >
      {children}
    </Pressable>
  );
}
