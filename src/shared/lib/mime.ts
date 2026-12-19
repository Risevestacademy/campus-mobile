const BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  heic: "image/heic",
  heif: "image/heif",
  pdf: "application/pdf",
  txt: "text/plain",
  csv: "text/csv",
  md: "text/markdown",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  zip: "application/zip",
};

const GENERIC = "application/octet-stream";

/** Non-standard names some Android pickers report. */
const ALIASES: Record<string, string> = {
  "image/jpg": "image/jpeg",
  "image/pjpeg": "image/jpeg",
  "image/x-png": "image/png",
};

/**
 * A file's type: what the picker reported, unless that's missing or the
 * generic `application/octet-stream` Android often gives, in which case
 * it's worked out from the extension. Undefined when neither says.
 */
export function contentTypeOf(
  fileName: string,
  reported?: string | null,
): string | undefined {
  if (reported && reported !== GENERIC) {
    const type = reported.split(";")[0]!.trim().toLowerCase();
    return ALIASES[type] ?? type;
  }
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  return BY_EXTENSION[extension];
}

/** Images sent as they are: re-encoding would lose a GIF's frames. */
const KEPT_IMAGE_TYPES = ["image/gif", "image/svg+xml"];

/**
 * Whether a file of `type` must be re-encoded before upload: every photo
 * carries EXIF, location included, and HEIC isn't accepted. Any image but
 * the few kept as they are, so an unusual type can't skip it.
 */
export function mustReencode(type: string | undefined): boolean {
  return Boolean(
    type?.startsWith("image/") && !KEPT_IMAGE_TYPES.includes(type),
  );
}
