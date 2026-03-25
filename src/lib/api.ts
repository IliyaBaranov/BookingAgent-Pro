import { supabase } from '@/lib/supabase';
import type {
  AgentSettings,
  Booking,
  ChatHandlerResponse,
  ChatMessage,
  Service,
} from '@/lib/types';

const CHAT_SESSION_KEY = 'bookingagent-chat-session-id';

function getOrCreateChatSessionId() {
  const existing = localStorage.getItem(CHAT_SESSION_KEY);
  if (existing) {
    return existing;
  }

  const next = crypto.randomUUID();
  localStorage.setItem(CHAT_SESSION_KEY, next);
  return next;
}

export async function fetchServices() {
  const { data, error } = await supabase
    .from('services')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as Service[];
}

export async function createService(input: Pick<Service, 'name' | 'price' | 'duration_minutes'>) {
  const { data, error } = await supabase
    .from('services')
    .insert(input)
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data as Service;
}

export async function updateService(id: string, input: Pick<Service, 'name' | 'price' | 'duration_minutes'>) {
  const { data, error } = await supabase
    .from('services')
    .update(input)
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data as Service;
}

export async function deleteService(id: string) {
  const { error } = await supabase.from('services').delete().eq('id', id);
  if (error) {
    throw new Error(error.message);
  }
}

export async function fetchBookings() {
  const { data, error } = await supabase
    .from('bookings')
    .select('*, services(id, name, price, duration_minutes)')
    .order('start_at', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as Booking[];
}

export async function fetchAgentSettings() {
  const { data, error } = await supabase
    .from('agent_settings')
    .select('*')
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error('No agent_settings row found. Run the Supabase migration first.');
  }

  return data as AgentSettings;
}

export async function updateAgentSettings(
  id: string,
  input: Pick<AgentSettings, 'system_prompt' | 'mode' | 'business_info' | 'opening_hours'>,
) {
  const { data, error } = await supabase
    .from('agent_settings')
    .update(input)
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data as AgentSettings;
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(error.message);
  }
}

export async function sendChatMessage(message: string, history: ChatMessage[]) {
  const sessionId = getOrCreateChatSessionId();
  const priorHistory = history.slice(0, -1);
  const { data, error } = await supabase.functions.invoke('chat-handler', {
    body: {
      sessionId,
      message,
      history: priorHistory,
    },
  });

  if (error) {
    throw new Error(error.message);
  }

  if (!data || typeof data.message !== 'string' || typeof data.sessionId !== 'string') {
    throw new Error('The booking assistant returned an invalid response.');
  }

  localStorage.setItem(CHAT_SESSION_KEY, data.sessionId);

  return data as ChatHandlerResponse;
}
