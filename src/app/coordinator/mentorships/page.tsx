import { CoordinatorMentorshipsTabs } from "@/components/coordinator/mentorships-tabs";

export default async function CoordinatorMentorshipsPage({
  searchParams,
}: {
  searchParams: Promise<{ mentorship?: string; tab?: string }>;
}) {
  const { mentorship, tab } = await searchParams;
  return (
    <CoordinatorMentorshipsTabs
      initialSelectedId={mentorship ?? null}
      tabParam={tab ?? null}
    />
  );
}
