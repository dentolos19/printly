import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { toast } from "sonner";

import Loading from "#/components/loading";
import { useAuth } from "#/lib/providers/auth";
import { pageHead } from "#/lib/seo";

export const Route = createFileRoute("/(public)/auth/callback")({
  component: AuthCallbackPage,
  head: () => pageHead("Signing In"),
});

function AuthCallbackPage() {
  const navigate = useNavigate();
  const { claims, isInitialized } = useAuth();
  const finished = useRef(false);

  useEffect(() => {
    if (!isInitialized || finished.current) return;
    finished.current = true;

    // The server has already set the session if the sign-in worked
    if (claims) {
      toast.success("Signed in with Google.");
    } else {
      toast.error("Could not sign in with Google.");
    }
    navigate({ replace: true, to: claims ? "/dashboard" : "/auth" });
  }, [claims, isInitialized, navigate]);

  return (
    <div className={"h-dvh"}>
      <Loading />
    </div>
  );
}
