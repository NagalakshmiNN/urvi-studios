"use client";

import { useTransition } from "react";

type Props =
  | {
      kind: "simple";
      initialEnabled: boolean;
      toggleAction: (enabled: boolean) => Promise<void>;
      id?: never;
    }
  | {
      kind: "festival";
      initialEnabled: boolean;
      toggleAction: (id: string, enabled: boolean) => Promise<void>;
      id: string;
    };

export default function FeatureToggleCard({ kind, initialEnabled, toggleAction, id }: Props) {
  const [isPending, startTransition] = useTransition();

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const checked = e.target.checked;
    startTransition(async () => {
      try {
        if (kind === "festival" && id) {
          await (toggleAction as (id: string, enabled: boolean) => Promise<void>)(id, checked);
        } else {
          await (toggleAction as (enabled: boolean) => Promise<void>)(checked);
        }
      } catch (err) {
        console.error("Toggle failed:", err);
        // Revert the checkbox visually
        e.target.checked = !checked;
      }
    });
  }

  return (
    <label
      style={{
        position: "relative",
        display: "inline-block",
        width: 44,
        height: 24,
        flexShrink: 0,
        opacity: isPending ? 0.5 : 1,
        cursor: isPending ? "wait" : "pointer",
        transition: "opacity 0.15s",
      }}
    >
      <input
        type="checkbox"
        defaultChecked={initialEnabled}
        onChange={handleChange}
        disabled={isPending}
        style={{ opacity: 0, width: 0, height: 0, position: "absolute" }}
      />
      <span
        style={{
          position: "absolute",
          cursor: isPending ? "wait" : "pointer",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: initialEnabled ? "var(--olive, #3F4827)" : "#ccc",
          borderRadius: 12,
          transition: "background 0.2s",
        }}
        className="toggle-slider"
      />
      <span
        style={{
          position: "absolute",
          height: 20,
          width: 20,
          left: initialEnabled ? 22 : 2,
          bottom: 2,
          background: "white",
          borderRadius: "50%",
          transition: "left 0.2s",
          boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
        }}
      />
      <style>{`
        label:has(input:checked) .toggle-slider { background: var(--olive, #3F4827) !important; }
        label:has(input:not(:checked)) .toggle-slider { background: #ccc !important; }
        label:has(input:checked) > span:last-of-type { left: 22px !important; }
        label:has(input:not(:checked)) > span:last-of-type { left: 2px !important; }
      `}</style>
    </label>
  );
}
