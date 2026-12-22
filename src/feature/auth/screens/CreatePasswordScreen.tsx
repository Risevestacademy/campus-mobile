import { ApiError, isApiError } from "@core/api/error";
import { Button, Modal, Spinner, Text, toast } from "@shared/components/atoms";
import SafeArea from "@shared/components/safearea/SafeArea";
import { useSessionStore } from "@store/session";
import { Redirect, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Header, InvitationDetailsCard } from "../components";
import { useInviteDecision, useInviteValidate } from "../hooks";

export default function CreatePasswordScreen() {
  const router = useRouter();
  const { decideOnInvite, isLoading: isLoadingInvite } = useInviteDecision();
  const {
    data: inviteData,
    error: validateError,
    isLoading,
    isRefetching,
    refetch,
  } = useInviteValidate();

  const [linkExpiredVisible, setLinkExpiredVisible] = useState(false);
  const [settledDismissed, setSettledDismissed] = useState(false);

  // Without an invite the card would render with every value blank, so a
  // failed validate is answered instead: a 404 clears hasInvite in the hook
  // (the layout then leaves onboarding), a settled invite shows the expired
  // modal, and anything else offers a retry.
  const errorCode = isApiError(validateError) ? validateError.code : undefined;
  const noInvite = isApiError(validateError) && validateError.status === 404;
  const alreadyAccepted = errorCode === "INVITE_ALREADY_ACCEPTED";
  const inviteSettled =
    errorCode === "INVITE_ALREADY_DECLINED" ||
    errorCode === "INVITE_EXPIRED" ||
    errorCode === "INVITE_REVOKED";
  const expiredVisible =
    linkExpiredVisible || (inviteSettled && !inviteData && !settledDismissed);
  const closeExpired = () => {
    setLinkExpiredVisible(false);
    setSettledDismissed(true);
  };

  const acceptInvite = async () => {
    if (!inviteData) return;
    try {
      await decideOnInvite({
        decision: "accept",
        token: inviteData.id,
      });
      await useSessionStore.getState().startOnboarding();
      router.replace("/(auth)/AccountVerified");
    } catch (error) {
      if (isApiError(error)) {
        const e = error as ApiError;

        switch (e.code) {
          case "INVITE_ALREADY_ACCEPTED":
            await useSessionStore.getState().clearHasInvite();
            router.replace("/(auth)/InvalidInvitation");
            return;
          case "INVITE_ALREADY_DECLINED":
            setLinkExpiredVisible(true);
            return;
          default:
            toast.error(e.message || "Failed to accept invite");
        }
      } else {
        toast.error("Failed to accept invite");
      }
    }
  };

  const email = inviteData?.user.email ?? "";
  const name = inviteData?.user.displayName ?? "";
  const role = inviteData?.cohortRole ?? "";
  const startDate = inviteData?.cohort?.startDate;
  const trackName = inviteData?.track?.name;
  const cohort =
    startDate && trackName
      ? `${trackName} ${new Date(startDate).getUTCFullYear()}`
      : (inviteData?.cohort?.name ?? "");

  const renderBody = () => {
    if (!inviteData && alreadyAccepted) {
      return <Redirect href="/(auth)/InvalidInvitation" />;
    }

    if (isLoading || (!inviteData && noInvite)) {
      return (
        <View className="flex-1 items-center justify-center">
          <Spinner />
        </View>
      );
    }

    if (!inviteData) {
      if (inviteSettled) return <View className="flex-1" />;
      return (
        <View className="flex-1 items-center justify-center gap-4">
          <Text color="secondary" variant="body-md">
            We couldn&apos;t load your invite details.
          </Text>
          <Button
            label="Try again"
            variant="secondary"
            onPress={() => void refetch()}
            loading={isRefetching}
          />
        </View>
      );
    }

    return (
      <>
        <View className="mt-12.25 flex-1">
          <Text className="mb-1" color="primary" variant="h5">
            Are your details correct?
          </Text>
          <Text className="mb-7.25" color="secondary" variant="body-md">
            Check your details
          </Text>

          <InvitationDetailsCard
            email={email}
            role={role}
            cohort={cohort}
            name={name}
          />

          <Text color="muted" variant="caption">
            Set by the campus admin - not editable here.
          </Text>
        </View>

        <View className="gap-4 py-2">
          <Button
            label="Continue"
            onPress={acceptInvite}
            loading={isLoadingInvite}
          />
          {/* Disable button for now */}
          <Button
            label="Flag an issue"
            variant="secondary"
            disabled={isLoadingInvite}
            className="border-bg-band"
            labelClassName="text-text-brand"
            // onPress={() => setLinkExpiredVisible(true)}
          />
        </View>
      </>
    );
  };

  return (
    <SafeArea>
      <Header />
      {renderBody()}

      <Modal
        visible={expiredVisible}
        title="Invite link expired"
        description="This invitation link has expired or has already been used. Contact whoever gave you this link for a new one."
        actionLabel="Request another link"
        onAction={closeExpired}
        onClose={closeExpired}
      />
    </SafeArea>
  );
}
