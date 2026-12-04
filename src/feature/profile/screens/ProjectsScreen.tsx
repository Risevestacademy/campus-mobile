import { ProjectCard } from "@shared/components";
import { Card, Row, Text } from "@shared/components/atoms";
import SafeArea from "@shared/components/safearea/SafeArea";
import { useRouter } from "expo-router";
import { Armchair, Plus } from "lucide-react-native";
import { SectionList, TouchableOpacity } from "react-native";
import { withUniwind } from "uniwind";

import { HeaderWithBack } from "../components";
import { useProjectsStore } from "../store";
import type { Project } from "../types";

const StyledPlus = withUniwind(Plus);
const StyledArmchair = withUniwind(Armchair);

/** Your projects: the one pinned to your desk, then the rest. */
export function ProjectsScreen() {
  const router = useRouter();
  const projects = useProjectsStore((state) => state.projects);

  const pinned = projects.filter((project) => project.isPinned);
  const others = projects.filter((project) => !project.isPinned);
  // An empty section has no heading either.
  const sections = [
    { title: "Pinned to my desk", data: pinned },
    { title: "Other projects", data: others },
  ].filter((section) => section.data.length > 0);

  const open = (project: Project) =>
    router.push({ pathname: "/projects/[id]", params: { id: project.id } });

  return (
    <SafeArea className="px-0">
      <HeaderWithBack
        title="My Projects"
        action={
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() =>
              router.push({ pathname: "/projects/[id]", params: { id: "new" } })
            }
            accessibilityRole="button"
            accessibilityLabel="New project"
          >
            <Row className="rounded-full bg-action-primary px-3 py-2" gap="sm">
              <StyledPlus size={14} colorClassName="accent-text-on-dark" />
              <Text variant="label" className="text-text-on-dark">
                New
              </Text>
            </Row>
          </TouchableOpacity>
        }
      />
      <SectionList
        sections={sections}
        keyExtractor={(project) => project.id}
        stickySectionHeadersEnabled={false}
        contentContainerClassName="gap-2 p-4"
        renderSectionHeader={({ section }) => (
          <Text color="secondary" variant="overline" className="pt-2">
            {section.title}
          </Text>
        )}
        renderItem={({ item }) => (
          <ProjectCard project={item} onPress={() => open(item)} />
        )}
        ListEmptyComponent={
          <Text variant="caption" color="secondary">
            No projects yet. Tap New to add one.
          </Text>
        }
        ListFooterComponent={
          <Card className="mt-2">
            <Row align="center">
              <StyledArmchair size={14} colorClassName="accent-text-muted" />
              <Text variant="caption" color="secondary" className="flex-1">
                Projects belong to you, not your desk. They move with you if
                your desk changes.
              </Text>
            </Row>
          </Card>
        }
      />
    </SafeArea>
  );
}
