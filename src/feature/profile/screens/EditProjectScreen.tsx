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
import { Trash2, X } from "lucide-react-native";
import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { withUniwind } from "uniwind";

import { HeaderWithBack, LinkToIcon } from "../components";
import { linkTypeOf, useProject, useProjectsStore } from "../store";
import type { Project, ProjectLink } from "../types";

const StyledX = withUniwind(X);
const StyledTrash = withUniwind(Trash2);

type Draft = Omit<Project, "id">;

const EMPTY: Draft = {
  title: "",
  description: "",
  statusText: "",
  links: [],
  isPinned: false,
};

/** A typed address, with https:// added when it has no scheme. */
function toLink(text: string): ProjectLink | null {
  const trimmed = text.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const link = /^[a-z]+:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return { link, type: linkTypeOf(link) };
}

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
  const [newLink, setNewLink] = React.useState("");
  const [confirmingDelete, setConfirmingDelete] = React.useState(false);

  const set = <K extends keyof Draft>(field: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [field]: value }));

  const hasChanges = JSON.stringify(draft) !== JSON.stringify(initial);
  const canSave = hasChanges && draft.title.trim().length > 0;
  const pendingLink = toLink(newLink);

  const addLink = () => {
    if (!pendingLink) return;
    set("links", [...draft.links, pendingLink]);
    setNewLink("");
  };

  const removeLink = (index: number) =>
    set(
      "links",
      draft.links.filter((_, i) => i !== index),
    );

  const saveProject = () => {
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
    setConfirmingDelete(false);
    if (project) remove(project.id);
    router.back();
  };

  if (!isNew && !project) {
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
            <Card key={`${link.link}-${index}`} className="py-3">
              <Row>
                <LinkToIcon
                  linkType={link.type}
                  size={16}
                  colorClassName="accent-text-muted"
                />
                <Text variant="body-sm" numberOfLines={1} className="flex-1">
                  {link.link}
                </Text>
                <Pressable
                  onPress={() => removeLink(index)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${link.link}`}
                >
                  <StyledX size={16} colorClassName="accent-text-muted" />
                </Pressable>
              </Row>
            </Card>
          ))}
          <TextField
            placeholder="Paste a link"
            value={newLink}
            onChangeText={setNewLink}
            onSubmitEditing={addLink}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            returnKeyType="done"
            accessibilityLabel="New link"
            suffix={
              <Pressable
                onPress={addLink}
                disabled={!pendingLink}
                accessibilityRole="button"
                accessibilityLabel="Add link"
                accessibilityState={{ disabled: !pendingLink }}
                hitSlop={8}
              >
                <Text
                  variant="label"
                  color="link"
                  className={pendingLink ? undefined : "opacity-50"}
                >
                  Add
                </Text>
              </Pressable>
            }
          />
        </View>

        <Card>
          <Row>
            <View className="flex-1 gap-0.5">
              <Text variant="label">Pinned to my desk</Text>
              <Text variant="caption" color="secondary">
                People walking up to your desk see this project
              </Text>
            </View>
            <Switch
              value={draft.isPinned}
              onChange={(value) => set("isPinned", value)}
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
              <StyledTrash size={16} colorClassName="accent-text-danger-icon" />
              <Text variant="label" className="text-text-danger">
                Delete project
              </Text>
            </Row>
          </Pressable>
        ) : null}
      </ScrollView>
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
