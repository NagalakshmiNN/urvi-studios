"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useRef, useTransition } from "react";

export default function ProductSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentQ = searchParams.get("q") ?? "";

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    if (timerRef.current) clearTimeout(timerRef.current);

    timerRef.current = setTimeout(() => {
      startTransition(() => {
        const params = new URLSearchParams(searchParams.toString());
        if (value.trim()) {
          params.set("q", value.trim());
        } else {
          params.delete("q");
        }
        const qs = params.toString();
        router.replace(`${pathname}${qs ? "?" + qs : ""}`, { scroll: false });
      });
    }, 300);
  }

  function handleClear() {
    const input = document.getElementById("product-search") as HTMLInputElement | null;
    if (input) input.value = "";
    if (timerRef.current) clearTimeout(timerRef.current);
    startTransition(() => {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("q");
      const qs = params.toString();
      router.replace(`${pathname}${qs ? "?" + qs : ""}`, { scroll: false });
    });
  }

  return (
    <div
      style={{
        position: "relative",
        maxWidth: 420,
        margin: "0 auto 20px",
      }}
    >
      {/* Search icon */}
      <svg
        style={{
          position: "absolute",
          left: 14,
          top: "50%",
          transform: "translateY(-50%)",
          color: "var(--sage, #6A7444)",
          pointerEvents: "none",
          opacity: 0.65,
        }}
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>

      <input
        id="product-search"
        type="text"
        defaultValue={currentQ}
        onChange={handleChange}
        placeholder="Search by outfit name..."
        autoComplete="off"
        style={{
          width: "100%",
          padding: "11px 40px 11px 42px",
          border: "1px solid var(--line, #e0dace)",
          borderRadius: 24,
          fontSize: "13.5px",
          fontFamily: "inherit",
          color: "var(--earth, #51462F)",
          background: "transparent",
          outline: "none",
          boxSizing: "border-box",
          opacity: isPending ? 0.7 : 1,
          transition: "opacity 0.15s",
        }}
      />

      {/* Clear button — visible only when there's text */}
      {currentQ && (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Clear search"
          style={{
            position: "absolute",
            right: 12,
            top: "50%",
            transform: "translateY(-50%)",
            background: "none",
            border: "none",
            color: "var(--sage, #6A7444)",
            cursor: "pointer",
            fontSize: 18,
            padding: 4,
            lineHeight: 1,
          }}
        >
          ×
        </button>
      )}
    </div>
  );
}
