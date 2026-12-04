import { BottomSheetModal } from "@gorhom/bottom-sheet";
import { ProjectCard } from "@shared/components";
import { Button, Dialog, Text } from "@shared/components/atoms";
import SafeArea from "@shared/components/safearea/SafeArea";
import { deskRoute } from "@shared/helpers";
import { useLogout } from "@shared/hooks/useLogout";
import { useAppearanceStore } from "@store/appearance";
import { useRouter } from "expo-router";
import {
  Armchair,
  Bell,
  FileText,
  Flag,
  Lock,
  LogOut,
  Mic,
  UserRound,
} from "lucide-react-native";
import { useMemo, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { useUniwind, withUniwind } from "uniwind";

import {
  appearanceIcon,
  AppearanceSheet,
  appearanceSubtitle,
  DefaultHeader,
  NewFeedbackBottomSheet,
  ProfileSeparatedCard,
} from "../components";
import { useProjectsStore } from "../store";

const StyledLogOut = withUniwind(LogOut);

export function ProfileScreen() {
  const router = useRouter();
  const appearanceSheetRef = useRef<BottomSheetModal>(null);
  const { theme } = useUniwind();
  const appearance = useAppearanceStore((state) => state.preference);
  const feedbackSheetRef = useRef<BottomSheetModal>(null);
  const { logout, isLoading: isLoggingOut } = useLogout();

  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const projects = useProjectsStore((state) => state.projects);
  const pinnedProject = projects.find((project) => project.isPinned);
  const projectCount = projects.length;
  const pinnedCount = pinnedProject ? 1 : 0;

  const DESK = useMemo(
    () => [
      {
        title: "My projects",
        subtitle: `${projectCount} ${projectCount === 1 ? "project" : "projects"} · ${pinnedCount} pinned`,
        icon: FileText,
        onPress: () => router.push("/projects"),
      },
      {
        title: "My desk",
        subtitle: "D-07 · Design faculty",
        icon: Armchair,
        onPress: () => router.push(deskRoute()),
      },
      {
        title: "My character",
        subtitle: "Change how you look on the map",
        icon: UserRound,
      },
    ],
    [router, projectCount, pinnedCount],
  );
  const SETTINGS = useMemo(
    () => [
      {
        title: "Notifications",
        icon: Bell,
      },
      {
        title: "Audio & Video",
        icon: Mic,
      },
      {
        title: "Privacy and safety",
        icon: Lock,
      },
      {
        title: "Feedback & Reports",
        icon: Flag,
        onPress: () => feedbackSheetRef.current?.present(),
        subtitle: "Help shape Campus. We read every note.",
      },
      {
        title: "Appearance",
        subtitle: appearanceSubtitle(appearance, theme),
        icon: appearanceIcon(theme),
        onPress: () => appearanceSheetRef.current?.present(),
      },
    ],
    [appearance, theme],
  );
  return (
    <SafeArea className="p-0" edges={[]}>
      <DefaultHeader />
      <ScrollView
        contentContainerClassName="py-4 gap-2"
        showsVerticalScrollIndicator={false}
      >
        {pinnedProject ? (
          <View className="gap-2 px-4">
            <Text color="secondary" variant="overline">
              Pinned to my desk
            </Text>
            <ProjectCard
              project={pinnedProject}
              onPress={() =>
                router.push({
                  pathname: "/projects/[id]",
                  params: { id: pinnedProject.id },
                })
              }
            />
          </View>
        ) : null}
        <View className="gap-2 px-4">
          <ProfileSeparatedCard data={DESK} />
          <Text color="secondary" variant="overline">
            SETTINGS
          </Text>
          <ProfileSeparatedCard data={SETTINGS} />
          <Button
            variant="secondary"
            className="mt-2"
            loading={isLoggingOut}
            onPress={() => setConfirmingLogout(true)}
            accessibilityLabel="Log out"
          >
            <StyledLogOut size={16} colorClassName="accent-text-danger-icon" />
            <Text variant="label" className="text-text-danger">
              Log out
            </Text>
          </Button>
        </View>
      </ScrollView>
      <AppearanceSheet ref={appearanceSheetRef} />
      <NewFeedbackBottomSheet ref={feedbackSheetRef} />
      <Dialog
        visible={confirmingLogout}
        title="Log out?"
        onClose={() => setConfirmingLogout(false)}
        actions={
          <>
            <Button
              variant="secondary"
              label="Cancel"
              className="flex-1"
              onPress={() => setConfirmingLogout(false)}
            />
            {/* Signing out clears the session; the auth guard takes over. */}
            <Button
              label="Log out"
              className="flex-1 bg-status-danger active:bg-status-danger"
              loading={isLoggingOut}
              onPress={() => logout()}
            />
          </>
        }
      >
        You&apos;ll need to sign in again to get back into Campus.
      </Dialog>
    </SafeArea>
  );
}
