// Nightly health check — runs at midnight IST (18:30 UTC).
//
// Calls the app's /api/system/health endpoint, then sends
// a condensed Telegram alert and a detailed HTML email report.

import type { Config } from "@netlify/functions";

interface Check {
  name: string;
  category: string;
  status: "ok" | "warn" | "fail";
  detail: string;
  ms?: number;
}

interface HealthReport {
  ok: boolean;
  status: "ok" | "warn" | "fail";
  score: number;
  total: number;
  passed: number;
  warnings: number;
  failures: number;
  categories: Record<string, { total: number; passed: number; pct: number }>;
  checks: Check[];
  timestamp: string;
}

// ---------------------------------------------------------------- Formatters

function statusEmoji(s: string) {
  if (s === "ok") return "✅";
  if (s === "warn") return "⚠️";
  return "❌";
}

function buildTelegramMessage(r: HealthReport, siteUrl: string): string {
  const headline = r.ok
    ? `✅ *URVI Studios — All systems healthy* (${r.score}%)`
    : `🚨 *URVI Studios — Health check ${r.status === "fail" ? "FAILED" : "has warnings"}* (${r.score}%)`;

  const lines = [headline, ""];

  // Category summary
  for (const [cat, info] of Object.entries(r.categories)) {
    const icon = info.pct === 100 ? "✅" : info.pct >= 70 ? "⚠️" : "❌";
    lines.push(`${icon} *${cat}*: ${info.passed}/${info.total} (${info.pct}%)`);
  }

  // List failures and warnings
  const problems = r.checks.filter((c) => c.status !== "ok");
  if (problems.length > 0) {
    lines.push("", "*Issues:*");
    for (const p of problems) {
      lines.push(`${statusEmoji(p.status)} ${p.name}: ${p.detail}`);
    }
  }

  lines.push("", `🕐 ${new Date(r.timestamp).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`);
  lines.push(`🔗 [View dashboard](${siteUrl}/admin) | [Full report](${siteUrl}/api/system/health)`);

  return lines.join("\n");
}

function buildEmailHtml(r: HealthReport, siteUrl: string): string {
  const scoreColor = r.score >= 90 ? "#3F4827" : r.score >= 70 ? "#A98238" : "#c0392b";
  const now = new Date(r.timestamp).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });

  // Category bars
  const catBars = Object.entries(r.categories)
    .map(([cat, info]) => {
      const barColor = info.pct === 100 ? "#3F4827" : info.pct >= 70 ? "#A98238" : "#c0392b";
      return `
        <tr>
          <td style="padding:6px 12px;font-weight:600;color:#333">${cat}</td>
          <td style="padding:6px 12px;width:60%">
            <div style="background:#eee;border-radius:8px;overflow:hidden;height:20px">
              <div style="background:${barColor};height:100%;width:${info.pct}%;border-radius:8px;min-width:${info.pct > 0 ? "20px" : "0"}"></div>
            </div>
          </td>
          <td style="padding:6px 12px;text-align:right;font-weight:600;color:${barColor}">${info.pct}%</td>
        </tr>`;
    })
    .join("");

  // Detail table rows
  const detailRows = r.checks
    .map((c) => {
      const badge =
        c.status === "ok"
          ? '<span style="background:#3F4827;color:#fff;padding:2px 8px;border-radius:4px;font-size:12px">OK</span>'
          : c.status === "warn"
            ? '<span style="background:#A98238;color:#fff;padding:2px 8px;border-radius:4px;font-size:12px">WARN</span>'
            : '<span style="background:#c0392b;color:#fff;padding:2px 8px;border-radius:4px;font-size:12px">FAIL</span>';
      const msCell = c.ms != null ? `${c.ms}ms` : "—";
      return `
        <tr style="border-bottom:1px solid #f0f0f0">
          <td style="padding:8px 12px">${badge}</td>
          <td style="padding:8px 12px;font-weight:500">${c.name}</td>
          <td style="padding:8px 12px;color:#666">${c.category}</td>
          <td style="padding:8px 12px;color:#666">${c.detail}</td>
          <td style="padding:8px 12px;text-align:right;color:#999">${msCell}</td>
        </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#f4f1eb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">
  <div style="max-width:640px;margin:0 auto;padding:24px">

    <!-- Header -->
    <div style="text-align:center;padding:24px 0">
      <h1 style="margin:0;color:#3F4827;font-size:20px">URVI Studios</h1>
      <p style="margin:4px 0 0;color:#A98238;font-size:13px;letter-spacing:2px">NIGHTLY HEALTH CHECK</p>
    </div>

    <!-- Score ring -->
    <div style="text-align:center;padding:16px 0 24px">
      <div style="display:inline-block;width:120px;height:120px;border-radius:50%;border:8px solid ${scoreColor};position:relative;line-height:120px">
        <span style="font-size:36px;font-weight:700;color:${scoreColor}">${r.score}%</span>
      </div>
      <p style="margin:12px 0 0;font-size:14px;color:#666">
        ${r.passed} passed · ${r.warnings} warnings · ${r.failures} failures
      </p>
    </div>

    <!-- Category bars -->
    <div style="background:#fff;border-radius:12px;overflow:hidden;margin-bottom:20px;box-shadow:0 1px 3px rgba(0,0,0,0.08)">
      <table style="width:100%;border-collapse:collapse">
        <thead>
          <tr style="border-bottom:2px solid #f0f0f0">
            <th style="padding:10px 12px;text-align:left;font-size:13px;color:#999;text-transform:uppercase">Category</th>
            <th style="padding:10px 12px;text-align:left;font-size:13px;color:#999;text-transform:uppercase">Health</th>
            <th style="padding:10px 12px;text-align:right;font-size:13px;color:#999;text-transform:uppercase">Score</th>
          </tr>
        </thead>
        <tbody>${catBars}</tbody>
      </table>
    </div>

    <!-- Detail table -->
    <div style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08)">
      <table style="width:100%;border-collapse:collapse;font-size:13px">
        <thead>
          <tr style="border-bottom:2px solid #f0f0f0">
            <th style="padding:10px 12px;text-align:left;color:#999;text-transform:uppercase">Status</th>
            <th style="padding:10px 12px;text-align:left;color:#999;text-transform:uppercase">Check</th>
            <th style="padding:10px 12px;text-align:left;color:#999;text-transform:uppercase">Category</th>
            <th style="padding:10px 12px;text-align:left;color:#999;text-transform:uppercase">Detail</th>
            <th style="padding:10px 12px;text-align:right;color:#999;text-transform:uppercase">Time</th>
          </tr>
        </thead>
        <tbody>${detailRows}</tbody>
      </table>
    </div>

    <!-- Footer -->
    <div style="text-align:center;padding:20px 0;font-size:12px;color:#999">
      <p>${now} IST · <a href="${siteUrl}/api/system/health" style="color:#A98238">Raw JSON</a></p>
    </div>

  </div>
</body>
</html>`;
}

// ---------------------------------------------------------------- Senders

async function sendTelegramAlert(text: string): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return false;

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "Markdown",
        disable_web_page_preview: true,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function sendEmailReport(html: string, report: HealthReport): Promise<boolean> {
  // We can't import the app's nodemailer directly from a Netlify function,
  // so we use Gmail SMTP inline here
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  const recipient = process.env.CONTACT_NOTIFY_EMAIL ?? user;

  if (!user || !pass) return false;

  try {
    // Dynamic import — nodemailer is in the app's dependencies
    const nodemailer = await import("nodemailer");
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user, pass },
    });

    const emoji = report.ok ? "✅" : "🚨";
    await transporter.sendMail({
      from: `"URVI Studios Health" <${user}>`,
      to: recipient,
      subject: `${emoji} Nightly Health Check — ${report.score}% (${report.passed}/${report.total})`,
      html,
    });
    return true;
  } catch (err) {
    console.error("[health-check] Email failed:", err);
    return false;
  }
}

// ---------------------------------------------------------------- Handler

export default async () => {
  const base = process.env.URL ?? "https://urvi-studios.netlify.app";
  const token = process.env.REPORT_TOKEN;

  if (!token) {
    console.error("[health-check] REPORT_TOKEN is not set — cannot call the health route.");
    return new Response("REPORT_TOKEN missing", { status: 500 });
  }

  // 1. Run the health check
  const res = await fetch(`${base}/api/system/health`, {
    headers: { "x-report-token": token },
    signal: AbortSignal.timeout(60_000), // generous timeout — it checks many endpoints
  });

  if (!res.ok) {
    const body = await res.text();
    console.error(`[health-check] Health endpoint returned ${res.status}: ${body}`);
    // Still try to alert on Telegram about the failure
    await sendTelegramAlert(
      `🚨 *URVI Studios — Health check endpoint unreachable*\n\nThe /api/system/health route returned ${res.status}.\nThis itself is a critical issue.`
    );
    return new Response(body, { status: res.status });
  }

  const report: HealthReport = await res.json();

  // 2. Send notifications in parallel
  const [telegramOk, emailOk] = await Promise.all([
    sendTelegramAlert(buildTelegramMessage(report, base)),
    sendEmailReport(buildEmailHtml(report, base), report),
  ]);

  const summary = `score=${report.score}% telegram=${telegramOk} email=${emailOk}`;
  console.log(`[health-check] ${summary}`);
  return new Response(summary, { status: 200 });
};

export const config: Config = {
  // 18:30 UTC is 00:00 (midnight) in India.
  // Netlify schedules are always UTC.
  schedule: "30 18 * * *",
};
