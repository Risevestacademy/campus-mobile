/** Somebody's desk; yours without a `userId`. */
export function deskRoute(userId?: string) {
  return {
    pathname: "/desk" as const,
    params: userId ? { userId } : {},
  };
}
