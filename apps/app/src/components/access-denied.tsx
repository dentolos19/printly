import { Link } from "@tanstack/react-router";
import { ShieldAlertIcon } from "lucide-react";
import type { ComponentProps } from "react";

import { StatusPage } from "#/components/status-page";
import { Button } from "#/components/ui/button";

export default function AccessDenied(props: Pick<ComponentProps<"main">, "className">) {
  return (
    <StatusPage
      description="Your account does not have access to this page. Sign in with another account, or contact support if you should have access."
      icon={ShieldAlertIcon}
      title="Access Denied"
      {...props}
    >
      <div className="flex gap-2">
        <Button asChild>
          <Link to="/">Home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/auth">Sign In</Link>
        </Button>
      </div>
    </StatusPage>
  );
}
