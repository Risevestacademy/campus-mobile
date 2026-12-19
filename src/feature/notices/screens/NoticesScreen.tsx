import { Button, Spinner, Text } from "@shared/components/atoms";
import SafeArea from "@shared/components/safearea/SafeArea";
import { useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";

import {
  ExpiredFooter,
  NoticeRow,
  NoticesHeader,
  PinnedDeadlineCard,
  PinnedEventCard,
  PinnedNoticeCard,
} from "../components";
import { useNotices } from "../hooks";
import type { NoticeFilter } from "../types";

function NoticesScreen() {
  const [filter, setFilter] = useState<NoticeFilter>("all");
  const {
    pinned,
    latest,
    newCount,
    expiredCount,
    isLoading,
    isError,
    isRefreshing,
    refresh,
  } = useNotices(filter);
  const isEmpty = pinned.length === 0 && latest.length === 0;
  const isSettled = !isLoading && !isError;

  return (
    <SafeArea className="bg-bg-band-ink p-0" disableBottomInset>
      <NoticesHeader
        newCount={newCount}
        filter={filter}
        onFilterChange={setFilter}
      />
      <ScrollView
        className="bg-bg-page"
        contentContainerClassName="gap-3 px-6 py-5 pb-8"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void refresh()}
          />
        }
      >
        {isLoading ? (
          <View className="items-center py-2">
            <Spinner size="md" accessibilityLabel="Loading notices" />
          </View>
        ) : null}
        {isError ? (
          <View className="flex-row items-center justify-between gap-3 py-2">
            <Text variant="body-md" className="flex-1 text-text-secondary">
              Notices couldn’t load.
            </Text>
            <Button
              variant="secondary"
              size="sm"
              label="Try again"
              onPress={() => void refresh()}
            />
          </View>
        ) : null}
        {isSettled && isEmpty ? (
          <Text
            variant="body-md"
            className="py-10 text-center text-text-secondary"
          >
            {filter === "all" ? "No notices yet." : "Nothing here yet."}
          </Text>
        ) : null}

        {pinned.map((n) =>
          n.kind === "event" ? (
            <PinnedEventCard key={n.id} notice={n} />
          ) : n.kind === "deadline" ? (
            <PinnedDeadlineCard key={n.id} notice={n} />
          ) : (
            <PinnedNoticeCard key={n.id} notice={n} />
          ),
        )}

        {latest.length > 0 ? (
          <>
            <Text variant="h5" className="mt-3 text-text-primary">
              Latest
            </Text>
            {latest.map((n) => (
              <NoticeRow key={n.id} notice={n} />
            ))}
          </>
        ) : null}

        <ExpiredFooter count={expiredCount} />
      </ScrollView>
    </SafeArea>
  );
}

export default NoticesScreen;
