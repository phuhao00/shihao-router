import { getServerEnv } from "@/lib/env";

export type SendEmailResult =
  | { ok: true; id: string | null; skipped: boolean }
  | { ok: false; error: string };

function appBaseUrl(): string {
  return getServerEnv().appUrl.replace(/\/$/, "");
}

export function verificationEmailContent(rawToken: string): { subject: string; text: string; html: string } {
  const link = `${appBaseUrl()}/verify-email?token=${encodeURIComponent(rawToken)}`;
  const subject = "验证你的 Shihao 邮箱";
  const text = `请打开以下链接完成邮箱验证（24 小时内有效）：\n\n${link}\n\n如果不是你本人操作，请忽略此邮件。`;
  const html = `<p>请点击下方链接完成邮箱验证（24 小时内有效）：</p><p><a href="${link}">${link}</a></p><p>如果不是你本人操作，请忽略此邮件。</p>`;
  return { subject, text, html };
}

export function resetPasswordEmailContent(rawToken: string): { subject: string; text: string; html: string } {
  const link = `${appBaseUrl()}/reset-password?token=${encodeURIComponent(rawToken)}`;
  const subject = "重置你的 Shihao 密码";
  const text = `请打开以下链接重置密码（1 小时内有效）：\n\n${link}\n\n如果不是你本人操作，请忽略此邮件。`;
  const html = `<p>请点击下方链接重置密码（1 小时内有效）：</p><p><a href="${link}">${link}</a></p><p>如果不是你本人操作，请忽略此邮件。</p>`;
  return { subject, text, html };
}

export async function sendEmail(input: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<SendEmailResult> {
  const { resendApiKey, emailFrom } = getServerEnv();
  if (!resendApiKey) {
    if (process.env.NODE_ENV !== "production") {
      console.info("[shihao-email] RESEND_API_KEY missing. Dev mail dump:", {
        to: input.to,
        subject: input.subject,
        text: input.text,
      });
      return { ok: true, id: null, skipped: true };
    }
    return { ok: false, error: "邮件服务未配置" };
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: emailFrom,
      to: [input.to],
      subject: input.subject,
      text: input.text,
      html: input.html,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    return { ok: false, error: `发送邮件失败（${response.status}）：${body}` };
  }

  const data = (await response.json()) as { id?: string };
  return { ok: true, id: data.id ?? null, skipped: false };
}

export async function sendVerificationEmail(to: string, rawToken: string): Promise<SendEmailResult> {
  const content = verificationEmailContent(rawToken);
  return sendEmail({ to, ...content });
}

export async function sendPasswordResetEmail(to: string, rawToken: string): Promise<SendEmailResult> {
  const content = resetPasswordEmailContent(rawToken);
  return sendEmail({ to, ...content });
}
