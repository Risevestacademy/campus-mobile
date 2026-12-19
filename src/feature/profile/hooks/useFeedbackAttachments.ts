import { isUploadError } from "@services/uploads";
import { toast } from "@shared/components/atoms";
import { useUpload, useUploadLimits } from "@shared/hooks/useUpload";
import * as ImagePicker from "expo-image-picker";
import React from "react";

export type FeedbackAttachment = {
  key: string;
  /** The picked photo, for the thumbnail. */
  uri: string;
  /**
   * uploading: on its way up. ready: can be sent. failed: didn't go up.
   * expired: went up over 30 minutes ago, so it must be added again.
   */
  state: "uploading" | "ready" | "failed" | "expired";
  mediaId?: string;
  attachBy?: number;
};

/** Shown until the limits load; the API's documented default. */
const DEFAULT_MAX = 10;

let nextKey = 0;

/**
 * Screenshots for a piece of feedback. Each is uploaded as soon as it's
 * picked, so its URL is asked for right before the upload, and `take`
 * hands over the ids to send, in the order they were added.
 */
export function useFeedbackAttachments() {
  const { upload } = useUpload("feedback_attachment");
  const { data: limits } = useUploadLimits();
  const max = limits?.maxAttachments ?? DEFAULT_MAX;
  const [items, setItems] = React.useState<FeedbackAttachment[]>([]);
  // The list as it is now, not as it was at the last render: a quick second
  // tap, or an upload finishing, must see the first one's changes.
  const latest = React.useRef<FeedbackAttachment[]>([]);
  const picking = React.useRef(false);

  const commit = (
    change: (list: FeedbackAttachment[]) => FeedbackAttachment[],
  ) => {
    latest.current = change(latest.current);
    setItems(latest.current);
  };

  const update = (key: string, patch: Partial<FeedbackAttachment>) =>
    // A removed screenshot has no row left to update.
    commit((list) =>
      list.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );

  const add = async () => {
    // Until the limits load, the most allowed isn't known.
    if (!limits || picking.current) return;
    if (limits.maxAttachments - latest.current.length <= 0) return;

    picking.current = true;
    let result: ImagePicker.ImagePickerResult;
    try {
      result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        selectionLimit: limits.maxAttachments - latest.current.length,
        quality: 1,
        exif: false,
      });
    } catch {
      toast.error(
        "Your photos couldn't be opened. Try again.",
        "Screenshot not added",
      );
      return;
    } finally {
      picking.current = false;
    }
    if (result.canceled) return;

    const room = limits.maxAttachments - latest.current.length;
    const picked = result.assets.slice(0, room).map((asset) => ({
      asset,
      item: {
        key: `attachment-${nextKey++}`,
        uri: asset.uri,
        state: "uploading" as const,
      },
    }));
    commit((list) => [...list, ...picked.map(({ item }) => item)]);

    await Promise.all(
      picked.map(async ({ asset, item }) => {
        try {
          const { mediaId, attachBy } = await upload({
            uri: asset.uri,
            fileName: asset.fileName ?? undefined,
            mimeType: asset.mimeType,
          });
          update(item.key, { state: "ready", mediaId, attachBy });
        } catch (error) {
          update(item.key, { state: "failed" });
          toast.error(
            isUploadError(error)
              ? error.message
              : "It didn't upload. Remove it and try again.",
            "Screenshot not added",
          );
        }
      }),
    );
  };

  const remove = (key: string) =>
    commit((list) => list.filter((item) => item.key !== key));

  /**
   * The ids to send, in order. Null unless every screenshot can be sent:
   * stale ones are marked expired, and those and any that failed must be
   * removed (or added again) first, so none is left out without a word.
   */
  const take = (now = Date.now()): string[] | null => {
    const list = latest.current;
    const stale = list.filter(
      (item) => item.state === "ready" && (item.attachBy ?? 0) <= now,
    );
    if (stale.length > 0) {
      commit((current) =>
        current.map((item) =>
          stale.includes(item) ? { ...item, state: "expired" } : item,
        ),
      );
      return null;
    }
    if (list.some((item) => item.state !== "ready")) return null;
    return list.map((item) => item.mediaId!);
  };

  return {
    items,
    add,
    remove,
    take,
    max,
    canAdd: Boolean(limits) && items.length < max,
    isUploading: items.some((item) => item.state === "uploading"),
    /** Some failed or expired: they must be removed before sending. */
    blocked: items.some(
      (item) => item.state === "failed" || item.state === "expired",
    ),
  };
}
