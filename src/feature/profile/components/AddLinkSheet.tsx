import { BottomSheetModal } from "@gorhom/bottom-sheet";
import { BottomSheet } from "@shared/components";
import { Button, Row, Text, TextField } from "@shared/components/atoms";
import { capitalize } from "@shared/helpers";
import { cn } from "@shared/utils/style";
import React from "react";
import { Pressable, View } from "react-native";

import { linkTypeOf, toProjectLink } from "../store";
import type { ProjectLink, ProjectLinkType } from "../types";
import { LinkToIcon } from "./ProjectCard";

export const LINK_TYPES: ProjectLinkType[] = ["design", "repo", "demo", "docs"];

type AddLinkSheetProps = {
  onAdd: (link: ProjectLink) => void;
};

/**
 * Adds a link to a project: where it points and what it is. The type starts
 * as a guess from the address and is yours once you pick one.
 */
export const AddLinkSheet = React.forwardRef<
  BottomSheetModal,
  AddLinkSheetProps
>(({ onAdd }, ref) => {
  const [address, setAddress] = React.useState("");
  const [picked, setPicked] = React.useState<ProjectLinkType | null>(null);
  const type = picked ?? linkTypeOf(address);
  const link = toProjectLink(address, type);

  const clear = () => {
    setAddress("");
    setPicked(null);
  };

  const add = () => {
    if (!link) return;
    onAdd(link);
    clear();
  };

  return (
    // Scrollable, so Add stays reachable above the keyboard on small phones.
    <BottomSheet ref={ref} onDismiss={clear} scrollable>
      <View className="gap-1">
        <Text variant="h5">Add a link</Text>
        <Text variant="body-sm" color="secondary">
          Where people can see the work.
        </Text>
      </View>
      <TextField
        label="Link"
        inBottomSheet
        placeholder="github.com/you/project"
        value={address}
        onChangeText={setAddress}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        returnKeyType="done"
        onSubmitEditing={add}
        labelClassName="text-text-primary"
      />
      <View className="gap-2">
        <Text variant="label">What is it?</Text>
        <Row wrap>
          {LINK_TYPES.map((option) => {
            const selected = type === option;
            return (
              <Pressable
                key={option}
                onPress={() => setPicked(option)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={capitalize(option)}
                className={cn(
                  "rounded-lg border border-border-default bg-bg-card p-2 px-3",
                  selected && "border-border-focus bg-bg-hover",
                )}
              >
                <Row gap="xs">
                  <LinkToIcon
                    linkType={option}
                    size={14}
                    colorClassName="accent-text-primary"
                  />
                  <Text variant="label">{capitalize(option)}</Text>
                </Row>
              </Pressable>
            );
          })}
        </Row>
      </View>
      <Button label="Add link" disabled={!link} onPress={add} />
    </BottomSheet>
  );
});

AddLinkSheet.displayName = "AddLinkSheet";
