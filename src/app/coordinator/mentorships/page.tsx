import { CoordinatorMentorshipsTabs } from "@/components/coordinator/mentorships-tabs";

export default async function CoordinatorMentorshipsPage({
  searchParams,
}: {
  searchParams: Promise<{ mentorship?: string }>;
}) {
  const { mentorship } = await searchParams;
  return <CoordinatorMentorshipsTabs initialSelectedId={mentorship ?? null} />;
}
