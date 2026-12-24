import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Page, PageHeader } from "#/components/page";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "#/components/ui/card";
import { Field, FieldContent, FieldDescription, FieldLabel } from "#/components/ui/field";
import { Skeleton } from "#/components/ui/skeleton";
import { Spinner } from "#/components/ui/spinner";
import { Switch } from "#/components/ui/switch";
import { useServer } from "#/lib/providers/server";
import { pageHead } from "#/lib/seo";
import type { UserProfileResponse } from "#/lib/server/user";

function UserSettingsPage() {
  const { api } = useServer();

  const [profile, setProfile] = useState<UserProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isPrivate, setIsPrivate] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.user.getProfile();
      setProfile(data);
      setIsPrivate(data.isPrivate);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load profile");
    } finally {
      setLoading(false);
    }
  }, [api.user]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await api.user.updateProfile({ isPrivate });
      setProfile(updated);
      toast.success("Settings saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const hasChanges = profile !== null && isPrivate !== profile.isPrivate;

  return (
    <Page width="narrow">
      <PageHeader onBack={() => window.history.back()} title="Settings" />

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Privacy</h2>
          </CardTitle>
          <CardDescription>Control who can see your profile and posts.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-12" />
          ) : (
            <Field orientation="horizontal">
              <FieldContent>
                <FieldLabel htmlFor="private-profile">Private Profile</FieldLabel>
                <FieldDescription>Only followers you approve can see your posts and profile details.</FieldDescription>
              </FieldContent>
              <Switch checked={isPrivate} id="private-profile" onCheckedChange={setIsPrivate} />
            </Field>
          )}
        </CardContent>
        <CardFooter className="justify-end">
          <Button disabled={saving || !hasChanges} onClick={handleSave}>
            {saving && <Spinner data-icon="inline-start" />}
            Save Changes
          </Button>
        </CardFooter>
      </Card>
    </Page>
  );
}

export const Route = createFileRoute("/(platform)/user/settings")({
  component: UserSettingsPage,
  head: () => pageHead("Settings"),
});
