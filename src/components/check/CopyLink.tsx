"use client";

import { useState } from "react";
import { track } from "@/components/Analytics";

/** Copies a check-in link; the label flips to "Copied" at once, before the clipboard answers. */
export function CopyLink({ path, label = "Copy link" }: { path: string; label?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <button
      type="button"
      className="btn btn-quiet btn-sm"
      onClick={() => {
        setState("copied");
        track("stall_check_copy", {});
        navigator.clipboard?.writeText(`${window.location.origin}${path}`).catch((e) => {
          console.warn("[check] copy failed", e);
          setState("failed");
        });
      }}
    >
      {state === "copied" ? "Copied" : state === "failed" ? "Copy failed: bookmark the page" : label}
    </button>
  );
}
