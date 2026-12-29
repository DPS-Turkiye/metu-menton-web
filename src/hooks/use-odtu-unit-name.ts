import { useLocale } from "next-intl";

import { odtuUnitName } from "@/lib/odtu-departments";

/** Reads a stored ODTÜ department or faculty name in the page's language. */
export function useOdtuUnitName() {
  const locale = useLocale();
  return <T extends string | null>(name: T) => odtuUnitName(name, locale);
}
