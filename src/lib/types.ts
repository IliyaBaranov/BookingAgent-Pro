export interface Service {
  id: string;
  name: string;
  price: number;
  duration_minutes: number;
  created_at: string;
}

export interface Booking {
  id: string;
  service_id: string;
  customer_name: string;
  customer_email: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  start_at: string;
  end_at: string;
  status: 'confirmed' | 'pending' | 'cancelled';
  created_at: string;
  services?: Pick<Service, 'id' | 'name' | 'price' | 'duration_minutes'> | null;
}

export interface AgentSettings {
  id: string;
  system_prompt: string;
  mode: 'information_only' | 'full_booking';
  business_info: string;
  opening_hours: Record<string, unknown>;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatHandlerResponse {
  sessionId: string;
  message: string;
  response?: unknown;
}
