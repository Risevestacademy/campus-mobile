import { BottomSheet } from "@shared/components/BottomSheet";
import { render } from "@testing-library/react-native";
import React from "react";
import { Text } from "react-native";

const mockModalProps = jest.fn();

// Records the props the sheet passes to the library's modal.
jest.mock("@gorhom/bottom-sheet", () => {
  const { createElement, forwardRef } = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  const Pass = ({ children }: { children?: unknown }) =>
    createElement(View, null, children);
  const Modal = forwardRef((props: Record<string, unknown>) => {
    mockModalProps(props);
    return createElement(View, null, props.children);
  });
  Modal.displayName = "BottomSheetModal";
  return {
    BottomSheetModal: Modal,
    BottomSheetView: Pass,
    BottomSheetScrollView: Pass,
    BottomSheetBackdrop: Pass,
  };
});

describe("BottomSheet", () => {
  beforeEach(() => {
    mockModalProps.mockClear();
  });

  it("keeps text fields above the keyboard, and lets a drag put it away", async () => {
    await render(
      <BottomSheet>
        <Text>Body</Text>
      </BottomSheet>,
    );

    expect(mockModalProps).toHaveBeenLastCalledWith(
      expect.objectContaining({
        keyboardBehavior: "interactive",
        keyboardBlurBehavior: "restore",
        enableBlurKeyboardOnGesture: true,
      }),
    );
  });

  it("leaves Android's keyboard offset to the sheet", async () => {
    await render(
      <BottomSheet>
        <Text>Body</Text>
      </BottomSheet>,
    );

    // KeyboardProvider stops the window resizing, so adjustResize would
    // leave the sheet under the keyboard.
    expect(mockModalProps.mock.lastCall?.[0]).not.toHaveProperty(
      "android_keyboardInputMode",
    );
  });

  it("lets a sheet choose its own keyboard behaviour", async () => {
    await render(
      <BottomSheet keyboardBehavior="extend">
        <Text>Body</Text>
      </BottomSheet>,
    );

    expect(mockModalProps).toHaveBeenLastCalledWith(
      expect.objectContaining({ keyboardBehavior: "extend" }),
    );
  });
});
