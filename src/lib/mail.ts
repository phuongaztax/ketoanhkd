import nodemailer, { type Transporter } from "nodemailer";

export type OutgoingMail = { to: string[]; subject: string; text: string };

/** Có SMTP_HOST thì gửi thật; không có thì chỉ ghi nhật ký (status "logged"). */
export function smtpConfigured(): boolean {
  return !!process.env.SMTP_HOST;
}

let transport: Transporter | null = null;
export async function sendMail(m: OutgoingMail): Promise<void> {
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: Number(process.env.SMTP_PORT ?? 587) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  await transport.sendMail({ from: process.env.MAIL_FROM ?? process.env.SMTP_USER, to: m.to.join(", "), subject: m.subject, text: m.text });
}
