import { Resend } from "resend";
import { assertLocalEnvironment } from "../../scripts/local-env.cjs";

interface EmailMessage {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail(message: EmailMessage) {
  if (process.env.VERCEL_ENV !== "production") {
    assertLocalEnvironment(process.env);
    // Fixed local destination, no remote email fallback when Mailpit is down.
    const response = await fetch("http://127.0.0.1:55324/api/v1/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        From: { Email: "notifications@movievault.test", Name: "MovieVault local" },
        To: [{ Email: message.to }], Subject: message.subject, HTML: message.html,
      }),
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error("Local email delivery failed");
    return;
  }

  const resend = new Resend(process.env.RESEND_API_KEY);
  const result = await resend.emails.send({ from: "notifications@mail.mldnq.com", ...message });
  if (result.error) throw new Error("Email delivery failed");
}
