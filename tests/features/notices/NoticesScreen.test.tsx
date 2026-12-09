import NoticesScreen from "@features/notices/screens/NoticesScreen";
import { NoticesService } from "@services/notices";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react-native";
import React from "react";

jest.mock("@services/notices", () => ({
  NoticesService: { list: jest.fn() },
}));

const list = jest.mocked(NoticesService.list);

function notice(id: string, title: string, pinned = false) {
  return {
    id,
    authorId: "a1",
    scope: "campus" as const,
    title,
    body: `${title} details`,
    pinned,
    createdAt: "2026-12-09T08:00:00.000Z",
    updatedAt: "2026-12-09T08:00:00.000Z",
    attachments: [],
  };
}

function page(items: ReturnType<typeof notice>[]) {
  return {
    items,
    meta: { page: 1, perPage: 100, total: items.length, totalPages: 1 },
  };
}

async function renderScreen() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  await render(
    <QueryClientProvider client={queryClient}>
      <NoticesScreen />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  list.mockReset();
});

test("shows the live notices, asking for one page of the wall", async () => {
  list.mockResolvedValue(
    page([notice("1", "Town Hall moved", true), notice("2", "New laptops")]),
  );

  await renderScreen();

  expect(await screen.findByText("Town Hall moved")).toBeTruthy();
  expect(screen.getByText("Pinned · Announcement")).toBeTruthy();
  expect(screen.getByText("New laptops")).toBeTruthy();
  expect(list).toHaveBeenCalledWith({ perPage: 100 });
});

test("shows the header and filters, and says so when the wall is empty", async () => {
  list.mockResolvedValue(page([]));

  await renderScreen();

  expect(await screen.findByText("No notices yet.")).toBeTruthy();
  expect(screen.getByText("Notice wall")).toBeTruthy();
  expect(screen.getByText("What’s new")).toBeTruthy();
  expect(screen.getByText("Deadlines")).toBeTruthy();
});

test("a failed load offers Try again, which asks again", async () => {
  list.mockRejectedValueOnce(new Error("down"));
  list.mockResolvedValueOnce(page([notice("1", "Back online")]));

  await renderScreen();

  expect(await screen.findByText("Notices couldn’t load.")).toBeTruthy();

  await fireEvent.press(screen.getByText("Try again"));

  expect(await screen.findByText("Back online")).toBeTruthy();
  expect(list).toHaveBeenCalledTimes(2);
});
