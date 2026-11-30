import { cn } from "@shared/utils/style";
import { useChatStore, useChatUnread } from "@store/chat";
import {
  Lock,
  LogOut,
  MessageCircle,
  Mic,
  MicOff,
  Video,
  VideoOff,
} from "lucide-react-native";
import React from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { withUniwind } from "uniwind";

import {
  useCameraOffOnBlur,
  useChatConnected,
  useLeaveSpace,
  useMediaToggle,
} from "../hooks";
import { MediaBlockedSheet } from "./MediaBlockedSheet";

const StyledMic = withUniwind(Mic);
const StyledMicOff = withUniwind(MicOff);
const StyledVideo = withUniwind(Video);
const StyledVideoOff = withUniwind(VideoOff);
const StyledChat = withUniwind(MessageCircle);
const StyledLogOut = withUniwind(LogOut);
const StyledLock = withUniwind(Lock);

function RoundControl({
  label,
  onPress,
  disabled,
  locked,
  className,
  children,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  locked?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      className={cn(
        "size-12 items-center justify-center rounded-full bg-[#2C373D]",
        className,
      )}
    >
      {children}
      {locked && (
        <View className="absolute -top-1 -right-1 size-6 items-center justify-center rounded-full bg-overlay-white-50">
          <StyledLock colorClassName="accent-text-on-dark" size={12} />
        </View>
      )}
    </Pressable>
  );
}

export function RoomControls() {
  const leave = useLeaveSpace();
  useCameraOffOnBlur();
  const mic = useMediaToggle("microphone");
  const camera = useMediaToggle("camera");
  const { canPublish } = mic;
  const MicIcon = mic.enabled && canPublish ? StyledMic : StyledMicOff;
  const CameraIcon =
    camera.enabled && canPublish ? StyledVideo : StyledVideoOff;
  const { bottom } = useSafeAreaInsets();
  const chatConnected = useChatConnected();
  const unread = useChatUnread();

  return (
    <View
      className="flex-row items-center justify-center gap-6 rounded-t-3xl bg-text-on-accent px-4 pt-3"
      style={{ paddingBottom: Math.max(bottom, 16) + 8 }}
    >
      <RoundControl
        label={mic.enabled ? "Mute microphone" : "Unmute microphone"}
        disabled={!canPublish}
        locked={!canPublish}
        onPress={() => void mic.toggle()}
        className={mic.enabled && canPublish ? "bg-action-primary" : undefined}
      >
        <MicIcon colorClassName="accent-text-on-dark" size={20} />
      </RoundControl>
      <RoundControl
        label={camera.enabled ? "Turn camera off" : "Turn camera on"}
        disabled={!canPublish}
        locked={!canPublish}
        onPress={() => void camera.toggle()}
        className={
          camera.enabled && canPublish ? "bg-action-primary" : undefined
        }
      >
        <CameraIcon colorClassName="accent-text-on-dark" size={20} />
      </RoundControl>
      <RoundControl
        label="Chat"
        disabled={!chatConnected}
        onPress={() => useChatStore.getState().setOpen(true)}
      >
        <StyledChat colorClassName="accent-text-on-dark" size={20} />
        {unread > 0 && (
          <View className="absolute top-0 right-0 size-3 rounded-full border-2 border-text-on-accent bg-status-live" />
        )}
      </RoundControl>
      <RoundControl
        label="Leave space"
        onPress={leave}
        className="bg-status-live"
      >
        <StyledLogOut colorClassName="accent-text-on-dark" size={20} />
      </RoundControl>
      <MediaBlockedSheet
        visible={mic.permissionDenied}
        onDismiss={mic.dismissPermissionDenied}
      />
      <MediaBlockedSheet
        kind="camera"
        visible={camera.permissionDenied}
        onDismiss={camera.dismissPermissionDenied}
      />
    </View>
  );
}
