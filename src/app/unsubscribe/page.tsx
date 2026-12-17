import type { Metadata } from "next";

import { MailUnsubscribeView } from "@/components/auth/mail-unsubscribe-view";

// The token is in this page's address: no Referer carries it to another site, and no search engine keeps it.
export const metadata: Metadata = {
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  return (
    <MailUnsubscribeView token={typeof token === "string" ? token : null} />
  );
}
