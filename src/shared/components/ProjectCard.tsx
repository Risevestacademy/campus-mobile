import { Card, Row, Text } from "@shared/components/atoms";
import { capitalize } from "@shared/helpers";
import type { Project, ProjectLinkType } from "@shared/types";
import { cn } from "@shared/utils/style";
import {
  ChevronRight,
  Clock,
  Code,
  FileText,
  Link,
  PenTool,
  Pin,
} from "lucide-react-native";
import { ComponentProps } from "react";
import { View } from "react-native";
import { withUniwind } from "uniwind";

const StyledPenTool = withUniwind(PenTool);
const StyledCode = withUniwind(Code);
const StyledLink = withUniwind(Link);
const StyledFileText = withUniwind(FileText);
const StyledClock = withUniwind(Clock);
const StyledPin = withUniwind(Pin);
const StyledChevronRight = withUniwind(ChevronRight);

type IconType = ComponentProps<typeof StyledLink> & {
  linkType?: ProjectLinkType;
};

type ProjectCardProps = {
  project: Pick<Project, "links" | "title" | "statusText" | "isPinned">;
  /** Opens it to edit. */
  onPress?: () => void;
};

export function LinkToIcon({ linkType, ...props }: IconType) {
  switch (linkType) {
    case "demo":
      return <StyledLink {...props} />;
    case "repo":
      return <StyledCode {...props} />;
    case "design":
      return <StyledPenTool {...props} />;
    case "docs":
      return <StyledFileText {...props} />;
  }
  return <StyledLink {...props} />;
}

export function ProjectCard({ project, onPress }: ProjectCardProps) {
  const firstLink = project.links.at(0);
  const body = (
    <>
      <Row>
        <View className="size-8 items-center justify-center rounded-[8px] bg-bg-tint-violet">
          <LinkToIcon
            linkType={firstLink?.type}
            size={16}
            colorClassName="accent-text-violet"
          />
        </View>
        <Text variant="label" className="flex-1">
          {project.title}
        </Text>
        {project.isPinned ? (
          <StyledPin
            testID="project-pinned"
            colorClassName="accent-text-brand"
            size={15}
          />
        ) : (
          <StyledChevronRight
            testID="project-chevron"
            colorClassName="accent-text-muted"
            size={16}
          />
        )}
      </Row>
      {project.statusText ? (
        <Row gap="xs" className="rounded-[8px] bg-bg-raised-cool px-2 py-1">
          <StyledClock size={13} colorClassName="accent-text-muted" />
          <Text variant="caption">Now: {project.statusText}</Text>
        </Row>
      ) : null}
      {project.links.length > 0 ? (
        <Row wrap>
          {project.links.map((e, i) => (
            <Row
              key={i}
              gap="xs"
              className="rounded-full bg-bg-raised-cool px-2 py-1"
            >
              <LinkToIcon
                linkType={e.type}
                size={12}
                colorClassName="accent-text-primary"
              />
              <Text variant="label">{capitalize(e.type)}</Text>
            </Row>
          ))}
        </Row>
      ) : null}
    </>
  );
  const className = cn(
    "border",
    project.isPinned ? "border-border-focus" : "border-border-default",
  );

  return onPress ? (
    <Card
      className={className}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Edit ${project.title}`}
    >
      {body}
    </Card>
  ) : (
    <Card className={className}>{body}</Card>
  );
}
