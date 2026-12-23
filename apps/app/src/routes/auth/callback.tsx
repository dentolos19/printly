import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { toast } from "sonner";

import Loading from "#/components/loading";
import { useAuth } from "#/lib/providers/auth";

export const Route = createFileRoute("/auth/callback")({
  component: AuthCallbackPage,
});

function AuthCallbackPage() {
  const navigate = useNavigate();
  const auth = useAuth();

  useEffect(() => {
    if (auth.tokens) {
      navigate({ to: "/dashboard" });
      return;
    }

    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const accessToken = fragment.get("accessToken");
    const refreshToken = fragment.get("refreshToken");

    if (accessToken && refreshToken) {
      auth.loginWithToken(accessToken, refreshToken);
      toast.success("Logged in successfully with Google!");
      navigate({ to: "/dashboard" });
    } else {
      toast.error("Failed to login with Google!");
      navigate({ to: "/auth" });
    }
  }, [auth, navigate]);

  return (
    <div className={"h-dvh"}>
      <Loading />
    </div>
  );
}
