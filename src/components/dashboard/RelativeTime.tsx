"use client";

import { useEffect, useState } from "react";
import { formatAbsolute, formatRelative } from "./relative-time";

/**
 * "Edited 5 min ago", refreshed every minute while the page is open.
 * Server and browser clocks can differ by a few seconds, so hydration
 * warnings on this one element are expected and suppressed.
 */
export function RelativeTime({ iso, prefix = "Edited" }: { iso: string; prefix?: string }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  return (
    <time dateTime={iso} title={formatAbsolute(iso)} suppressHydrationWarning>
      {`${prefix} ${formatRelative(iso, now)}`}
    </time>
  );
}
