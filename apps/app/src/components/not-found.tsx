import { Link } from "@tanstack/react-router";
import { SearchXIcon } from "lucide-react";

import { StatusPage } from "#/components/status-page";
import { Button } from "#/components/ui/button";

export default function NotFound() {
  return (
    <StatusPage
      description="The page you are looking for does not exist. It may have been moved or deleted."
      icon={SearchXIcon}
      title="Page Not Found"
    >
      <Button asChild>
        <Link to="/">Home</Link>
      </Button>
    </StatusPage>
  );
}
