import { Back, Skeleton } from "@shared/components";
import { Avatar, Row, Text } from "@shared/components/atoms";
import { getInitials } from "@shared/helpers";
import { Laptop, MapPin } from "lucide-react-native";
import { View } from "react-native";
import { withUniwind } from "uniwind";

const StyledLaptop = withUniwind(Laptop);
const StyledMapPin = withUniwind(MapPin);

type DeskHeaderProps = {
  displayName?: string | null;
  avatarUrl?: string | null;
  /** Track and cohort, e.g. "Product Design · Cohort 4". */
  membershipLine: string;
  isLoading: boolean;
  /** False while a desk opened by id could still turn out to be yours. */
  ownerKnown: boolean;
  isOwnDesk: boolean;
  /** The space they're in, for someone else's desk. */
  location?: string;
};

export function DeskHeader({
  displayName,
  avatarUrl,
  membershipLine,
  isLoading,
  ownerKnown,
  isOwnDesk,
  location,
}: DeskHeaderProps) {
  return (
    <View className="gap-3 bg-bg-band-sky-soft p-6 pt-safe-offset-3">
      <Back />
      <Skeleton isLoading={isLoading} radius="round" className="self-center">
        <Avatar
          size={96}
          imageUrl={avatarUrl ?? undefined}
          placeholder={getInitials(displayName ?? "", { onlyFirst: true })}
          className="self-center border-4 border-bg-on-colour bg-identity-sky"
        />
      </Skeleton>
      <View className="items-center gap-1 self-center">
        <Skeleton isLoading={isLoading} width={180} radius={8}>
          <Text variant="h1" className="text-center">
            {displayName}
          </Text>
        </Skeleton>
        <Skeleton isLoading={isLoading} width={160} radius={8}>
          <Text variant="body-sm" className="text-center">
            {membershipLine}
          </Text>
        </Skeleton>
        <Skeleton isLoading={!ownerKnown || isLoading} radius="round">
          <Row className="gap-1 rounded-full bg-overlay-white-15/14 px-3 py-1">
            {isOwnDesk ? (
              <>
                <StyledLaptop size={14} colorClassName="accent-text-primary" />
                <Text>Desks are claimed on desktop</Text>
              </>
            ) : (
              <>
                <StyledMapPin size={14} colorClassName="accent-text-primary" />
                <Text>{location ?? "Not on campus"}</Text>
              </>
            )}
          </Row>
        </Skeleton>
      </View>
    </View>
  );
}
