import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/auth";
import { db, schema } from "@/db";
import { getBoolSetting, setSiteSetting } from "@/lib/site-settings";
import { getMascotSettings } from "@/app/actions/mascot";
import { desc } from "drizzle-orm";
import FeatureToggleCard from "./FeatureToggleCard";

export const dynamic = "force-dynamic";

/* ── Server actions ── */

async function toggleBetaBanner(enabled: boolean) {
  "use server";
  const adminId = await getAdminSession();
  if (!adminId) throw new Error("Not authenticated");
  await setSiteSetting("beta_banner_enabled", String(enabled));
  revalidatePath("/admin/toggles");
  revalidatePath("/");
}

async function toggleLowStockLabel(enabled: boolean) {
  "use server";
  const adminId = await getAdminSession();
  if (!adminId) throw new Error("Not authenticated");
  await setSiteSetting("show_low_stock_label", String(enabled));
  revalidatePath("/admin/toggles");
}

async function toggleMascots(enabled: boolean) {
  "use server";
  const adminId = await getAdminSession();
  if (!adminId) throw new Error("Not authenticated");
  await setSiteSetting("mascot_enabled", String(enabled));
  revalidatePath("/admin/toggles");
  revalidatePath("/");
}

async function toggleFestival(id: string, enabled: boolean) {
  "use server";
  const adminId = await getAdminSession();
  if (!adminId) throw new Error("Not authenticated");
  const { eq } = await import("drizzle-orm");
  await db
    .update(schema.festivalEvents)
    .set({ isActive: enabled })
    .where(eq(schema.festivalEvents.id, id));
  revalidatePath("/admin/toggles");
  revalidatePath("/admin/festivals");
  revalidatePath("/");
}

/* ── Page ── */

export default async function FeatureTogglesPage() {
  const adminId = await getAdminSession();
  if (!adminId) redirect("/admin/login");

  // Fetch all toggle states in parallel
  const [betaBannerEnabled, lowStockEnabled, mascotSettings, festivalEvents] = await Promise.all([
    getBoolSetting("beta_banner_enabled"),
    getBoolSetting("show_low_stock_label"),
    getMascotSettings(),
    db.query.festivalEvents
      .findMany({ orderBy: [desc(schema.festivalEvents.startsAt)] })
      .catch(() => []),
  ]);

  const now = new Date();

  function festivalStatus(e: typeof festivalEvents[number]) {
    if (!e.isActive) return { label: "Off", style: "off" as const };
    if (now < e.startsAt) return { label: "Upcoming", style: "upcoming" as const };
    if (now > e.endsAt) return { label: "Ended", style: "ended" as const };
    return { label: "LIVE", style: "live" as const };
  }

  const animationEmojis: Record<string, string> = {
    diwali: "🪔",
    sankranti: "🪁",
    christmas: "🎄",
    navratri: "💃",
    ugadi: "🌸",
  };

  return (
    <>
      <div className="admin-header">
        <h1>Feature Toggles</h1>
      </div>
      <p style={{ fontSize: 13, color: "var(--sage)", marginBottom: 24, maxWidth: 560, lineHeight: 1.7 }}>
        Turn site-wide features on or off from one place. Changes take effect immediately.
      </p>

      {/* ── Storefront ── */}
      <div
        style={{
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "var(--sage, #6A7444)",
          marginBottom: 12,
          paddingBottom: 6,
          borderBottom: "1px solid var(--line, #e0dace)",
          maxWidth: 560,
        }}
      >
        Storefront
      </div>

      {/* Festival Animations */}
      <div className="admin-card" style={{ padding: "18px 20px", maxWidth: 560, marginBottom: 10 }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              background: "#fdf3e3",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 18,
              flexShrink: 0,
            }}
          >
            🎪
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: 14.5, fontWeight: 600, color: "var(--earth, #51462F)" }}>
                  Festival Animations
                </div>
                <div style={{ fontSize: 12.5, color: "var(--sage, #6A7444)", marginTop: 3, lineHeight: 1.5 }}>
                  Fireworks, kites, lanterns and other festive animations on the homepage
                </div>
              </div>
            </div>

            {/* Individual festival events */}
            {festivalEvents.length === 0 ? (
              <p style={{ fontSize: 12.5, color: "#aaa", marginTop: 12, fontStyle: "italic" }}>
                No festival events yet.{" "}
                <a href="/admin/festivals/new" style={{ color: "var(--gold, #A98238)", fontWeight: 600 }}>
                  Create one →
                </a>
              </p>
            ) : (
              <div style={{ marginTop: 12 }}>
                {festivalEvents.map((e) => {
                  const s = festivalStatus(e);
                  const emoji = animationEmojis[e.animation ?? ""] || "🎉";
                  return (
                    <div
                      key={e.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "10px 14px",
                        background: "var(--sand, #EFE4D0)",
                        borderRadius: 6,
                        marginBottom: 6,
                        gap: 10,
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 500, color: "var(--earth)" }}>
                          {emoji} {e.name}
                        </div>
                        <div style={{ fontSize: 11.5, color: "var(--sage)" }}>
                          {e.startsAt.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                          {" – "}
                          {e.endsAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                          {" · "}
                          {e.animation || "none"}
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: "2px 8px",
                            borderRadius: 10,
                            color:
                              s.style === "live"
                                ? "#4a7c3f"
                                : s.style === "upcoming"
                                ? "#2176ad"
                                : "#999",
                            background:
                              s.style === "live"
                                ? "#e8f5e3"
                                : s.style === "upcoming"
                                ? "#e3f0f8"
                                : "#f0ece6",
                          }}
                        >
                          {s.style === "live" ? "● " : ""}
                          {s.label}
                        </span>
                        <FeatureToggleCard
                          id={e.id}
                          initialEnabled={e.isActive}
                          toggleAction={toggleFestival}
                          kind="festival"
                        />
                      </div>
                    </div>
                  );
                })}
                <a
                  href="/admin/festivals"
                  style={{ fontSize: 12, color: "var(--gold, #A98238)", fontWeight: 600, textDecoration: "none" }}
                >
                  Manage events →
                </a>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Walking Mascots + Bot */}
      <div className="admin-card" style={{ padding: "18px 20px", maxWidth: 560, marginBottom: 10 }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              background: "#f0ece6",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 18,
              flexShrink: 0,
            }}
          >
            🧍‍♀️
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: 14.5, fontWeight: 600, color: "var(--earth, #51462F)" }}>
                  Walking Mascots &amp; Urvi Bot
                </div>
                <div style={{ fontSize: 12.5, color: "var(--sage, #6A7444)", marginTop: 3, lineHeight: 1.5 }}>
                  Nikhila &amp; Shristi walk across pages with speech bubbles, then the chat widget appears
                </div>
              </div>
              <FeatureToggleCard
                initialEnabled={mascotSettings.enabled}
                toggleAction={toggleMascots}
                kind="simple"
              />
            </div>
            <div style={{ marginTop: 8 }}>
              <a
                href="/admin/mascots"
                style={{ fontSize: 12, color: "var(--gold, #A98238)", fontWeight: 600, textDecoration: "none" }}
              >
                Edit mascots →
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Low-Stock Labels */}
      <div className="admin-card" style={{ padding: "18px 20px", maxWidth: 560, marginBottom: 10 }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              background: "#fce4e1",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 18,
              flexShrink: 0,
            }}
          >
            🏷️
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: 14.5, fontWeight: 600, color: "var(--earth, #51462F)" }}>
                  Low-Stock Labels
                </div>
                <div style={{ fontSize: 12.5, color: "var(--sage, #6A7444)", marginTop: 3, lineHeight: 1.5 }}>
                  &ldquo;Only X left in size Y &mdash; order soon&rdquo; on product pages when stock is 5 or fewer
                </div>
              </div>
              <FeatureToggleCard
                initialEnabled={lowStockEnabled}
                toggleAction={toggleLowStockLabel}
                kind="simple"
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── Site-wide ── */}
      <div
        style={{
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "var(--sage, #6A7444)",
          marginTop: 28,
          marginBottom: 12,
          paddingBottom: 6,
          borderBottom: "1px solid var(--line, #e0dace)",
          maxWidth: 560,
        }}
      >
        Site-wide
      </div>

      {/* Beta Banner */}
      <div className="admin-card" style={{ padding: "18px 20px", maxWidth: 560, marginBottom: 10 }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              background: "#e8e3f5",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 18,
              flexShrink: 0,
            }}
          >
            🔔
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: 14.5, fontWeight: 600, color: "var(--earth, #51462F)" }}>
                  Beta Banner
                </div>
                <div style={{ fontSize: 12.5, color: "var(--sage, #6A7444)", marginTop: 3, lineHeight: 1.5 }}>
                  Small &ldquo;This site is in beta&rdquo; notice at the bottom of every page
                </div>
              </div>
              <FeatureToggleCard
                initialEnabled={betaBannerEnabled}
                toggleAction={toggleBetaBanner}
                kind="simple"
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
