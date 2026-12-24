import { Link } from "@tanstack/react-router";
import { BookOpenIcon, MailIcon, MessageCircleIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "#/components/ui/button";

export function ContactSection() {
  return (
    <section
      className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 pt-4 pb-20 sm:px-6 md:pb-28 lg:flex-row lg:items-end lg:justify-between lg:px-8"
      id="contact"
    >
      <div className="flex max-w-xl flex-col gap-3">
        <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Need a Hand?</h2>
        <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
          Stuck on a design, or have a question about an order? Message the support team.
        </p>
        <a
          className="flex w-fit items-center gap-2 py-1 font-medium underline-offset-4 hover:underline"
          href="mailto:dennise@dennise.me"
        >
          <MailIcon aria-hidden className="size-4" />
          dennise@dennise.me
        </a>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button asChild className="h-11 px-5 has-data-[icon=inline-start]:pl-4">
          <Link to="/chat">
            <MessageCircleIcon data-icon="inline-start" />
            Chat With Support
          </Link>
        </Button>
        <Button
          className="h-11 px-5 has-data-[icon=inline-start]:pl-4"
          onClick={() =>
            toast.info("No Knowledge Base Yet", {
              description: "Printly is a concept app, so there are no help articles.",
            })
          }
          variant="outline"
        >
          <BookOpenIcon data-icon="inline-start" />
          View Knowledge Base
        </Button>
      </div>
    </section>
  );
}
