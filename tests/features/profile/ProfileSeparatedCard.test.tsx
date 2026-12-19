import { ProfileSeparatedCard } from "@features/profile/components";
import { Text } from "@shared/components/atoms";
import { render, screen } from "@testing-library/react-native";
import { FileText } from "lucide-react-native";
import React from "react";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
}));

describe("ProfileSeparatedCard", () => {
  it("puts a suffix where the chevron would be", async () => {
    await render(
      <ProfileSeparatedCard
        data={[
          { icon: FileText, title: "With a chevron" },
          { icon: FileText, title: "With a suffix", suffix: <Text>On</Text> },
        ]}
      />,
    );

    expect(screen.getByText("On")).toBeTruthy();
    expect(
      screen.getAllByTestId("row-chevron", { includeHiddenElements: true }),
    ).toHaveLength(1);
  });
});
