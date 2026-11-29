import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { getAdminSession } from "@/lib/auth";

/**
 * POST /api/admin/seed-festivals
 *
 * One-time seed: inserts pre-built festival events for the annual calendar.
 * All events start as isActive: false — the admin toggles them on when the
 * season arrives. Skips any event whose slug already exists.
 *
 * Protected: requires admin session.
 * DELETE THIS ROUTE after seeding.
 */

const FESTIVALS = [
  {
    slug: "sankranti-2027",
    name: "Makar Sankranti",
    tagline: "Celebrate the harvest season",
    startsAt: new Date("2027-01-13T00:00:00+05:30"),
    endsAt: new Date("2027-01-16T23:59:59+05:30"),
    theme: "sankranti",
    bannerText: "Happy Sankranti!",
    bannerSub: "Festive styles for the kite season",
    animation: "sankranti",
    badgeText: "FESTIVE",
    isActive: false,
    showMascot: true,
    mascotMessage: "Happy Sankranti! Fly high with our festive collection 🪁",
  },
  {
    slug: "ugadi-2027",
    name: "Ugadi",
    tagline: "New Year, new beginnings",
    startsAt: new Date("2027-03-28T00:00:00+05:30"),
    endsAt: new Date("2027-04-01T23:59:59+05:30"),
    theme: "ugadi",
    bannerText: "Happy Ugadi!",
    bannerSub: "Welcome the new year in style",
    animation: "ugadi",
    badgeText: "NEW YEAR",
    isActive: false,
    showMascot: true,
    mascotMessage: "Ugadi Habbada Shubhashayagalu! 🌸",
  },
  {
    slug: "navratri-2027",
    name: "Navratri",
    tagline: "Nine nights of celebration",
    startsAt: new Date("2027-10-07T00:00:00+05:30"),
    endsAt: new Date("2027-10-16T23:59:59+05:30"),
    theme: "navratri",
    bannerText: "Happy Navratri!",
    bannerSub: "Dress up for the nine divine nights",
    animation: "navratri",
    badgeText: "NAVRATRI",
    isActive: false,
    showMascot: true,
    mascotMessage: "Garba nights are here! Explore our Navratri collection 💃",
  },
  {
    slug: "diwali-2027",
    name: "Diwali",
    tagline: "Festival of lights",
    startsAt: new Date("2027-10-20T00:00:00+05:30"),
    endsAt: new Date("2027-10-26T23:59:59+05:30"),
    theme: "diwali",
    bannerText: "Happy Diwali!",
    bannerSub: "Light up your wardrobe this festive season",
    animation: "diwali",
    badgeText: "DIWALI",
    isActive: false,
    showMascot: true,
    mascotMessage: "Diwali sparkle! ✨ Shop our festive favourites",
  },
  {
    slug: "christmas-2026",
    name: "Christmas",
    tagline: "Season of joy",
    startsAt: new Date("2026-12-22T00:00:00+05:30"),
    endsAt: new Date("2026-12-26T23:59:59+05:30"),
    theme: "christmas",
    bannerText: "Merry Christmas!",
    bannerSub: "Cozy styles for the holiday season",
    animation: "christmas",
    badgeText: "CHRISTMAS",
    isActive: false,
    showMascot: true,
    mascotMessage: "Merry Christmas! 🎄 Warm wishes and warm outfits",
  },
];

export async function POST() {
  try {
    const adminId = await getAdminSession();
    if (!adminId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const results: { slug: string; status: string }[] = [];

    for (const fest of FESTIVALS) {
      // Check if slug already exists
      const existing = await db.query.festivalEvents.findFirst({
        where: (e, { eq }) => eq(e.slug, fest.slug),
      });

      if (existing) {
        results.push({ slug: fest.slug, status: "skipped (already exists)" });
        continue;
      }

      await db.insert(schema.festivalEvents).values(fest);
      results.push({ slug: fest.slug, status: "created" });
    }

    return NextResponse.json({
      ok: true,
      message: `Seeded ${results.filter((r) => r.status === "created").length} festival events`,
      results,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
