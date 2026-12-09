import { NoticesService } from "@services/notices";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { isExpired, matchesFilter, toNotice } from "../helpers";
import type { Notice, NoticeFilter } from "../types";

/** The wall is short; one page covers it. */
const PER_PAGE = 100;

export const noticesKeys = {
  wall: ["notices", "wall"] as const,
};

function useAllNotices() {
  return useQuery({
    queryKey: noticesKeys.wall,
    queryFn: () => NoticesService.list({ perPage: PER_PAGE }),
    select: (page): Notice[] => page.items.map((dto) => toNotice(dto)),
  });
}

const NO_NOTICES: Notice[] = [];

export function useNotices(filter: NoticeFilter) {
  const { data, isPending, isError, refetch, isRefetching } = useAllNotices();
  const all = data ?? NO_NOTICES;

  const wall = useMemo(() => {
    const active = all.filter((n) => !isExpired(n));
    const visible = active.filter((n) => matchesFilter(n, filter));

    return {
      pinned: visible.filter((n) => n.pinned),
      latest: visible
        .filter((n) => !n.pinned)
        .sort((a, b) => b.postedAt.localeCompare(a.postedAt)),
      newCount: active.filter((n) => n.isNew).length,
      expiredCount: all.length - active.length,
    };
  }, [all, filter]);

  return {
    ...wall,
    isLoading: isPending,
    isError,
    isRefreshing: isRefetching,
    refresh: refetch,
  };
}
