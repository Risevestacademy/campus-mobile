import type { Status } from "@shared/lib/generated/world-protocol";
import { cn } from "@shared/utils/style";
import type { ReactNode } from "react";
import { View } from "react-native";

import { StatusDot } from "./StatusDot";

type AvatarStatusProps = {
  /** Any avatar: single or stacked. */
  children: ReactNode;
  status?: Status | null;
  /** Leaves the dot out, e.g. for a group. */
  hideDot?: boolean;
  /** Border in the background colour, so the dot reads against the avatar. */
  ringClassName: string;
  testID?: string;
};

/** An avatar with a status dot on its bottom-right corner. */
export function AvatarStatus({
  children,
  status,
  hideDot = false,
  ringClassName,
  testID,
}: AvatarStatusProps) {
  return (
    <View className="relative">
      {children}
      {hideDot ? null : (
        <StatusDot
          status={status}
          testID={testID}
          className={cn(
            "absolute right-0 bottom-0 size-3 border-2",
            ringClassName,
          )}
        />
      )}
    </View>
  );
}
