import { TicketPrediction, generateMockPrediction, getMockData, addMockPrediction } from "./mockData";

const API_BASE = "http://127.0.0.1:8000";

export interface TicketSubmission {
  ticket_id: string;
  language: string;
  subject: string;
  body: string;
}

export const submitTicket = async (
  ticket: TicketSubmission
): Promise<{ success: boolean; mockMode: boolean }> => {
  try {
    const response = await fetch(`${API_BASE}/predict`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(ticket),
    });

    if (!response.ok) {
      throw new Error("API request failed");
    }

    return { success: true, mockMode: false };
  } catch (error) {
    console.warn("API unavailable, switching to mock mode:", error);
    const mockPrediction = generateMockPrediction(
      ticket.ticket_id,
      ticket.subject,
      ticket.body
    );
    addMockPrediction(mockPrediction);
    return { success: true, mockMode: true };
  }
};

export const getResults = async (): Promise<{
  data: TicketPrediction[];
  mockMode: boolean;
}> => {
  try {
    const response = await fetch(`${API_BASE}/results`);

    if (!response.ok) {
      throw new Error("API request failed");
    }

    const data = await response.json();
    return { data, mockMode: false };
  } catch (error) {
    console.warn("API unavailable, using mock data:", error);
    return { data: getMockData(), mockMode: true };
  }
};

export interface LabelOptions {
  queues: string[];
  types: string[];
  priorities: string[];
}

export const getLabelOptions = async (): Promise<LabelOptions | null> => {
  try {
    const response = await fetch(`${API_BASE}/labels`);
    if (!response.ok) {
      throw new Error("Failed to load label options");
    }
    const data = (await response.json()) as LabelOptions;
    return data;
  } catch (error) {
    console.warn("Failed to load label options:", error);
    return null;
  }
};

export interface LabelUpdatePayload {
  ticket_id: string;
  queue_pred?: string;
  type_pred?: string;
  priority_pred?: string;
}

export const updateTicketLabels = async (
  payload: LabelUpdatePayload
): Promise<void> => {
  const response = await fetch(`${API_BASE}/update_labels`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error("Failed to update labels");
  }
};
