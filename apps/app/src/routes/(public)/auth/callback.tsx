import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { toast } from "sonner";

import Loading from "#/components/loading";
import { finishGoogleSignIn } from "#/lib/google";
import { useAuth } from "#/lib/providers/auth";
import { pageHead } from "#/lib/seo";

export const Route = createFileRoute("/(public)/auth/callback")({
  component: AuthCallbackPage,
  head: () => pageHead("Signing In"),
});

function AuthCallbackPage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const finished = useRef(false);

  useEffect(() => {
    // The state works once, and signing in runs this again
    if (finished.current) return;
    finished.current = true;

    // Replacing the entry keeps the tokens out of the history
    const session = finishGoogleSignIn(new URL(window.location.href), sessionStorage);
    if (session && !auth.tokens) {
      auth.loginWithToken(session.accessToken, session.refreshToken);
      toast.success("Signed in with Google.");
    } else if (!auth.tokens) {
      toast.error("Could not sign in with Google.");
    }
    navigate({ replace: true, to: session || auth.tokens ? "/dashboard" : "/auth" });
  }, [auth, navigate]);

  return (
    <div className={"h-dvh"}>
      <Loading />
    </div>
  );
}
