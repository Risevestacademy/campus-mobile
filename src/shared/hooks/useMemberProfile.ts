import { ProfileService } from "@services/profile";
import { useQuery } from "@tanstack/react-query";

export const memberProfileKeys = {
  all: ["profile/member"] as const,
  detail: (id: string | undefined) => [...memberProfileKeys.all, id] as const,
};

/**
 * Someone's member card: name, bio, picture and memberships. Waits while
 * `id` is unknown, e.g. until the signed-in user loads.
 */
export function useMemberProfile(id: string | undefined) {
  const { isLoading, data, refetch, isRefetching, error } = useQuery({
    queryKey: memberProfileKeys.detail(id),
    queryFn: () => ProfileService.viewMemberProfile(id!),
    enabled: Boolean(id),
  });

  return { isLoading, data, refetch, isRefetching, error };
}
