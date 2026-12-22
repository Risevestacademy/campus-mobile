import { isApiError } from "@core/api/error";
import { AuthService } from "@services/auth";
import { InviteService } from "@services/invite";
import { useSessionStore } from "@store/session";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export function useSignInWithGoogle() {
  const { mutateAsync, isPending } = useMutation({
    mutationFn: AuthService.signInWithGoogle,
  });

  return { signInWithGoogle: mutateAsync, isLoading: isPending };
}

export function useInvitePreview() {
  const { mutateAsync, isPending } = useMutation({
    mutationFn: InviteService.previewInvite,
  });

  return { previewInvite: mutateAsync, isLoading: isPending };
}

export function useInviteDecision() {
  const queryClient = useQueryClient();
  const { mutateAsync, isPending } = useMutation({
    mutationFn: InviteService.decideOnInvite,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });

  return { decideOnInvite: mutateAsync, isLoading: isPending };
}

export function useInviteValidate({
  enabled = true,
}: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ["validateInvite"],
    queryFn: async () => {
      try {
        return await InviteService.validateInvite();
      } catch (error) {
        // 404: this session has no invite to answer. Dropping hasInvite lets
        // the layout close onboarding instead of showing an empty invite.
        if (isApiError(error) && error.status === 404) {
          await useSessionStore.getState().clearHasInvite();
        }
        throw error;
      }
    },
    enabled,
    // A 4xx is a definite answer about the invite; retrying won't change it.
    retry: (failureCount, error) =>
      !(isApiError(error) && error.status < 500) && failureCount < 3,
  });
}
