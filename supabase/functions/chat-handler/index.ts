/// <reference types="jsr:@supabase/functions-js/edge-runtime.d.ts" />

import {
  checkAvailability,
  createAdminClient,
  formatDateInTimeZone,
  getAgentSettings,
  getEnv,
  getServiceById,
  listServices,
  logChatMessage,
  overlaps,
  type BookingInput,
  type ChatMessage,
  type CreateBookingResult,
  type Json,
  validateBookingInput,
  zonedTimeToUtc,
} from "./helpers.ts";
import { sendBookingEmails } from "./email.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface ChatHandlerRequest {
  sessionId?: string;
  message: string;
  history?: ChatMessage[];
}

interface OpenAIToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

interface OpenAIChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content?: string | null;
  tool_calls?: OpenAIToolCall[];
  tool_call_id?: string;
}

const tools = [
  {
    type: "function",
    function: {
      name: "check_availability",
      description:
        "Check free booking slots for a specific service on a date. Use this before suggesting or confirming times.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          date: {
            type: "string",
            description: "Booking date in YYYY-MM-DD format.",
          },
          service_id: {
            type: "string",
            description: "UUID of the requested service.",
          },
        },
        required: ["date", "service_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_booking",
      description:
        "Create a booking only after the user has explicitly confirmed the appointment details.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          service_id: { type: "string" },
          customer_name: { type: "string" },
          customer_email: { type: "string" },
          booking_date: {
            type: "string",
            description: "Date in YYYY-MM-DD format.",
          },
          start_time: {
            type: "string",
            description: "Start time in HH:MM format.",
          },
          confirmed_by_user: {
            type: "boolean",
            description:
              "Must be true only if the user has clearly confirmed the final booking details.",
          },
        },
        required: [
          "service_id",
          "customer_name",
          "customer_email",
          "booking_date",
          "start_time",
          "confirmed_by_user",
        ],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_business_info",
      description:
        "Fetch business details, booking mode, and opening hours from agent settings.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {},
        required: [],
      },
    },
  },
] as const;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

async function runAIChatCompletion(
  messages: OpenAIChatMessage[],
  toolChoice: "auto" | "required" = "auto",
) {
  const deepseekApiKey = Deno.env.get("DEEPSEEK_API_KEY");
  const openRouterApiKey = Deno.env.get("OPENROUTER_API_KEY");
  const openAiApiKey = Deno.env.get("OPENAI_API_KEY");
  const provider = openAiApiKey
    ? "openai"
    : deepseekApiKey
    ? "deepseek"
    : openRouterApiKey
    ? "openrouter"
    : null;

  if (!provider) {
    throw new Error(
      "Missing AI provider key. Set OPENAI_API_KEY, DEEPSEEK_API_KEY, or OPENROUTER_API_KEY.",
    );
  }

  const apiKey = provider === "openai"
    ? openAiApiKey
    : provider === "deepseek"
    ? deepseekApiKey
    : openRouterApiKey;
  const model = provider === "openai"
    ? (Deno.env.get("OPENAI_MODEL") ?? "gpt-4o-mini")
    : provider === "deepseek"
    ? (Deno.env.get("DEEPSEEK_MODEL") ?? "deepseek-chat")
    : (Deno.env.get("OPENROUTER_MODEL") ?? "openai/gpt-4o-mini");
  const publicSiteUrl = Deno.env.get("PUBLIC_SITE_URL");
  const appTitle = Deno.env.get("OPENROUTER_APP_NAME") ?? "BookingAgent Pro";
  const baseUrl = provider === "openai"
    ? (Deno.env.get("OPENAI_BASE_URL") ?? "https://api.openai.com/v1")
    : provider === "deepseek"
    ? (Deno.env.get("DEEPSEEK_BASE_URL") ?? "https://api.deepseek.com")
    : (Deno.env.get("OPENROUTER_BASE_URL") ?? "https://openrouter.ai/api/v1");
  const maxTokens = Number(Deno.env.get("AI_MAX_TOKENS") ?? "1200");

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      ...(publicSiteUrl ? { "HTTP-Referer": publicSiteUrl } : {}),
      "X-Title": appTitle,
    },
    body: JSON.stringify({
      model,
      messages,
      tools,
      tool_choice: toolChoice,
      max_tokens: Number.isFinite(maxTokens) ? maxTokens : 1200,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`AI request failed (${response.status}): ${errorText}`);
  }

  return await response.json();
}

function messageNeedsBookingTools(message: string): boolean {
  return /\b(book|booking|appointment|reserve|reservation|availability|available|slot|time|schedule|tomorrow|today|broneer|aeg)\b/i
    .test(message);
}

function detectLanguage(message: string): "en" | "ru" | "et" {
  if (/[А-Яа-яЁё]/.test(message)) {
    return "ru";
  }

  if (/\b(tere|palun|broneer|aeg|teenus|vaba|ajah)\b/i.test(message)) {
    return "et";
  }

  return "en";
}

function buildMissingDateReply(language: "en" | "ru" | "et", serviceName: string): string {
  switch (language) {
    case "ru":
      return `Я могу проверить доступное время для услуги "${serviceName}". Пожалуйста, укажите желаемую дату в формате YYYY-MM-DD или напишите "today" / "tomorrow".`;
    case "et":
      return `Saan kontrollida teenuse "${serviceName}" vabu aegu. Palun kirjuta soovitud kuupäev formaadis YYYY-MM-DD või ütle "today" / "tomorrow".`;
    default:
      return `I can check available times for "${serviceName}". Please tell me the preferred date in YYYY-MM-DD format, or say "today" or "tomorrow".`;
  }
}

function inferServiceId(
  message: string,
  services: Array<{ id: string; name: string }>,
): string | null {
  const normalized = message.toLowerCase();
  const match = services.find((service) =>
    normalized.includes(service.name.toLowerCase())
  );
  return match?.id ?? null;
}

function inferDateFromMessage(message: string, timeZone: string): string | null {
  const explicitDate = message.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (explicitDate) {
    return explicitDate[1];
  }

  const now = new Date();
  if (/\btomorrow\b/i.test(message)) {
    return formatDateInTimeZone(
      new Date(now.getTime() + 24 * 60 * 60 * 1000),
      timeZone,
    );
  }

  if (/\btoday\b/i.test(message)) {
    return formatDateInTimeZone(now, timeZone);
  }

  return null;
}

function inferTimeFromMessage(message: string): string | null {
  const match = message.match(/\b([01]\d|2[0-3]):([0-5]\d)\b/);
  return match ? `${match[1]}:${match[2]}` : null;
}

function formatServicesForPrompt(
  services: Array<{ id: string; name: string; duration_minutes: number; price: number }>,
): string {
  if (!services.length) {
    return "- No services are configured right now.";
  }

  return services
    .map((service) =>
      `- ${service.name} | id=${service.id} | duration=${service.duration_minutes} minutes | price=${service.price}`
    )
    .join("\n");
}

async function createBooking(
  input: BookingInput,
): Promise<CreateBookingResult> {
  validateBookingInput(input);

  if (!input.confirmed_by_user) {
    return {
      ok: false,
      message:
        "Booking not created because the user has not explicitly confirmed the appointment yet.",
      email_status: "skipped",
    };
  }

  const supabase = createAdminClient();
  const settings = await getAgentSettings(supabase);

  if (settings.mode === "information_only") {
    return {
      ok: false,
      message:
        "Booking mode is disabled. The assistant can provide information only.",
      email_status: "skipped",
    };
  }

  const service = await getServiceById(supabase, input.service_id);
  const timeZone = settings.opening_hours?.timezone ?? "UTC";
  const startAt = zonedTimeToUtc(input.booking_date, input.start_time, timeZone);
  const endAt = new Date(
    startAt.getTime() + service.duration_minutes * 60 * 1000,
  );
  const endTimeFormatter = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const endTime = endTimeFormatter.format(endAt);

  const availability = await checkAvailability(
    supabase,
    input.booking_date,
    input.service_id,
    settings,
  );

  if (!availability.slots.includes(input.start_time)) {
    return {
      ok: false,
      message:
        "That slot is no longer available. Please check availability again and choose another time.",
      service,
      email_status: "skipped",
    };
  }

  const sameDayBookings = await supabase
    .from("bookings")
    .select("start_at, end_at")
    .in("status", ["pending", "confirmed"])
    .lt("start_at", endAt.toISOString())
    .gt("end_at", startAt.toISOString());

  if (sameDayBookings.error) {
    throw new Error(
      `Failed to validate booking overlap: ${sameDayBookings.error.message}`,
    );
  }

  const hasOverlap = (sameDayBookings.data ?? []).some((booking) =>
    overlaps(startAt, endAt, booking.start_at, booking.end_at)
  );

  if (hasOverlap) {
    return {
      ok: false,
      message:
        "The requested time overlaps with an existing booking. Please choose a different slot.",
      service,
      email_status: "skipped",
    };
  }

  const insertResult = await supabase
    .from("bookings")
    .insert({
      service_id: input.service_id,
      customer_name: input.customer_name,
      customer_email: input.customer_email,
      booking_date: input.booking_date,
      start_time: input.start_time,
      end_time: endTime,
      start_at: startAt.toISOString(),
      end_at: endAt.toISOString(),
      status: "confirmed",
    })
    .select("*")
    .single();

  if (insertResult.error) {
    if (insertResult.error.code === "23P01") {
      return {
        ok: false,
        message:
          "The slot was taken during booking creation. Please check availability again.",
        service,
        email_status: "skipped",
      };
    }
    throw new Error(`Failed to create booking: ${insertResult.error.message}`);
  }

  const booking = insertResult.data;
  const ownerEmail = getEnv("OWNER_EMAIL");
  const teamSlug = getEnv("TEAM_SLUG");

  try {
    await sendBookingEmails({
      booking,
      service,
      teamSlug,
      ownerEmail,
      timeZone,
    });
    return {
      ok: true,
      message: "Booking created successfully and emails were sent.",
      booking,
      service,
      email_status: "sent",
    };
  } catch (error) {
    return {
      ok: true,
      message:
        "Booking created successfully, but email delivery failed. Please notify the customer manually.",
      booking,
      service,
      email_status: "failed",
      email_error: error instanceof Error ? error.message : "Unknown email error",
    };
  }
}

async function executeTool(name: string, args: Json) {
  const supabase = createAdminClient();
  const settings = await getAgentSettings(supabase);

  switch (name) {
    case "check_availability":
      return await checkAvailability(
        supabase,
        (args as { date: string }).date,
        (args as { service_id: string }).service_id,
        settings,
      );
    case "create_booking":
      return await createBooking(args as unknown as BookingInput);
    case "get_business_info":
      return settings;
    default:
      throw new Error(`Unsupported tool: ${name}`);
  }
}

function buildSystemPrompt(
  basePrompt: string,
  mode: string,
  servicesPrompt: string,
): string {
  return [
    basePrompt,
    "Available services:",
    servicesPrompt,
    "Behavior rules:",
    "- Detect the language from the user's latest message and reply in that language.",
    "- Ask for missing booking details one by one when needed.",
    "- Use the exact service id from the service list when calling tools.",
    "- Always call check_availability before offering or confirming a time.",
    "- Never hallucinate available slots or service details.",
    "- Only call create_booking after the user explicitly confirms the exact service, date, time, name, and email.",
    `- Current booking mode: ${mode}. If mode is information_only, do not attempt to book.`,
  ].join("\n");
}

function toOpenAIHistoryMessage(message: ChatMessage): OpenAIChatMessage {
  return {
    role: message.role === "assistant" ? "assistant" : "user",
    content: message.content,
  };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const body = await request.json() as ChatHandlerRequest;
    if (!body?.message?.trim()) {
      return jsonResponse({ error: "message is required" }, 400);
    }

    const sessionId = body.sessionId?.trim() || crypto.randomUUID();
    const supabase = createAdminClient();
    const settings = await getAgentSettings(supabase);
    const services = await listServices(supabase);
    const servicesPrompt = formatServicesForPrompt(services);
    const timeZone = settings.opening_hours?.timezone ?? "UTC";
    const language = detectLanguage(body.message);
    const inferredServiceId = inferServiceId(body.message, services);
    const inferredDate = inferDateFromMessage(body.message, timeZone);
    const inferredTime = inferTimeFromMessage(body.message);

    await logChatMessage(supabase, sessionId, "user", body.message);

    const messages: OpenAIChatMessage[] = [
      {
        role: "system",
        content: buildSystemPrompt(
          settings.system_prompt,
          settings.mode,
          servicesPrompt,
        ),
      },
      ...(body.history ?? []).map(toOpenAIHistoryMessage),
      {
        role: "user",
        content: body.message,
      },
    ];
    const requiresAvailabilityCheck = messageNeedsBookingTools(body.message);

    if (requiresAvailabilityCheck && inferredServiceId && !inferredDate) {
      const service = services.find((item) => item.id === inferredServiceId);
      const reply = buildMissingDateReply(
        language,
        service?.name ?? "the selected service",
      );
      await logChatMessage(supabase, sessionId, "assistant", reply);
      return jsonResponse({
        sessionId,
        message: reply,
      });
    }

    if (requiresAvailabilityCheck && inferredServiceId && inferredDate) {
      const availability = await checkAvailability(
        supabase,
        inferredDate,
        inferredServiceId,
        settings,
      );
      const exactTimeLine = inferredTime
        ? `Requested time ${inferredTime} is ${
          availability.slots.includes(inferredTime) ? "available" : "not available"
        }.`
        : "No exact time was detected in the user's message.";
      const availabilitySummary = [
        `Precomputed availability for the user's request:`,
        `service_id=${availability.service_id}`,
        `service_name=${availability.service_name}`,
        `date=${availability.date}`,
        `timezone=${availability.timezone}`,
        `available_slots=${availability.slots.join(", ") || "none"}`,
        exactTimeLine,
        "Use this exact availability data. Do not claim a time is unavailable if it appears in available_slots.",
      ].join("\n");

      await logChatMessage(
        supabase,
        sessionId,
        "tool",
        JSON.stringify(availability),
        "check_availability_precomputed",
      );
      messages.push({
        role: "system",
        content: availabilitySummary,
      });
    }

    let hasForcedToolRetry = false;
    let hasSeenToolCall = false;

    for (let i = 0; i < 6; i += 1) {
      const response = await runAIChatCompletion(
        messages,
        hasForcedToolRetry && !hasSeenToolCall ? "required" : "auto",
      );
      const choice = response.choices?.[0];
      const assistantMessage = choice?.message;

      if (!assistantMessage) {
        throw new Error("AI provider returned no assistant message");
      }

      if (!assistantMessage.tool_calls?.length) {
        if (requiresAvailabilityCheck && !hasForcedToolRetry) {
          hasForcedToolRetry = true;
          messages.push({
            role: "system",
            content:
              "The latest user request is about booking or availability. Do not answer from general knowledge. You must call the relevant tool first, especially check_availability before discussing available times.",
          });
          continue;
        }

        const finalText = assistantMessage.content ??
          "I could not generate a response right now.";
        await logChatMessage(supabase, sessionId, "assistant", finalText);
        return jsonResponse({
          sessionId,
          message: finalText,
          response,
        });
      }

      messages.push({
        role: "assistant",
        content: assistantMessage.content ?? "",
        tool_calls: assistantMessage.tool_calls,
      });
      hasSeenToolCall = true;

      for (const call of assistantMessage.tool_calls) {
        const parsedArgs = call.function.arguments
          ? JSON.parse(call.function.arguments)
          : {};
        const result = await executeTool(call.function.name, parsedArgs);
        await logChatMessage(
          supabase,
          sessionId,
          "tool",
          JSON.stringify(result),
          call.function.name,
        );
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify(result),
        });
      }
    }

    throw new Error("Tool-calling loop exceeded the safety limit");
  } catch (error) {
    console.error(error);
    const message = error instanceof Error ? error.message : "Unknown error";
    const status = message.includes("insufficient_quota") ? 503 : 500;
    return jsonResponse(
      { error: message },
      status,
    );
  }
});
