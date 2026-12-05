"use client";

import { TRPCClientError } from "@trpc/client";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactElement,
} from "react";
import { PlayerAvatar } from "@/components/profile/player-avatar";
import { Button } from "@/components/ui/button";
import { NewUserInputSchema } from "@/server/models/profile";
import { createSupabaseComponentClient } from "@/utils/supabase/clients/component";
import { api, type RouterOutputs } from "@/utils/trpc/api";

const avatarTypes = ["image/jpeg", "image/png", "image/webp"];
const maxAvatarBytes = 2 * 1024 * 1024;

type AvatarDraft = {
  file: File;
  previewUrl: string;
  uploadedUrl?: string;
};

type ProfileSettingsProps = {
  initialProfile: RouterOutputs["profiles"]["getAuthedUserProfile"];
};

export function ProfileSettings({
  initialProfile,
}: ProfileSettingsProps): ReactElement {
  const [profile, setProfile] =
    useState<RouterOutputs["profiles"]["getProfile"]>(initialProfile);
  const [username, setUsername] = useState(initialProfile.username);
  const [draft, setDraft] = useState<AvatarDraft | "remove" | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const save = api.profiles.updateProfile.useMutation();
  const utils = api.useUtils();

  const avatarUpload = draft === "remove" ? null : draft;
  const previewUrl = avatarUpload?.previewUrl ?? null;
  const avatarUrl =
    draft === "remove" ? null : (previewUrl ?? profile.avatarUrl);
  const nameChanged = username.trim() !== profile.username;
  const dirty = nameChanged || draft !== null;

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function chooseAvatar(file?: File): void {
    if (!file) return;
    setStatus("");
    if (
      !avatarTypes.includes(file.type) ||
      !file.size ||
      file.size > maxAvatarBytes
    ) {
      setError("Choose a JPG, PNG, or WebP image up to 2 MB.");
      return;
    }
    setError("");
    setDraft({ file, previewUrl: URL.createObjectURL(file) });
  }

  function editAvatar(next: "remove" | null): void {
    setDraft(next);
    setError("");
    setStatus("");
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!dirty || saving) return;

    const input = NewUserInputSchema.safeParse({ username });
    if (!input.success) {
      setError("Enter a display name of 1 to 32 characters.");
      return;
    }

    setError("");
    setStatus("");
    setSaving(true);

    try {
      const storage = draft
        ? createSupabaseComponentClient().storage.from("avatars")
        : null;
      let nextAvatarUrl = avatarUpload?.uploadedUrl ?? null;
      if (storage && avatarUpload && !nextAvatarUrl) {
        const path = `${profile.id}/${crypto.randomUUID()}`;
        const { error: uploadError } = await storage.upload(
          path,
          avatarUpload.file,
        );
        if (uploadError) {
          setError("Couldn’t upload your avatar. Try again.");
          return;
        }
        nextAvatarUrl = storage.getPublicUrl(path).data.publicUrl;
        setDraft({ ...avatarUpload, uploadedUrl: nextAvatarUrl });
      }

      const result = await save.mutateAsync({
        viewerId: profile.id,
        username: nameChanged ? input.data.username : undefined,
        avatar: draft
          ? { avatarUrl: nextAvatarUrl, previousUrl: profile.avatarUrl }
          : undefined,
      });
      setProfile(result.profile);
      setUsername(result.profile.username);
      setDraft(null);
      setStatus("Profile saved.");

      utils.profiles.getAuthedUserProfile.setData(undefined, (current) =>
        current?.id === result.profile.id
          ? { ...current, ...result.profile }
          : current,
      );
      void utils.profiles.getAuthedUserProfile.invalidate();
      void utils.profiles.getProfile.invalidate({ userId: profile.id });
      void utils.leaderboard.getLeaderboard.invalidate();

      const { replacedAvatarUrl } = result;
      if (!storage || !replacedAvatarUrl) return;
      const folder = `${profile.id}/`;
      const prefix = storage.getPublicUrl(folder).data.publicUrl;
      if (!replacedAvatarUrl.startsWith(prefix)) return;
      const oldFile = replacedAvatarUrl.slice(prefix.length);
      if (!/^[\da-f-]{36}$/i.test(oldFile)) return;

      const removed = await storage
        .remove([`${folder}${oldFile}`])
        .catch(() => null);
      if (!removed || removed.error || !removed.data.length) {
        setStatus("Profile saved. Couldn’t delete the previous avatar file.");
      }
    } catch (cause) {
      const code =
        cause instanceof TRPCClientError ? cause.data?.code : undefined;
      setError(
        code === "CONFLICT" || code === "FORBIDDEN"
          ? "Your profile changed in another tab. Reload and try again."
          : "Couldn’t save your profile. Try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={saveProfile} className="bg-card divide-y border">
      <div className="console-panel p-5 sm:p-6">
        <label
          className="mb-3 block text-sm font-semibold"
          htmlFor="profile-avatar"
        >
          Avatar
        </label>
        <div className="flex flex-wrap items-center gap-4 sm:gap-5">
          <PlayerAvatar
            className="size-20 text-2xl"
            username={username}
            url={avatarUrl}
          />
          <div className="min-w-0 space-y-2">
            <input
              ref={fileInput}
              id="profile-avatar"
              type="file"
              accept={avatarTypes.join(",")}
              className="hidden"
              disabled={saving}
              onChange={(event) => {
                chooseAvatar(event.currentTarget.files?.[0]);
                event.currentTarget.value = "";
              }}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={saving}
                aria-describedby="avatar-formats"
                onClick={() => fileInput.current?.click()}
              >
                {avatarUrl ? "Change avatar" : "Choose avatar"}
              </Button>
              {draft ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={saving}
                  onClick={() => editAvatar(null)}
                >
                  Undo avatar change
                </Button>
              ) : profile.avatarUrl ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={saving}
                  onClick={() => editAvatar("remove")}
                >
                  Remove avatar
                </Button>
              ) : null}
            </div>
            <p id="avatar-formats" className="text-muted-foreground text-xs">
              JPG, PNG, or WebP. 2 MB max.
            </p>
          </div>
        </div>
      </div>
      <div className="space-y-2 p-5 sm:p-6">
        <label htmlFor="display-name" className="block text-sm font-semibold">
          Display name
        </label>
        <input
          id="display-name"
          name="displayName"
          autoComplete="nickname"
          required
          maxLength={32}
          disabled={saving}
          value={username}
          onChange={(event) => {
            setUsername(event.currentTarget.value);
            setStatus("");
            setError("");
          }}
          className="border-input bg-background focus-visible:outline-ring min-h-10 w-full rounded-md border px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2"
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-5 sm:p-6">
        <Button type="submit" disabled={!dirty || saving}>
          {saving ? "Saving…" : "Save changes"}
        </Button>
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
        <p role="status" className="text-muted-foreground text-sm">
          {status}
        </p>
      </div>
    </form>
  );
}
