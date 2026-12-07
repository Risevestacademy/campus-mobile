import { BottomSheetModal } from "@gorhom/bottom-sheet";
import {
  Button,
  Card,
  Dialog,
  Row,
  Switch,
  Text,
  TextField,
} from "@shared/components/atoms";
import SafeArea from "@shared/components/safearea/SafeArea";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Plus, Trash2, X } from "lucide-react-native";
import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { withUniwind } from "uniwind";

import { AddLinkSheet, HeaderWithBack, LinkToIcon } from "../components";
import { LINK_TYPES } from "../helpers/links";
import { useProject, useProjectsStore } from "../store";
import type { Project, ProjectLink } from "../types";

const StyledX = withUniwind(X);
const StyledTrash = withUniwind(Trash2);
const StyledPlus = withUniwind(Plus);

type Draft = Omit<Project, "id">;

const EMPTY: Draft = {
  title: "",
  description: "",
  statusText: "",
  links: [],
  isPinned: false,
};

const sameLinks = (a: ProjectLink[], b: ProjectLink[]) =>
  a.length === b.length &&
  a.every((link, i) => link.link === b[i]?.link && link.type === b[i]?.type);

const isChanged = (draft: Draft, initial: Draft) =>
  draft.title !== initial.title ||
  draft.description !== initial.description ||
  draft.statusText !== initial.statusText ||
  draft.isPinned !== initial.isPinned ||
  !sameLinks(draft.links, initial.links);

/** Adds a project (`id` is "new") or edits one of yours. */
export function EditProjectScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === "new";
  const project = useProject(isNew ? undefined : id);
  const save = useProjectsStore((state) => state.save);
  const remove = useProjectsStore((state) => state.remove);

  const initial: Draft = project ?? EMPTY;
  const [draft, setDraft] = React.useState<Draft>(initial);
  const [confirmingDelete, setConfirmingDelete] = React.useState(false);
  // Saved or deleted, and on the way back: a second tap does nothing.
  const [leaving, setLeaving] = React.useState(false);
  const linkSheet = React.useRef<BottomSheetModal>(null);

  const set = <K extends keyof Draft>(field: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [field]: value }));

  const canSave =
    !leaving && isChanged(draft, initial) && draft.title.trim().length > 0;

  const addLink = (link: ProjectLink) => {
    setDraft((current) => ({ ...current, links: [...current.links, link] }));
    linkSheet.current?.dismiss();
  };

  const removeLink = (index: number) =>
    set(
      "links",
      draft.links.filter((_, i) => i !== index),
    );

  const saveProject = () => {
    if (!canSave) return;
    setLeaving(true);
    save({
      ...draft,
      id: project?.id,
      title: draft.title.trim(),
      description: draft.description.trim(),
      statusText: draft.statusText.trim(),
    });
    router.back();
  };

  const deleteProject = () => {
    if (leaving) return;
    setLeaving(true);
    setConfirmingDelete(false);
    if (project) remove(project.id);
    router.back();
  };

  // Deleting it here shouldn't flash "isn't here" on the way out.
  if (!isNew && !project && !leaving) {
    return (
      <SafeArea className="px-0">
        <HeaderWithBack title="Edit project" />
        <Text color="secondary" className="p-5">
          This project isn&apos;t here any more.
        </Text>
      </SafeArea>
    );
  }

  return (
    <SafeArea className="px-0">
      <HeaderWithBack
        title={isNew ? "New project" : "Edit project"}
        action={
          <Pressable
            onPress={saveProject}
            disabled={!canSave}
            accessibilityRole="button"
            accessibilityLabel="Save project"
            accessibilityState={{ disabled: !canSave }}
            hitSlop={12}
          >
            {canSave && (
              <Text variant="label" color="link">
                Save
              </Text>
            )}
          </Pressable>
        }
      />
      <ScrollView
        contentContainerClassName="px-5 py-5 gap-4 items-stretch"
        keyboardShouldPersistTaps="handled"
      >
        <TextField
          label="Title"
          placeholder="Campus onboarding redesign"
          value={draft.title}
          onChangeText={(value) => set("title", value)}
        />
        <TextField
          label="Description"
          placeholder="What it is and who it's for"
          value={draft.description}
          onChangeText={(value) => set("description", value)}
          multiline
          numberOfLines={4}
          inputClassName="h-20"
        />
        <TextField
          label="Currently working on"
          placeholder="Reworking the sign-in screens"
          value={draft.statusText}
          onChangeText={(value) => set("statusText", value)}
        />

        <View className="gap-2">
          <Text variant="label">Links</Text>
          {draft.links.map((link, index) => (
            <Card
              key={`${link.link}-${index}`}
              className="border border-border-default py-3"
            >
              <Row>
                <LinkToIcon
                  linkType={link.type}
                  size={16}
                  colorClassName="accent-text-primary"
                />
                <View className="flex-1 gap-0.5">
                  <Text variant="label">{LINK_TYPES[link.type].label}</Text>
                  <Text variant="caption" color="secondary" numberOfLines={1}>
                    {link.link}
                  </Text>
                </View>
                <Pressable
                  onPress={() => removeLink(index)}
                  // 44pt to tap, around a 16px icon.
                  className="-m-3 size-11 items-center justify-center"
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${link.link}`}
                >
                  <StyledX size={14} colorClassName="accent-text-muted" />
                </Pressable>
              </Row>
            </Card>
          ))}
          <Pressable
            onPress={() => linkSheet.current?.present()}
            accessibilityRole="button"
            accessibilityLabel="Add a link"
          >
            <Row>
              <StyledPlus size={16} colorClassName="accent-text-muted" />
              <Text variant="label" className="flex-1" color="link">
                Add a link · repo, demo, design or docs
              </Text>
            </Row>
          </Pressable>
        </View>

        <Card className="border border-border-default">
          <Row>
            <View className="flex-1 gap-0.5">
              <Text variant="label">Pinned to my desk</Text>
              <Text variant="caption" color="secondary">
                People walking up to your desk see this project
              </Text>
            </View>
            <Switch
              value={draft.isPinned}
              onChange={(value: boolean) => set("isPinned", value)}
              accessibilityLabel="Pinned to my desk"
              testID="pinned-switch"
            />
          </Row>
        </Card>

        {project ? (
          <Pressable
            onPress={() => setConfirmingDelete(true)}
            accessibilityRole="button"
            accessibilityLabel="Delete project"
            className="py-2"
          >
            <Row>
              <StyledTrash size={15} colorClassName="accent-text-danger-icon" />
              <Text variant="label" className="text-text-danger">
                Delete project
              </Text>
            </Row>
          </Pressable>
        ) : null}
      </ScrollView>
      <AddLinkSheet ref={linkSheet} onAdd={addLink} />
      <Dialog
        visible={confirmingDelete}
        title="Delete this project?"
        onClose={() => setConfirmingDelete(false)}
        actions={
          <>
            <Button
              variant="secondary"
              label="Cancel"
              className="flex-1"
              onPress={() => setConfirmingDelete(false)}
            />
            <Button
              label="Delete"
              className="flex-1 bg-status-danger active:bg-status-danger"
              onPress={deleteProject}
            />
          </>
        }
      >
        {`"${project?.title ?? ""}" will be removed from your projects${
          project?.isPinned ? " and your desk" : ""
        }. This can't be undone.`}
      </Dialog>
    </SafeArea>
  );
}
