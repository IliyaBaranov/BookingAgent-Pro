import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json }
  | Json[];

export type ChatRole = "system" | "user" | "assistant" | "tool";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface ServiceRow {
  id: string;
  name: string;
  price: number;
  duration_minutes: number;
  created_at?: string;
}

export interface BookingRow {
  id: string;
  service_id: string;
  customer_name: string;
  customer_email: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  start_at: string;
  end_at: string;
  status: "pending" | "confirmed" | "cancelled";
}

export interface AgentSettingsRow {
  id: string;
  system_prompt: string;
  mode: "information_only" | "full_booking";
  business_info: string;
  opening_hours: OpeningHours;
}

export interface DayHours {
  is_open: boolean;
  start: string;
  end: string;
}

export interface OpeningHours {
  monday?: DayHours;
  tuesday?: DayHours;
  wednesday?: DayHours;
  thursday?: DayHours;
  friday?: DayHours;
  saturday?: DayHours;
  sunday?: DayHours;
  timezone?: string;
  slot_interval_minutes?: number;
}

export interface AvailabilityResult {
  date: string;
  service_id: string;
  service_name: string;
  timezone: string;
  duration_minutes: number;
  slots: string[];
}

export interface BookingInput {
  service_id: string;
  customer_name: string;
  customer_email: string;
  booking_date: string;
  start_time: string;
  confirmed_by_user: boolean;
}

export interface CreateBookingResult {
  ok: boolean;
  message: string;
  booking?: BookingRow;
  service?: ServiceRow;
  email_status?: "sent" | "failed" | "skipped";
  email_error?: string;
}

const DAY_NAMES = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

export function getEnv(name: string, fallback?: string): string {
  const value = Deno.env.get(name) ?? fallback;
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
}

export function createAdminClient(): SupabaseClient {
  return createClient(
    getEnv("SUPABASE_URL", Deno.env.get("VITE_SUPABASE_URL")),
    getEnv("SUPABASE_SERVICE_ROLE_KEY"),
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}

export async function getAgentSettings(
  supabase: SupabaseClient,
): Promise<AgentSettingsRow> {
  const { data, error } = await supabase
    .from("agent_settings")
    .select("*")
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load agent settings: ${error.message}`);
  }

  if (data) {
    return data as AgentSettingsRow;
  }

  return {
    id: crypto.randomUUID(),
    system_prompt:
      "You are BookingAgent Pro. Reply in the same language as the user. Ask for missing details, check availability before confirming, and never invent appointment slots.",
    mode: "full_booking",
    business_info: "",
    opening_hours: {
      monday: { is_open: true, start: "09:00", end: "18:00" },
      tuesday: { is_open: true, start: "09:00", end: "18:00" },
      wednesday: { is_open: true, start: "09:00", end: "18:00" },
      thursday: { is_open: true, start: "09:00", end: "18:00" },
      friday: { is_open: true, start: "09:00", end: "18:00" },
      saturday: { is_open: false, start: "10:00", end: "14:00" },
      sunday: { is_open: false, start: "10:00", end: "14:00" },
      slot_interval_minutes: 30,
      timezone: "UTC",
    },
  };
}

export async function getServiceById(
  supabase: SupabaseClient,
  serviceId: string,
): Promise<ServiceRow> {
  const { data, error } = await supabase
    .from("services")
    .select("*")
    .eq("id", serviceId)
    .single();

  if (error) {
    throw new Error(`Service not found: ${error.message}`);
  }

  return data as ServiceRow;
}

export async function listServices(
  supabase: SupabaseClient,
): Promise<ServiceRow[]> {
  const { data, error } = await supabase
    .from("services")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(`Failed to load services: ${error.message}`);
  }

  return (data ?? []) as ServiceRow[];
}

export async function logChatMessage(
  supabase: SupabaseClient,
  sessionId: string,
  role: ChatRole,
  message: string,
  toolUsed?: string,
): Promise<void> {
  const { error } = await supabase.from("chat_history").insert({
    session_id: sessionId,
    role,
    message,
    tool_used: toolUsed ?? null,
  });

  if (error) {
    console.error("chat_history insert failed", error);
  }
}

export function parseTimeToMinutes(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);
  if (
    Number.isNaN(hours) || Number.isNaN(minutes) || hours < 0 || hours > 23 ||
    minutes < 0 || minutes > 59
  ) {
    throw new Error(`Invalid time value: ${value}`);
  }
  return hours * 60 + minutes;
}

export function minutesToTime(value: number): string {
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function getTimeZoneParts(date: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const record = Object.fromEntries(
    parts.filter((part) => part.type !== "literal").map((part) => [
      part.type,
      part.value,
    ]),
  ) as Record<string, string>;

  return {
    year: Number(record.year),
    month: Number(record.month),
    day: Number(record.day),
    hour: Number(record.hour),
    minute: Number(record.minute),
    second: Number(record.second),
  };
}

export function formatDateInTimeZone(date: Date, timeZone: string): string {
  const parts = getTimeZoneParts(date, timeZone);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

export function getWeekdayName(date: string, timeZone: string): keyof OpeningHours {
  const utcDate = zonedTimeToUtc(date, "12:00", timeZone);
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
  }).format(utcDate).toLowerCase() as keyof OpeningHours;
  if (!DAY_NAMES.includes(weekday as (typeof DAY_NAMES)[number])) {
    throw new Error(`Unable to resolve weekday for ${date} in ${timeZone}`);
  }
  return weekday;
}

function getTimeZoneOffsetMs(date: Date, timeZone: string): number {
  const parts = getTimeZoneParts(date, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return asUtc - date.getTime();
}

export function zonedTimeToUtc(
  date: string,
  time: string,
  timeZone: string,
): Date {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);

  const naiveUtc = Date.UTC(year, month - 1, day, hour, minute, 0);
  let corrected = naiveUtc - getTimeZoneOffsetMs(new Date(naiveUtc), timeZone);
  corrected = naiveUtc - getTimeZoneOffsetMs(new Date(corrected), timeZone);
  return new Date(corrected);
}

export function getDayBoundsUtc(date: string, timeZone: string) {
  const startUtc = zonedTimeToUtc(date, "00:00", timeZone);
  const nextDay = new Date(startUtc.getTime() + 36 * 60 * 60 * 1000);
  const nextDate = formatDateInTimeZone(nextDay, timeZone);
  const endUtc = zonedTimeToUtc(nextDate, "00:00", timeZone);
  return { startUtc, endUtc };
}

export async function getActiveBookingsForDay(
  supabase: SupabaseClient,
  date: string,
  timeZone: string,
): Promise<BookingRow[]> {
  const { startUtc, endUtc } = getDayBoundsUtc(date, timeZone);

  const { data, error } = await supabase
    .from("bookings")
    .select("*")
    .in("status", ["pending", "confirmed"])
    .lt("start_at", endUtc.toISOString())
    .gt("end_at", startUtc.toISOString())
    .order("start_at", { ascending: true });

  if (error) {
    throw new Error(`Failed to load bookings: ${error.message}`);
  }

  return (data ?? []) as BookingRow[];
}

export function overlaps(
  newStart: Date,
  newEnd: Date,
  existingStartIso: string,
  existingEndIso: string,
): boolean {
  const existingStart = new Date(existingStartIso);
  const existingEnd = new Date(existingEndIso);
  return newStart < existingEnd && newEnd > existingStart;
}

export async function checkAvailability(
  supabase: SupabaseClient,
  date: string,
  serviceId: string,
  settings: AgentSettingsRow,
): Promise<AvailabilityResult> {
  const service = await getServiceById(supabase, serviceId);
  const timeZone = settings.opening_hours?.timezone ?? "UTC";
  const weekday = getWeekdayName(date, timeZone);
  const dayHours = settings.opening_hours?.[weekday];

  if (!dayHours || !dayHours.is_open) {
    return {
      date,
      service_id: service.id,
      service_name: service.name,
      timezone: timeZone,
      duration_minutes: service.duration_minutes,
      slots: [],
    };
  }

  const now = new Date();
  const slotInterval = settings.opening_hours?.slot_interval_minutes ?? 30;
  const openMinutes = parseTimeToMinutes(dayHours.start);
  const closeMinutes = parseTimeToMinutes(dayHours.end);
  const lastStart = closeMinutes - service.duration_minutes;
  const bookings = await getActiveBookingsForDay(supabase, date, timeZone);
  const slots: string[] = [];

  for (let startMinutes = openMinutes; startMinutes <= lastStart; startMinutes += slotInterval) {
    const slotStart = zonedTimeToUtc(date, minutesToTime(startMinutes), timeZone);
    const slotEnd = new Date(slotStart.getTime() + service.duration_minutes * 60 * 1000);

    if (slotStart < now) {
      continue;
    }

    const hasOverlap = bookings.some((booking) =>
      overlaps(slotStart, slotEnd, booking.start_at, booking.end_at)
    );

    if (!hasOverlap) {
      slots.push(minutesToTime(startMinutes));
    }
  }

  return {
    date,
    service_id: service.id,
    service_name: service.name,
    timezone: timeZone,
    duration_minutes: service.duration_minutes,
    slots,
  };
}

export function validateBookingInput(input: BookingInput) {
  const missing: string[] = [];

  if (!input.service_id) missing.push("service_id");
  if (!input.customer_name) missing.push("customer_name");
  if (!input.customer_email) missing.push("customer_email");
  if (!input.booking_date) missing.push("booking_date");
  if (!input.start_time) missing.push("start_time");

  if (missing.length > 0) {
    throw new Error(`Missing required fields: ${missing.join(", ")}`);
  }

  if (!/^\S+@\S+\.\S+$/.test(input.customer_email)) {
    throw new Error("Invalid customer_email");
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.booking_date)) {
    throw new Error("booking_date must use YYYY-MM-DD");
  }

  if (!/^\d{2}:\d{2}$/.test(input.start_time)) {
    throw new Error("start_time must use HH:MM");
  }
}
