"use client";
import { buttonClass } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/feedback";

// Generic message only: error details stay in server logs, never in the browser.
export default function ProtectedError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <ErrorState
      title="This page couldn't be loaded"
      action={
        <button type="button" className={buttonClass("secondary")} onClick={() => reset()}>
          Try again
        </button>
      }
    >
      Try again in a moment. If it keeps happening, sign out and back in.
    </ErrorState>
  );
}
