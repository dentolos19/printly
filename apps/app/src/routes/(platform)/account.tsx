import { zodResolver } from "@hookform/resolvers/zod";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CameraIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Page as PageLayout, PageHeader } from "#/components/page";
import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "#/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "#/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "#/components/ui/form";
import { Input } from "#/components/ui/input";
import { Separator } from "#/components/ui/separator";
import { Skeleton } from "#/components/ui/skeleton";
import { Spinner } from "#/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { Textarea } from "#/components/ui/textarea";
import { useAuth } from "#/lib/providers/auth";
import { useServer } from "#/lib/providers/server";
import { pageHead } from "#/lib/seo";
import type { UserProfileResponse } from "#/lib/server/user";

const profileSchema = z.object({
  displayName: z
    .string()
    .min(1, "Display name is required")
    .max(50, "Display name must be 50 characters or less")
    .nullable()
    .optional(),
  bio: z.string().max(500, "Bio must be 500 characters or less").nullable().optional(),
  location: z.string().max(100, "Location must be 100 characters or less").nullable().optional(),
  website: z
    .string()
    .url("Must be a valid URL")
    .regex(/^https?:\/\//i, "Must start with http:// or https://")
    .or(z.literal(""))
    .nullable()
    .optional(),
  dateOfBirth: z.string().nullable().optional(),
});

const emailSchema = z.object({
  newEmail: z.string().min(1, "Email is required").email("Must be a valid email"),
  password: z.string().min(1, "Password is required"),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

type ProfileForm = z.infer<typeof profileSchema>;
type EmailForm = z.infer<typeof emailSchema>;
type PasswordForm = z.infer<typeof passwordSchema>;

function ProfileSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Skeleton className="h-20 w-20 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  );
}

function Page() {
  const navigate = useNavigate();
  const { api } = useServer();
  const { loginWithToken, logout } = useAuth();
  const [profile, setProfile] = useState<UserProfileResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isChangingEmail, setIsChangingEmail] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      displayName: "",
      bio: "",
      location: "",
      website: "",
      dateOfBirth: "",
    },
  });

  const emailForm = useForm<EmailForm>({
    resolver: zodResolver(emailSchema),
    defaultValues: {
      newEmail: "",
      password: "",
    },
  });

  const passwordForm = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const fetchProfile = useCallback(async () => {
    try {
      const data = await api.user.getProfile();
      setProfile(data);
      profileForm.reset({
        displayName: data.displayName || "",
        bio: data.bio || "",
        location: data.location || "",
        website: data.website || "",
        dateOfBirth: data.dateOfBirth || "",
      });
    } catch {
      toast.error("Failed to load profile");
    } finally {
      setIsLoading(false);
    }
  }, [api.user, profileForm]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleProfileSubmit = profileForm.handleSubmit(async (data) => {
    setIsSaving(true);
    try {
      const updated = await api.user.updateProfile({
        displayName: data.displayName || null,
        bio: data.bio ?? "",
        location: data.location ?? "",
        website: data.website ?? "",
        dateOfBirth: data.dateOfBirth || null,
        removeDateOfBirth: !data.dateOfBirth,
      });
      setProfile(updated);
      toast.success("Profile updated successfully");
    } catch {
      toast.error("Failed to update profile");
    } finally {
      setIsSaving(false);
    }
  });

  const handleEmailSubmit = emailForm.handleSubmit(async (data) => {
    setIsChangingEmail(true);
    try {
      const session = await api.user.updateEmail({
        newEmail: data.newEmail,
        password: data.password,
      });
      loginWithToken(session.accessToken, session.refreshToken);
      toast.success("Email updated successfully");
      emailForm.reset();
      await fetchProfile();
    } catch {
      toast.error("Failed to update email. Check your password.");
    } finally {
      setIsChangingEmail(false);
    }
  });

  const handlePasswordSubmit = passwordForm.handleSubmit(async (data) => {
    setIsChangingPassword(true);
    try {
      const session = await api.user.updatePassword({
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      });
      // Changing the password signs every other device out.
      loginWithToken(session.accessToken, session.refreshToken);
      toast.success("Password updated successfully");
      passwordForm.reset();
    } catch {
      toast.error("Failed to update password. Check your current password.");
    } finally {
      setIsChangingPassword(false);
    }
  });

  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    try {
      await api.user.deleteAccount();
      toast.success("Account deleted successfully");
      logout();
      navigate({ to: "/" });
    } catch {
      toast.error("Failed to delete account");
    } finally {
      setIsDeleting(false);
      setDeleteDialogOpen(false);
    }
  };

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be less than 5MB");
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const asset = await api.asset.uploadAsset(file, "Profile avatar", "avatar");
      const updated = await api.user.updateProfile({ avatarId: asset.id });
      setProfile(updated);
      toast.success("Avatar updated successfully");
    } catch {
      toast.error("Failed to upload avatar");
    } finally {
      setIsUploadingAvatar(false);
      if (avatarInputRef.current) {
        avatarInputRef.current.value = "";
      }
    }
  };

  const getInitials = (name: string | null, email: string) => {
    if (name) {
      return name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
    }
    return email.slice(0, 2).toUpperCase();
  };

  const getAvatarUrl = (avatarId: string | null) => {
    if (!avatarId) return undefined;
    return `/assets/${avatarId}/view`;
  };

  return (
    <PageLayout width="narrow">
      <PageHeader description="Manage your profile, sign-in details, and account." title="Account Settings" />

      <Tabs className="gap-6" defaultValue="profile">
        <TabsList className="w-full sm:w-fit">
          <TabsTrigger className="sm:px-4" value="profile">
            Profile
          </TabsTrigger>
          <TabsTrigger className="sm:px-4" value="security">
            Security
          </TabsTrigger>
          <TabsTrigger className="sm:px-4" value="danger">
            Danger Zone
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Profile Information</h2>
              </CardTitle>
              <CardDescription>How other people see you on Printly.</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <ProfileSkeleton />
              ) : (
                <Form {...profileForm}>
                  <form className="flex flex-col gap-6" onSubmit={handleProfileSubmit}>
                    <div className="flex items-center gap-4 sm:gap-6">
                      <div className="relative">
                        <Avatar className="size-20">
                          <AvatarImage src={getAvatarUrl(profile?.avatarId || null)} />
                          <AvatarFallback className="text-xl">
                            {getInitials(profile?.displayName || null, profile?.email || "")}
                          </AvatarFallback>
                        </Avatar>
                        <input
                          accept="image/*"
                          className="hidden"
                          disabled={isUploadingAvatar || isSaving}
                          onChange={handleAvatarUpload}
                          ref={avatarInputRef}
                          type="file"
                        />
                        <Button
                          aria-label="Change Photo"
                          className="absolute -right-2 -bottom-2 rounded-full border bg-background"
                          disabled={isUploadingAvatar || isSaving}
                          onClick={() => avatarInputRef.current?.click()}
                          size="icon-sm"
                          type="button"
                          variant="secondary"
                        >
                          {isUploadingAvatar ? <Spinner /> : <CameraIcon />}
                        </Button>
                      </div>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <p className="truncate text-lg font-semibold">{profile?.displayName || profile?.email}</p>
                        <p className="truncate text-sm text-muted-foreground">{profile?.email}</p>
                        <p className="text-xs text-muted-foreground">
                          Member Since {profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString() : "N/A"}
                        </p>
                      </div>
                    </div>

                    <Separator />

                    <div>
                      <FormField
                        control={profileForm.control}
                        name="displayName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Display Name</FormLabel>
                            <FormControl>
                              <Input {...field} disabled={isSaving} value={field.value || ""} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={profileForm.control}
                      name="bio"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Bio</FormLabel>
                          <FormControl>
                            <Textarea
                              {...field}
                              className="min-h-24 resize-none"
                              disabled={isSaving}
                              value={field.value || ""}
                            />
                          </FormControl>
                          <FormDescription>Up to 500 characters.</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="grid gap-4 sm:grid-cols-2">
                      <FormField
                        control={profileForm.control}
                        name="location"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Location</FormLabel>
                            <FormControl>
                              <Input {...field} disabled={isSaving} value={field.value || ""} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={profileForm.control}
                        name="website"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Website</FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                disabled={isSaving}
                                placeholder="https://example.com"
                                value={field.value || ""}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={profileForm.control}
                      name="dateOfBirth"
                      render={({ field }) => (
                        <FormItem className="max-w-xs">
                          <FormLabel>Date of Birth</FormLabel>
                          <FormControl>
                            <Input {...field} disabled={isSaving} type="date" value={field.value || ""} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="flex justify-end">
                      <Button disabled={isSaving} type="submit">
                        {isSaving ? (
                          <>
                            <Spinner data-icon="inline-start" />
                            Saving…
                          </>
                        ) : (
                          "Save Changes"
                        )}
                      </Button>
                    </div>
                  </form>
                </Form>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent className="flex flex-col gap-6" value="security">
          {profile?.hasPassword ? (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>
                    <h2>Change Email</h2>
                  </CardTitle>
                  <CardDescription>You stay signed in here with the new address.</CardDescription>
                </CardHeader>
                <CardContent>
                  <Form {...emailForm}>
                    <form className="flex flex-col gap-4" onSubmit={handleEmailSubmit}>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <FormField
                          control={emailForm.control}
                          name="newEmail"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>New Email</FormLabel>
                              <FormControl>
                                <Input
                                  {...field}
                                  disabled={isChangingEmail}
                                  placeholder="newemail@example.com"
                                  type="email"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={emailForm.control}
                          name="password"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Current Password</FormLabel>
                              <FormControl>
                                <Input
                                  {...field}
                                  disabled={isChangingEmail}

                                  type="password"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                      <div className="flex justify-end">
                        <Button disabled={isChangingEmail} type="submit">
                          {isChangingEmail ? (
                            <>
                              <Spinner data-icon="inline-start" />
                              Updating…
                            </>
                          ) : (
                            "Update Email"
                          )}
                        </Button>
                      </div>
                    </form>
                  </Form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>
                    <h2>Change Password</h2>
                  </CardTitle>
                  <CardDescription>This signs you out on your other devices.</CardDescription>
                </CardHeader>
                <CardContent>
                  <Form {...passwordForm}>
                    <form className="flex flex-col gap-4" onSubmit={handlePasswordSubmit}>
                      <FormField
                        control={passwordForm.control}
                        name="currentPassword"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Current Password</FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                disabled={isChangingPassword}

                                type="password"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <div className="grid gap-4 sm:grid-cols-2">
                        <FormField
                          control={passwordForm.control}
                          name="newPassword"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>New Password</FormLabel>
                              <FormControl>
                                <Input
                                  {...field}
                                  disabled={isChangingPassword}

                                  type="password"
                                />
                              </FormControl>
                              <FormDescription>At least 8 characters.</FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={passwordForm.control}
                          name="confirmPassword"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Confirm New Password</FormLabel>
                              <FormControl>
                                <Input
                                  {...field}
                                  disabled={isChangingPassword}

                                  type="password"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                      <div className="flex justify-end">
                        <Button disabled={isChangingPassword} type="submit">
                          {isChangingPassword ? (
                            <>
                              <Spinner data-icon="inline-start" />
                              Updating…
                            </>
                          ) : (
                            "Update Password"
                          )}
                        </Button>
                      </div>
                    </form>
                  </Form>
                </CardContent>
              </Card>
            </>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>
                  <h2>Google Account</h2>
                </CardTitle>
                <CardDescription>Your account is linked to Google.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg bg-muted p-4">
                  <p className="text-sm text-muted-foreground">
                    You signed in with Google, so you don&apos;t have a password set for this account. Your email and
                    authentication are managed through your Google account.
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    To change your email or password, please update your Google account settings directly.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="danger">
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Delete Account</h2>
              </CardTitle>
              <CardDescription>
                Permanently delete your account and all associated data. This action cannot be undone.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg bg-destructive/10 p-4">
                <h3 className="font-medium">Before You Delete Your Account</h3>
                <ul className="mt-2 flex list-disc flex-col gap-1 pl-4 text-sm">
                  <li>All your designs and files will be permanently removed.</li>
                  <li>Your order history will be deleted.</li>
                  <li>You will lose access to any ongoing orders.</li>
                  <li>Your followers and following connections will be removed.</li>
                  <li>You cannot undo this.</li>
                </ul>
              </div>
            </CardContent>
            <CardFooter>
              <Dialog onOpenChange={setDeleteDialogOpen} open={deleteDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="destructive">Delete My Account</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Delete Your Account?</DialogTitle>
                    <DialogDescription>
                      This permanently deletes your account and all its data. You cannot undo it.
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter>
                    <Button onClick={() => setDeleteDialogOpen(false)} variant="outline">
                      Cancel
                    </Button>
                    <Button disabled={isDeleting} onClick={handleDeleteAccount} variant="destructive">
                      {isDeleting ? (
                        <>
                          <Spinner data-icon="inline-start" />
                          Deleting…
                        </>
                      ) : (
                        "Yes, Delete My Account"
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>
    </PageLayout>
  );
}

export const Route = createFileRoute("/(platform)/account")({
  component: Page,
  head: () => pageHead("Account Settings"),
});
