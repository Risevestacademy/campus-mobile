import type { Status } from "@shared/lib/generated/world-protocol";
import { cn } from "@shared/utils/style";
import { View, type ViewProps } from "react-native";

const STATUS_COLOR: Record<Status, string> = {
  available: "bg-status-success",
  away: "bg-status-warning",
  busy: "bg-status-danger",
};

export interface StatusDotProps extends ViewProps {
  /** Muted when there's none, i.e. world doesn't have them. */
  status?: Status | null;
}

export function StatusDot({
  status,
  className,
  style,
  ...props
}: StatusDotProps) {
  return (
    <View
      {...props}
      style={[style, { borderRadius: 100 }]}
      className={cn(
        "size-2 rounded-full",
        status ? STATUS_COLOR[status] : "bg-text-muted",
        className,
      )}
    />
  );
}
