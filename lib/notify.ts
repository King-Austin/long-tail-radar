const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim());
}

export interface NotifyTarget {
  emailTo?: string | null;
  telegramTo?: string | null;
}

export type DeliveryStatus = "sent" | "skipped" | "failed";

export interface NotifyResult {
  email: DeliveryStatus;
  telegram: DeliveryStatus;
}

export interface NotifyAlert {
  title: string;
  message: string;
}

function alertText(alerts: NotifyAlert[]): string {
  return alerts.map((a) => `- ${a.title}\n  ${a.message}`).join("\n\n");
}

async function sendEmail(to: string, alerts: NotifyAlert[]): Promise<DeliveryStatus> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return "skipped";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.RESEND_FROM || "Spike Alerts <onboarding@resend.dev>",
        to: [to],
        subject: `Spike Alerts: ${alerts.length} new alert${alerts.length === 1 ? "" : "s"}`,
        text: `${alertText(alerts)}\n\nData by CoinGecko. Research tool, not financial advice.`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

async function sendTelegram(chat: string, alerts: NotifyAlert[]): Promise<DeliveryStatus> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return "skipped";
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chat,
        text: `Spike Alerts\n\n${alertText(alerts)}\n\nData by CoinGecko. Not financial advice.`,
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

export async function notifyChannels(target: NotifyTarget, alerts: NotifyAlert[]): Promise<NotifyResult> {
  const result: NotifyResult = { email: "skipped", telegram: "skipped" };
  if (alerts.length === 0) return result;
  const jobs: Promise<void>[] = [];

  const emailTo = target.emailTo?.trim();
  if (emailTo && isEmail(emailTo)) {
    jobs.push(sendEmail(emailTo, alerts).then((s) => {
      result.email = s;
    }));
  }
  const telegramTo = target.telegramTo?.trim();
  if (telegramTo && telegramTo.length <= 64) {
    jobs.push(sendTelegram(telegramTo, alerts).then((s) => {
      result.telegram = s;
    }));
  }
  await Promise.allSettled(jobs);
  return result;
}
