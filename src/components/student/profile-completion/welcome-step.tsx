"use client";

import { Camera, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";

import { PhotoAvatar } from "@/components/common/avatar";
import { Button, ButtonSize, ButtonVariant } from "@/components/ia/button";
import { PageHeader } from "@/components/ia/page-header";
import type { useStudentProfileCompletion } from "@/hooks/use-student-profile-completion";
import { SUPPORT_EMAIL } from "@/lib/const";
import { PROFILE_PHOTO_TYPES } from "@/lib/personal-profile";

type Completion = ReturnType<typeof useStudentProfileCompletion>;

/**
 * Step 1 (Figma "Profil Tamamlama — 1 · Hoş geldin"): an optional photo beside the greeting, then the account's
 * record, read-only. Until
 * ODTÜ login is on the record is what the student typed at sign-up, so the copy does not call it ODTÜ's.
 */
export function WelcomeStep({
  welcome,
  photo,
}: {
  welcome: Completion["welcome"];
  photo: Completion["photo"];
}) {
  const t = useTranslations("iaProfile.welcome");
  const tPhoto = useTranslations("iaProfile.photo");
  return (
    <>
      <div className="flex flex-wrap items-center gap-5">
        {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
        <PhotoPicker photo={photo} />
        <div className="min-w-0 flex-1">
          <StepHeading
            title={
              welcome.firstName
                ? t("titleNamed", { name: welcome.firstName })
                : t("title")
            }
            subtitle={t("subtitle")}
          />
          <p
            id="completion-photo-privacy"
            className="mt-2 type-caption text-text-muted"
          >
            {tPhoto("privacy")}
          </p>
        </div>
      </div>
      <RecordCard welcome={welcome} />
      <p className="flex items-start gap-2 type-caption text-text-muted">
        <Image
          src="/ia/profile/info.svg"
          alt=""
          width={16}
          height={16}
          className="shrink-0"
        />
        {t("correction", { email: SUPPORT_EMAIL })}
      </p>
    </>
  );
}

/** A step's H1 and lead line; shared by the three steps. */
export function StepHeading({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <PageHeader title={title}>
      <p className="type-body-lg text-text-secondary">{subtitle}</p>
    </PageHeader>
  );
}

function RecordCard({ welcome }: { welcome: Completion["welcome"] }) {
  const t = useTranslations("iaProfile.welcome");
  return (
    <section
      aria-labelledby="completion-record"
      className="overflow-hidden rounded-[20px] border border-border-subtle bg-background-surface"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-[12px] bg-brand-odtu-bg">
            <Image
              src="/ia/profile/academic-odtu.svg"
              alt=""
              width={20}
              height={20}
            />
          </span>
          <h2
            id="completion-record"
            className="type-title-card text-text-primary"
          >
            {t("recordTitle")}
          </h2>
        </div>
      </div>
      <RecordBody welcome={welcome} />
    </section>
  );
}

function RecordBody({ welcome }: { welcome: Completion["welcome"] }) {
  const t = useTranslations("iaProfile.welcome");
  const row = "border-t border-border-subtle px-6 py-4";
  if (welcome.isLoading) {
    return (
      <p role="status" className={`${row} type-body text-text-secondary`}>
        {t("loading")}
      </p>
    );
  }
  if (welcome.missing) {
    return (
      <p className={`${row} type-body text-text-secondary`}>{t("missing")}</p>
    );
  }
  if (welcome.error) {
    return (
      <div
        role="alert"
        className={`${row} flex flex-wrap items-center justify-between gap-3 type-body text-status-error-text`}
      >
        <p>{t("loadError")}</p>
        <Button
          variant={ButtonVariant.Ghost}
          size={ButtonSize.Small}
          disabled={welcome.isFetching}
          onClick={welcome.retry}
        >
          {t("retry")}
        </Button>
      </div>
    );
  }
  if (!welcome.facts) return null;
  return (
    <dl>
      {welcome.facts.map((fact) => (
        <div
          key={fact.key}
          className={`${row} flex flex-wrap items-center justify-between gap-x-6 gap-y-1`}
        >
          <dt className="type-body text-text-secondary">
            {t(`facts.${fact.key}`)}
          </dt>
          <dd className="min-w-0 break-words type-label text-text-primary">
            {fact.value ?? t("unknown")}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** The optional photo beside the "Hoş geldin" heading, with its upload / change control on the avatar's corner. */
function PhotoPicker({ photo }: { photo: Completion["photo"] }) {
  const t = useTranslations("iaProfile.photo");
  const action = photo.isUploading
    ? t("uploading")
    : photo.url
      ? t("replace")
      : t("upload");
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative">
        <PhotoAvatar
          initials={photo.initials}
          photoUrl={photo.url}
          label={t("current")}
          colors="bg-brand-odtu-bg text-brand-odtu-strong"
          className={`size-[72px] type-h3 ${
            photo.url ? "" : "border border-dashed border-border-default"
          }`}
        />
        <label
          title={action}
          className={`absolute -right-1 -bottom-1 grid size-8 cursor-pointer place-items-center rounded-full border-2 border-background-surface bg-action-primary-bg text-text-inverse has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-border-selected ${
            photo.isUploading ? "pointer-events-none opacity-60" : ""
          }`}
        >
          <input
            type="file"
            accept={PROFILE_PHOTO_TYPES.join(",")}
            aria-label={action}
            aria-describedby="completion-photo-note completion-photo-privacy"
            className="sr-only"
            disabled={photo.isUploading}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) photo.upload(file);
              event.target.value = "";
            }}
          />
          {photo.url ? (
            <Pencil aria-hidden className="size-4" />
          ) : (
            <Camera aria-hidden className="size-4" />
          )}
        </label>
      </div>
      <p
        id="completion-photo-note"
        className="max-w-[120px] text-center type-caption text-text-muted"
      >
        {t("note", { size: photo.maxSize })}
      </p>
    </div>
  );
}
