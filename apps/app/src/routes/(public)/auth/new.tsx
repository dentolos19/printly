import { zodResolver } from "@hookform/resolvers/zod";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { CheckIcon, CircleIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "#/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "#/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "#/components/ui/form";
import { Input } from "#/components/ui/input";
import { Spinner } from "#/components/ui/spinner";
import { useAuth } from "#/lib/providers/auth";
import { pageHead } from "#/lib/seo";
import { cn } from "#/lib/utils";

const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(50, "Name must be at most 50 characters"),
  email: z.string().min(1, "Email is required").email("Please enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[0-9]/, "Password must contain at least one number")
    .regex(/[^a-zA-Z0-9]/, "Password must contain at least one special character"),
});

type RegisterForm = z.infer<typeof registerSchema>;

function PasswordRequirement({ met, text }: { met: boolean; text: string }) {
  const Icon = met ? CheckIcon : CircleIcon;

  return (
    <li className={cn("flex items-center gap-2 text-xs", met ? "text-foreground" : "text-muted-foreground")}>
      <Icon aria-label={met ? "Met" : "Not met"} className="size-3" />
      {text}
    </li>
  );
}

export const Route = createFileRoute("/(public)/auth/new")({
  component: RegistrationPage,
  head: () => pageHead("Sign Up"),
});

function RegistrationPage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const form = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
    },
    mode: "onChange",
  });

  const password = form.watch("password");
  const passwordRequirements = {
    length: password?.length >= 8,
    lowercase: /[a-z]/.test(password || ""),
    uppercase: /[A-Z]/.test(password || ""),
    number: /[0-9]/.test(password || ""),
    special: /[^a-zA-Z0-9]/.test(password || ""),
  };

  const handleSubmit = form.handleSubmit(async (data) => {
    setIsLoading(true);
    try {
      await auth.register(data.name, data.email, data.password);
      toast.success("Account created successfully! You can sign in now.");
      navigate({ to: "/auth" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create your account. Please try again.");
    } finally {
      setIsLoading(false);
    }
  });

  return (
    <Form {...form}>
      <form className="w-full max-w-md" onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle className="text-xl font-semibold">
              <h1>Create an Account</h1>
            </CardTitle>
            <CardDescription>Save your designs and order prints of them.</CardDescription>
          </CardHeader>
          <CardContent className={"space-y-4"}>
            <FormField
              control={form.control}
              name={"name"}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Full Name</FormLabel>
                  <FormControl>
                    <Input {...field} disabled={isLoading} autoComplete="name" type={"text"} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name={"email"}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      disabled={isLoading}
                      autoComplete="email"
                      placeholder={"you@example.com"}
                      type={"email"}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name={"password"}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <Input {...field} disabled={isLoading} autoComplete="new-password" type={"password"} />
                  </FormControl>
                  <FormDescription asChild>
                    <ul className="mt-1 grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
                      <PasswordRequirement met={passwordRequirements.length} text={"At least 8 characters"} />
                      <PasswordRequirement met={passwordRequirements.lowercase} text={"One lowercase letter"} />
                      <PasswordRequirement met={passwordRequirements.uppercase} text={"One uppercase letter"} />
                      <PasswordRequirement met={passwordRequirements.number} text={"One number"} />
                      <PasswordRequirement met={passwordRequirements.special} text={"One special character"} />
                    </ul>
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
          <CardFooter className={"flex-col gap-3"}>
            <Button className={"h-10 w-full"} disabled={isLoading} type={"submit"} variant={"default"}>
              {isLoading ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Creating Account…
                </>
              ) : (
                "Sign Up"
              )}
            </Button>
            <p className={"text-center text-xs text-muted-foreground"}>
              By signing up, you agree to the{" "}
              <a
                className="font-medium underline underline-offset-4 hover:text-foreground"
                href="https://dennise.me/terms"
                rel="noopener"
                target="_blank"
              >
                Terms of Service
              </a>{" "}
              and{" "}
              <a
                className="font-medium underline underline-offset-4 hover:text-foreground"
                href="https://dennise.me/privacy"
                rel="noopener"
                target="_blank"
              >
                Privacy Policy
              </a>
              .
            </p>
            <p className={"text-center text-sm text-muted-foreground"}>
              Already have an account?{" "}
              <Link className={"font-medium underline underline-offset-4 hover:text-foreground"} to="/auth">
                Sign In
              </Link>
            </p>
          </CardFooter>
        </Card>
      </form>
    </Form>
  );
}
