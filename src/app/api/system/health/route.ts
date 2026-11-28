// Comprehensive health check endpoint.
//
// Returns a structured JSON report covering every subsystem the site depends
// on: page reachability, database, environment variables, Telegram, Razorpay,
// email, SSL, SEO assets, latest deploy, and row-count trends.
//
// Protected by REPORT_TOKEN (same token the stock-report uses) so it can be
// called from the scheduled health-check function without an admin session.
// An admin session also grants access, so the admin can trigger it by hand.

import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { sql, count } from "drizzle-orm";
import { db, schema } from "@/db";
import { getAdminSession } from "@/lib/auth";
import { SITE } from "@/lib/site-config";
import { telegramConfigured } from "@/lib/telegram";
import { mailConfigured } from "@/lib/mailer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// ---------------------------------------------------------------- Auth

function tokenMatches(given: string, expected: string): boolean {
  const a = Buffer.from(given, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

async function authorised(request: NextRequest): Promise<boolean> {
  const headerToken = request.headers.get("x-report-token");
  const expected = process.env.REPORT_TOKEN;
  if (headerToken && expected && tokenMatches(headerToken, expected)) return true;
  const session = await getAdminSession().catch(() => null);
  return session !== null;
}

// ---------------------------------------------------------------- Check types

type Status = "ok" | "warn" | "fail";

interface Check {
  name: string;
  category: string;
  status: Status;
  detail: string;
  ms?: number;
}

// ---------------------------------------------------------------- Individual checks

async function checkPages(base: string): Promise<Check[]> {
  const pages = [
    { name: "Homepage", path: "/" },
    { name: "Shop", path: "/shop" },
    { name: "About", path: "/about" },
    { name: "Contact", path: "/contact" },
    { name: "Terms", path: "/terms" },
    { name: "Admin login", path: "/admin/login" },
  ];

  // Pick a random active product for the product page check
  let productSlug: string | null = null;
  try {
    const [row] = await db
      .select({ slug: schema.products.slug })
      .from(schema.products)
      .where(sql`${schema.products.isActive} = true`)
      .orderBy(sql`random()`)
      .limit(1);
    if (row) productSlug = row.slug;
  } catch { /* skip product page check if DB fails */ }

  if (productSlug) {
    pages.push({ name: "Product page", path: `/product/${productSlug}` });
  }

  const results: Check[] = [];

  for (const page of pages) {
    const start = Date.now();
    try {
      const res = await fetch(`${base}${page.path}`, {
        redirect: "follow",
        signal: AbortSignal.timeout(10_000),
      });
      const ms = Date.now() - start;
      const status: Status = res.ok ? (ms > 3000 ? "warn" : "ok") : "fail";
      results.push({
        name: page.name,
        category: "Pages",
        status,
        detail: `${res.status} ${res.statusText} · ${ms}ms`,
        ms,
      });
    } catch (err) {
      results.push({
        name: page.name,
        category: "Pages",
        status: "fail",
        detail: err instanceof Error ? err.message : "Failed",
        ms: Date.now() - start,
      });
    }
  }

  return results;
}

async function checkDatabase(): Promise<Check[]> {
  const results: Check[] = [];

  // Connection
  const dbStart = Date.now();
  try {
    await db.execute(sql`SELECT 1`);
    results.push({
      name: "DB connection",
      category: "Database",
      status: "ok",
      detail: `Connected · ${Date.now() - dbStart}ms`,
      ms: Date.now() - dbStart,
    });
  } catch (err) {
    results.push({
      name: "DB connection",
      category: "Database",
      status: "fail",
      detail: err instanceof Error ? err.message : "Connection failed",
      ms: Date.now() - dbStart,
    });
    return results; // No point checking tables if DB is down
  }

  // Row counts
  try {
    const [prodCount] = await db.select({ n: count() }).from(schema.products);
    const [catCount] = await db.select({ n: count() }).from(schema.categories);
    const [orderCount] = await db.select({ n: count() }).from(schema.orders);
    const [custCount] = await db.select({ n: count() }).from(schema.customers);

    results.push({
      name: "Products",
      category: "Database",
      status: prodCount.n > 0 ? "ok" : "warn",
      detail: `${prodCount.n} products`,
    });
    results.push({
      name: "Categories",
      category: "Database",
      status: catCount.n > 0 ? "ok" : "warn",
      detail: `${catCount.n} categories`,
    });
    results.push({
      name: "Orders",
      category: "Database",
      status: "ok",
      detail: `${orderCount.n} orders`,
    });
    results.push({
      name: "Customers",
      category: "Database",
      status: "ok",
      detail: `${custCount.n} registered customers`,
    });
  } catch (err) {
    results.push({
      name: "Row counts",
      category: "Database",
      status: "fail",
      detail: err instanceof Error ? err.message : "Query failed",
    });
  }

  // Latest order
  try {
    const [latest] = await db
      .select({
        orderNumber: schema.orders.orderNumber,
        createdAt: schema.orders.createdAt,
      })
      .from(schema.orders)
      .orderBy(sql`${schema.orders.createdAt} DESC`)
      .limit(1);
    if (latest) {
      const age = Date.now() - new Date(latest.createdAt).getTime();
      const daysAgo = Math.floor(age / 86_400_000);
      results.push({
        name: "Latest order",
        category: "Database",
        status: daysAgo > 7 ? "warn" : "ok",
        detail: `${latest.orderNumber} · ${daysAgo === 0 ? "today" : `${daysAgo}d ago`}`,
      });
    }
  } catch { /* non-critical */ }

  return results;
}

function checkEnvVars(): Check[] {
  const required: Array<{ key: string; label: string; critical: boolean }> = [
    { key: "DATABASE_URL", label: "DATABASE_URL", critical: true },
    { key: "TELEGRAM_BOT_TOKEN", label: "TELEGRAM_BOT_TOKEN", critical: true },
    { key: "TELEGRAM_CHAT_ID", label: "TELEGRAM_CHAT_ID", critical: true },
    { key: "RAZORPAY_KEY_ID", label: "RAZORPAY_KEY_ID", critical: true },
    { key: "RAZORPAY_KEY_SECRET", label: "RAZORPAY_KEY_SECRET", critical: true },
    { key: "CONTACT_NOTIFY_EMAIL", label: "CONTACT_NOTIFY_EMAIL", critical: false },
    { key: "GMAIL_USER", label: "GMAIL_USER", critical: false },
    { key: "GMAIL_APP_PASSWORD", label: "GMAIL_APP_PASSWORD", critical: false },
    { key: "REPORT_TOKEN", label: "REPORT_TOKEN", critical: false },
    { key: "ADMIN_BOOTSTRAP_EMAIL", label: "ADMIN_BOOTSTRAP_EMAIL", critical: false },
    { key: "GA_MEASUREMENT_SECRET", label: "GA_MEASUREMENT_SECRET", critical: false },
  ];

  return required.map((v) => ({
    name: v.label,
    category: "Env Vars",
    status: process.env[v.key] ? "ok" : v.critical ? "fail" : "warn",
    detail: process.env[v.key] ? "Configured" : "Missing",
  }));
}

async function checkTelegram(): Promise<Check[]> {
  if (!telegramConfigured()) {
    return [{
      name: "Telegram bot",
      category: "Notifications",
      status: "fail",
      detail: "Not configured (token or chat ID missing)",
    }];
  }

  const start = Date.now();
  try {
    const token = process.env.TELEGRAM_BOT_TOKEN!;
    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
      signal: AbortSignal.timeout(5000),
    });
    const ms = Date.now() - start;
    if (res.ok) {
      const data = await res.json();
      return [{
        name: "Telegram bot",
        category: "Notifications",
        status: "ok",
        detail: `@${data.result?.username ?? "bot"} reachable · ${ms}ms`,
        ms,
      }];
    }
    return [{
      name: "Telegram bot",
      category: "Notifications",
      status: "fail",
      detail: `API returned ${res.status}`,
      ms,
    }];
  } catch (err) {
    return [{
      name: "Telegram bot",
      category: "Notifications",
      status: "fail",
      detail: err instanceof Error ? err.message : "Unreachable",
      ms: Date.now() - start,
    }];
  }
}

function checkEmail(): Check[] {
  return [{
    name: "Email (Gmail SMTP)",
    category: "Notifications",
    status: mailConfigured() ? "ok" : "warn",
    detail: mailConfigured() ? "GMAIL_USER + APP_PASSWORD set" : "Not configured",
  }];
}

async function checkRazorpay(): Promise<Check[]> {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    return [{
      name: "Razorpay API",
      category: "Payments",
      status: "fail",
      detail: "Key ID or secret missing",
    }];
  }

  const start = Date.now();
  try {
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const res = await fetch("https://api.razorpay.com/v1/payments?count=1", {
      headers: { Authorization: `Basic ${auth}` },
      signal: AbortSignal.timeout(8000),
    });
    const ms = Date.now() - start;
    return [{
      name: "Razorpay API",
      category: "Payments",
      status: res.ok ? "ok" : "fail",
      detail: res.ok ? `API reachable · ${ms}ms` : `API returned ${res.status}`,
      ms,
    }];
  } catch (err) {
    return [{
      name: "Razorpay API",
      category: "Payments",
      status: "fail",
      detail: err instanceof Error ? err.message : "Unreachable",
      ms: Date.now() - start,
    }];
  }
}

function checkWhatsApp(): Check[] {
  const numbers = SITE.whatsappOrderNumbers;
  return [{
    name: "WhatsApp fallback",
    category: "Payments",
    status: numbers.length > 0 ? "ok" : "warn",
    detail: numbers.length > 0
      ? `${numbers.length} number(s) configured`
      : "No numbers configured",
  }];
}

async function checkSSL(domain: string): Promise<Check[]> {
  // We can't do a raw TLS check from a serverless function, but we can
  // verify the site loads over HTTPS without cert errors
  try {
    const res = await fetch(`https://${domain}/api/version`, {
      signal: AbortSignal.timeout(8000),
    });
    return [{
      name: "SSL certificate",
      category: "Infrastructure",
      status: res.ok ? "ok" : "warn",
      detail: res.ok ? `${domain} HTTPS valid` : `HTTPS returned ${res.status}`,
    }];
  } catch (err) {
    return [{
      name: "SSL certificate",
      category: "Infrastructure",
      status: "fail",
      detail: err instanceof Error ? err.message : "HTTPS check failed",
    }];
  }
}

async function checkSEO(base: string): Promise<Check[]> {
  const assets = [
    { name: "robots.txt", path: "/robots.txt" },
    { name: "sitemap.xml", path: "/sitemap.xml" },
  ];

  const results: Check[] = [];
  for (const asset of assets) {
    try {
      const res = await fetch(`${base}${asset.path}`, {
        signal: AbortSignal.timeout(5000),
      });
      results.push({
        name: asset.name,
        category: "SEO",
        status: res.ok ? "ok" : "fail",
        detail: res.ok ? `${res.status} OK` : `${res.status} ${res.statusText}`,
      });
    } catch {
      results.push({
        name: asset.name,
        category: "SEO",
        status: "fail",
        detail: "Unreachable",
      });
    }
  }

  return results;
}

async function checkProductImages(base: string): Promise<Check[]> {
  // Pick a random active product and check its first image loads
  try {
    const [row] = await db
      .select({
        name: schema.products.name,
        imageId: schema.productImages.id,
        url: schema.productImages.url,
      })
      .from(schema.products)
      .innerJoin(schema.productImages, sql`${schema.productImages.productId} = ${schema.products.id}`)
      .where(sql`${schema.products.isActive} = true`)
      .orderBy(sql`random()`)
      .limit(1);

    if (!row) {
      return [{
        name: "Product images",
        category: "Infrastructure",
        status: "warn",
        detail: "No product images found",
      }];
    }

    const imgUrl = row.url.startsWith("http") ? row.url : `${base}${row.url}`;
    const res = await fetch(imgUrl, {
      method: "HEAD",
      signal: AbortSignal.timeout(8000),
    });

    return [{
      name: "Product images",
      category: "Infrastructure",
      status: res.ok ? "ok" : "fail",
      detail: res.ok
        ? `Sample OK (${row.name})`
        : `Broken image for "${row.name}" — ${res.status}`,
    }];
  } catch (err) {
    return [{
      name: "Product images",
      category: "Infrastructure",
      status: "fail",
      detail: err instanceof Error ? err.message : "Image check failed",
    }];
  }
}

async function checkStockReport(): Promise<Check[]> {
  // Check if the stock report ran in the last 26 hours (allowing 2h grace)
  try {
    const [latest] = await db
      .select({
        ok: schema.reportRuns.ok,
        ranAt: schema.reportRuns.ranAt,
      })
      .from(schema.reportRuns)
      .where(sql`${schema.reportRuns.kind} = 'stock-daily'`)
      .orderBy(sql`${schema.reportRuns.ranAt} DESC`)
      .limit(1);

    if (!latest) {
      return [{
        name: "Stock report",
        category: "Infrastructure",
        status: "warn",
        detail: "Never ran",
      }];
    }

    const age = Date.now() - new Date(latest.ranAt).getTime();
    const hours = Math.floor(age / 3_600_000);

    if (hours > 26) {
      return [{
        name: "Stock report",
        category: "Infrastructure",
        status: "warn",
        detail: `Last run ${hours}h ago — may have stopped`,
      }];
    }

    return [{
      name: "Stock report",
      category: "Infrastructure",
      status: latest.ok ? "ok" : "warn",
      detail: `Last run ${hours}h ago · ${latest.ok ? "ok" : "failed"}`,
    }];
  } catch {
    return [{
      name: "Stock report",
      category: "Infrastructure",
      status: "warn",
      detail: "Could not read report_runs table",
    }];
  }
}

async function checkBuildVersion(base: string): Promise<Check[]> {
  try {
    const res = await fetch(`${base}/api/version`, {
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const data = await res.json();
      return [{
        name: "Build stamp",
        category: "Infrastructure",
        status: "ok",
        detail: data.build ?? "unknown",
      }];
    }
    return [{
      name: "Build stamp",
      category: "Infrastructure",
      status: "warn",
      detail: `Version endpoint returned ${res.status}`,
    }];
  } catch {
    return [{
      name: "Build stamp",
      category: "Infrastructure",
      status: "warn",
      detail: "Could not reach /api/version",
    }];
  }
}

// ---------------------------------------------------------------- Main handler

export async function GET(request: NextRequest) {
  if (!(await authorised(request))) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const base = process.env.URL ?? "https://urvi-studios.netlify.app";
  const domain = "urvistudios.in";

  // Run all checks in parallel where safe
  const [
    pageChecks,
    dbChecks,
    envChecks,
    telegramChecks,
    emailChecks,
    razorpayChecks,
    whatsappChecks,
    sslChecks,
    seoChecks,
    imageChecks,
    stockChecks,
    buildChecks,
  ] = await Promise.all([
    checkPages(base),
    checkDatabase(),
    checkEnvVars(),
    checkTelegram(),
    checkEmail(),
    checkRazorpay(),
    checkWhatsApp(),
    checkSSL(domain),
    checkSEO(base),
    checkProductImages(base),
    checkStockReport(),
    checkBuildVersion(base),
  ]);

  const allChecks = [
    ...pageChecks,
    ...dbChecks,
    ...envChecks,
    ...telegramChecks,
    ...emailChecks,
    ...razorpayChecks,
    ...whatsappChecks,
    ...sslChecks,
    ...seoChecks,
    ...imageChecks,
    ...stockChecks,
    ...buildChecks,
  ];

  const total = allChecks.length;
  const passed = allChecks.filter((c) => c.status === "ok").length;
  const warnings = allChecks.filter((c) => c.status === "warn").length;
  const failures = allChecks.filter((c) => c.status === "fail").length;
  const score = Math.round((passed / total) * 100);

  // Category breakdown
  const categories: Record<string, { total: number; passed: number; pct: number }> = {};
  for (const check of allChecks) {
    if (!categories[check.category]) categories[check.category] = { total: 0, passed: 0, pct: 0 };
    categories[check.category].total++;
    if (check.status === "ok") categories[check.category].passed++;
  }
  for (const cat of Object.values(categories)) {
    cat.pct = Math.round((cat.passed / cat.total) * 100);
  }

  const overall: Status = failures > 0 ? "fail" : warnings > 0 ? "warn" : "ok";

  return NextResponse.json({
    ok: overall === "ok",
    status: overall,
    score,
    total,
    passed,
    warnings,
    failures,
    categories,
    checks: allChecks,
    timestamp: new Date().toISOString(),
  });
}
