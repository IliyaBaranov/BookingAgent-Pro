import type { BookingRow, ServiceRow } from "./helpers.ts";

export interface BookingEmailArgs {
  booking: BookingRow;
  service: ServiceRow;
  teamSlug: string;
  ownerEmail: string;
  timeZone: string;
}

interface ResendEmailPayload {
  from: string;
  to: string[];
  subject: string;
  html: string;
}

async function sendEmail(
  payload: ResendEmailPayload,
  resendApiKey: string,
): Promise<void> {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Resend request failed (${response.status}): ${errorText}`);
  }
}

function formatBookingDateTime(
  startIso: string,
  endIso: string,
  timeZone: string,
): string {
  const start = new Date(startIso);
  const end = new Date(endIso);

  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    dateStyle: "full",
    timeStyle: "short",
  });

  const endFormatter = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    timeStyle: "short",
  });

  return `${formatter.format(start)} - ${endFormatter.format(end)} (${timeZone})`;
}

export async function sendBookingEmails(
  args: BookingEmailArgs,
): Promise<void> {
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  if (!resendApiKey) {
    throw new Error("Missing RESEND_API_KEY");
  }

  const fromEmail = Deno.env.get("RESEND_FROM_EMAIL") ?? "BookingAgent Pro <onboarding@resend.dev>";
  const subject = `[BOOKING-2026] ${args.teamSlug}`;
  const bookingTime = formatBookingDateTime(
    args.booking.start_at,
    args.booking.end_at,
    args.timeZone,
  );

  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.5;">
      <h2>Booking Confirmed</h2>
      <p><strong>Service:</strong> ${args.service.name}</p>
      <p><strong>Date & Time:</strong> ${bookingTime}</p>
      <p><strong>Customer:</strong> ${args.booking.customer_name}</p>
      <p><strong>Email:</strong> ${args.booking.customer_email}</p>
    </div>
  `;

  await sendEmail(
    {
      from: fromEmail,
      to: [args.booking.customer_email],
      subject,
      html,
    },
    resendApiKey,
  );

  await sendEmail(
    {
      from: fromEmail,
      to: [args.ownerEmail],
      subject,
      html,
    },
    resendApiKey,
  );
}
