import { CheckIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "#/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";

const benefits = [
  "Products, sizes, and colors mixed in one order",
  "Your own print on every item",
  "One payment for the whole order",
  "Progress from payment to delivery",
];

export function BulkOrderSection() {
  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 md:py-24 lg:px-8" id="bulk">
      {/* The panel keeps its dark colors in both themes. */}
      <div className="dark grid gap-10 rounded-2xl bg-card p-6 text-card-foreground ring-1 ring-border sm:p-10 lg:grid-cols-2 lg:gap-16 lg:p-14">
        <div className="flex flex-col gap-6">
          <h2 className="text-3xl font-bold tracking-tight text-balance md:text-4xl">
            Scale Your Brand With Bulk Orders
          </h2>
          <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
            Order for a whole team or a large event at once.
          </p>
          <ul className="flex flex-col gap-3">
            {benefits.map((benefit) => (
              <li className="flex items-center gap-2.5" key={benefit}>
                <CheckIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                {benefit}
              </li>
            ))}
          </ul>
        </div>

        <form
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            toast.info("Quote Not Sent", {
              description: "Printly is a concept app, so nothing was sent and no order will be fulfilled.",
            });
          }}
        >
          <h3 className="text-xl font-semibold">Get a Quote</h3>
          <FieldGroup className="gap-5">
            <div className="grid grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="quote-first-name">First Name</FieldLabel>
                <Input autoComplete="given-name" id="quote-first-name" required />
              </Field>
              <Field>
                <FieldLabel htmlFor="quote-last-name">Last Name</FieldLabel>
                <Input autoComplete="family-name" id="quote-last-name" required />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="quote-email">Work Email</FieldLabel>
              <Input autoComplete="email" id="quote-email" placeholder="you@company.com" required type="email" />
            </Field>
            <Field>
              <FieldLabel htmlFor="quote-quantity">Estimated Quantity</FieldLabel>
              <Input id="quote-quantity" inputMode="numeric" min={1} placeholder="100" required type="number" />
            </Field>
            <Field>
              <Button className="h-11" type="submit">
                Get My Quote
              </Button>
              <FieldDescription>This form is a preview. Nothing you enter is sent.</FieldDescription>
            </Field>
          </FieldGroup>
        </form>
      </div>
    </section>
  );
}
