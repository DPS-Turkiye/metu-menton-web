import { CoordinatorMentorshipsTabs } from "@/components/coordinator/mentorships-tabs";

export default async function CoordinatorMentorshipsPage({
  searchParams,
}: {
  searchParams: Promise<{
    mentorship?: string;
    tab?: string;
    filter?: string;
    program?: string;
  }>;
}) {
  const { mentorship, tab, filter, program } = await searchParams;
  return (
    // The menu's link to this page only changes the address, so the key starts the list again with what it says.
    <CoordinatorMentorshipsTabs
      key={`${filter ?? ""}/${program ?? ""}`}
      initialSelectedId={mentorship ?? null}
      tabParam={tab ?? null}
      filterParam={filter ?? null}
      programParam={program ?? null}
    />
  );
}
