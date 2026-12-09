import { Text } from "@shared/components/atoms";
import { Pin } from "lucide-react-native";
import { View } from "react-native";

import type { Notice } from "../types";

/** A pinned announcement: laid out like the pinned event card. */
export function PinnedNoticeCard({ notice }: { notice: Notice }) {
  return (
    <View className="flex-row items-center gap-4 rounded-xl bg-bg-tint-lemon p-4">
      <View className="size-13 items-center justify-center rounded-xl bg-lemon-400">
        <Pin width={22} height={22} color="#372C06" />
      </View>
      <View className="flex-1 gap-0.5">
        <Text variant="overline" className="tracking-[1px] text-text-lemon">
          Pinned · Announcement
        </Text>
        <Text variant="label" className="text-text-primary" numberOfLines={2}>
          {notice.title}
        </Text>
        <Text
          variant="caption"
          className="text-text-secondary"
          numberOfLines={2}
        >
          {notice.subtitle}
        </Text>
      </View>
    </View>
  );
}
