import { getTranslations } from "next-intl/server";

import { IskurHoursView } from "@/components/iskur/hours-view";

export async function generateMetadata() {
  const t = await getTranslations("iskurHours");
  return { title: t("title") };
}

export default function StudentHoursPage() {
  return <IskurHoursView />;
}
