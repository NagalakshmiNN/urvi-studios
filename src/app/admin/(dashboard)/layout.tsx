import Link from "next/link";
import Image from "next/image";
import { getAdminSession, clearAdminSession } from "@/lib/auth";
import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { BUILD_STAMP } from "@/lib/build-stamp";

const NAV = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/stock", label: "Stock" },
  { href: "/admin/stock/grid", label: "Stock Grid" },
  { href: "/admin/purchases", label: "Purchases" },
  { href: "/admin/pricing", label: "Pricing" },
  { href: "/admin/reels", label: "Reel Maker", hard: true },
  { href: "/admin/vendors", label: "Vendors" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/money", label: "Money Map" },
  { href: "/admin/money/overview", label: "Money Overview" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/coupons", label: "Coupons" },
  { href: "/admin/festivals", label: "Festivals" },
  { href: "/admin/mascots", label: "Mascots" },
  { href: "/admin/messages", label: "Messages" },
  { href: "/admin/reviews", label: "Reviews" },
  { href: "/admin/analytics", label: "Analytics" },
  { href: "/admin/data-export", label: "Data Export" },
  { href: "/admin/toggles", label: "Feature Toggles" },
  { href: "/admin/settings", label: "Settings" },
];

async function adminLogout() {
  "use server";
  await clearAdminSession();
  redirect("/admin/login");
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const adminId = await getAdminSession();
  // Login page has its own layout (no sidebar); proxy.ts already redirects
  // unauthenticated visits to /admin/login before this ever renders, but the
  // guard stays here too so this layout is safe if ever reached directly.
  if (!adminId) redirect("/admin/login");

  const admin = await db.query.adminUsers.findFirst({ where: eq(schema.adminUsers.id, adminId) });

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="brand" style={{ fontFamily: "var(--font-display)", fontSize: 20 }}>
          <Image src="/brand/logo-mark.png" alt="" width={27} height={24} style={{ objectFit: "contain" }} />
          URVI <span style={{ opacity: 0.6, fontSize: 13 }}>Admin</span>
        </div>
        <nav>
          {NAV.map((item) =>
            "hard" in item ? (
              // A full page load, so the browser takes this page's own security policy
              // (the one that lets the cutout engine run) instead of keeping the previous page's.
              <a key={item.href} href={item.href}>{item.label}</a>
            ) : (
              <Link key={item.href} href={item.href}>{item.label}</Link>
            ),
          )}
        </nav>
        <form action={adminLogout} style={{ marginTop: 24 }}>
          <button type="submit" style={{ background: "none", border: "none", color: "rgba(247,240,228,0.6)", fontSize: 12.5, cursor: "pointer", padding: "10px 12px" }}>
            Logout {admin ? `(${admin.name})` : ""}
          </button>
        </form>
        {/* So "is my deploy live?" is answered by looking, not by hunting for
            a feature that was added and wondering whether it is missing or
            the build is old. */}
        <p style={{ marginTop: 14, padding: "0 12px", fontSize: 11, color: "rgba(247,240,228,0.35)", lineHeight: 1.6 }}>
          {BUILD_STAMP}
        </p>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  );
}
