import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

/**
 * A text button that saves a file (see `useFileDownload`). While its file is on the way it shows a spinner and says
 * so; every button of the same list is off until then, because the hook saves one file at a time. `aria-disabled`
 * rather than `disabled`, so the button that was pressed keeps the keyboard focus.
 */
export function FileDownloadButton({
  fileKey,
  busyKey,
  onDownload,
  label,
  className = "",
  children,
}: {
  fileKey: string;
  /** The file on its way, `null` when none is. */
  busyKey: string | null;
  onDownload: () => void;
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  const t = useTranslations("common");
  const busy = busyKey === fileKey;
  const off = busyKey !== null;
  return (
    <>
      <button
        type="button"
        aria-label={label}
        aria-busy={busy}
        aria-disabled={off}
        onClick={() => {
          if (!off) onDownload();
        }}
        className={`${className} aria-disabled:cursor-not-allowed aria-disabled:no-underline aria-disabled:opacity-60`}
      >
        {busy ? (
          <Loader2
            aria-hidden
            className="mr-1 inline size-4 animate-spin motion-reduce:animate-none"
          />
        ) : null}
        {children}
      </button>
      <span role="status" className="sr-only">
        {busy ? t("downloading") : null}
      </span>
    </>
  );
}
