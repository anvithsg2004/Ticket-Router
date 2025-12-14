export interface TicketPrediction {
  ticket_id: string;
  subject: string;
  queue_pred: string;
  type_pred: string;
  priority_pred: string;
  timestamp: string;
  confidences?: {
    queue?: Record<string, number>;
    type?: Record<string, number>;
    priority?: Record<string, number>;
  };
  clean_body?: string;
}

const MOCK_QUEUES = ['Technical Support', 'Billing', 'Sales', 'Customer Success'];
const MOCK_TYPES = ['Incident', 'Request', 'Problem', 'Change'];

export const generateMockPrediction = (
  ticketId: string,
  subject: string,
  body: string
): TicketPrediction => {
  // Determine priority based on keywords
  const criticalKeywords = ['down', 'outage', 'error 500', 'critical', 'urgent', 'production'];
  const highKeywords = ['error', 'bug', 'issue', 'problem', 'not working'];
  const lowKeywords = ['question', 'how to', 'inquiry'];
  
  const lowerText = `${subject} ${body}`.toLowerCase();
  
  let priority = 'medium';
  if (criticalKeywords.some(kw => lowerText.includes(kw))) {
    priority = 'critical';
  } else if (highKeywords.some(kw => lowerText.includes(kw))) {
    priority = 'high';
  } else if (lowKeywords.some(kw => lowerText.includes(kw))) {
    priority = 'low';
  }

  const queue = MOCK_QUEUES[Math.floor(Math.random() * MOCK_QUEUES.length)];
  const type = priority === 'critical' ? 'Incident' : MOCK_TYPES[Math.floor(Math.random() * MOCK_TYPES.length)];

  return {
    ticket_id: ticketId,
    subject,
    queue_pred: queue,
    type_pred: type,
    priority_pred: priority,
    timestamp: new Date().toISOString(),
    confidences: {
      queue: { [queue]: 0.87, 'Other Queue': 0.13 },
      type: { [type]: 0.82, 'Other Type': 0.18 },
      priority: { [priority]: 0.91, 'other': 0.09 },
    },
    clean_body: body.substring(0, 240).trim() + (body.length > 240 ? '...' : ''),
  };
};

export const generateMockHistory = (): TicketPrediction[] => {
  const samples = [
    {
      ticket_id: 'TKT-1001',
      subject: 'Unable to login to dashboard',
      body: 'User reports getting error 500 when trying to access the dashboard. Multiple attempts failed.',
      priority: 'high',
    },
    {
      ticket_id: 'TKT-1002',
      subject: 'Question about billing cycle',
      body: 'Customer inquiring about when the next billing cycle starts and payment methods.',
      priority: 'low',
    },
    {
      ticket_id: 'TKT-1003',
      subject: 'Feature request: Dark mode',
      body: 'Would like to see dark mode option in the application settings.',
      priority: 'low',
    },
    {
      ticket_id: 'TKT-1004',
      subject: 'Production API is down',
      body: 'Critical outage affecting all production API endpoints. Need immediate assistance.',
      priority: 'critical',
    },
  ];

  return samples.map((sample) => ({
    ticket_id: sample.ticket_id,
    subject: sample.subject,
    queue_pred: MOCK_QUEUES[Math.floor(Math.random() * MOCK_QUEUES.length)],
    type_pred: sample.priority === 'critical' ? 'Incident' : MOCK_TYPES[Math.floor(Math.random() * MOCK_TYPES.length)],
    priority_pred: sample.priority,
    timestamp: new Date(Date.now() - Math.random() * 86400000 * 7).toISOString(),
    confidences: {
      queue: { 'Technical Support': 0.85, 'Other': 0.15 },
      type: { 'Incident': 0.80, 'Other': 0.20 },
      priority: { [sample.priority]: 0.88, 'other': 0.12 },
    },
    clean_body: sample.body,
  }));
};

let mockDataStore: TicketPrediction[] = generateMockHistory();

export const getMockData = (): TicketPrediction[] => {
  return [...mockDataStore];
};

export const addMockPrediction = (prediction: TicketPrediction): void => {
  mockDataStore = [prediction, ...mockDataStore];
};

export const resetMockData = (): void => {
  mockDataStore = generateMockHistory();
};
