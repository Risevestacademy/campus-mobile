/** "09:05", in the device's own time zone. */
export function formatTime(when: string | number) {
  const date = new Date(when);
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}
