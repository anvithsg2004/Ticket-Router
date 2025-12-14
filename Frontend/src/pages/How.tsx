import { useNavigate } from "react-router-dom";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import CodeBlock from "@/components/CodeBlock";
import { FileText, Zap, Brain, Database, ArrowRight } from "lucide-react";

const How = () => {
  const navigate = useNavigate();

  const steps = [
    {
      icon: FileText,
      title: "1. Submit Ticket",
      description: "Form captures essential ticket information from the support agent or customer.",
      detail: "The frontend collects Ticket ID, Language (en/de), Subject, and Body. All inputs are validated and sanitized before submission.",
    },
    {
      icon: Zap,
      title: "2. Preprocess",
      description: "Text is structured exactly like training data for optimal model performance.",
      detail: "Build text_combined with special tokens: [LANG=xx] [SUBJECT] ... [/SUBJECT] [BODY] ... [/BODY]",
    },
    {
      icon: Brain,
      title: "3. Predict",
      description: "Multi-task XLM-RoBERTa model generates predictions across three heads.",
      detail: "Tokenize with saved tokenizer, run best_model checkpoint (MultiTaskXLMR). Three classification heads: queue, type, and priority with softmax confidences.",
    },
    {
      icon: Database,
      title: "4. Persist & Present",
      description: "Results are saved and displayed in the dashboard with confidence scores.",
      detail: "Record stored in-memory or sqlite. Dashboard shows hero card for latest prediction, filterable history table, and interactive confidence visualization.",
    },
  ];

  const requestExample = `{
  "ticket_id": "TKT-2024-001",
  "language": "en",
  "subject": "Unable to access dashboard",
  "body": "User reports error 500 when attempting to login to the main dashboard. Multiple retry attempts have failed. This is affecting their ability to complete critical work."
}`;

  const responseExample = `{
  "ticket_id": "TKT-2024-001",
  "subject": "Unable to access dashboard",
  "queue_pred": "Technical Support",
  "type_pred": "Incident",
  "priority_pred": "high",
  "timestamp": "2024-01-15T14:30:00Z",
  "confidences": {
    "queue": {
      "Technical Support": 0.87,
      "Customer Success": 0.09,
      "Other": 0.04
    },
    "type": {
      "Incident": 0.82,
      "Request": 0.12,
      "Problem": 0.06
    },
    "priority": {
      "high": 0.91,
      "critical": 0.06,
      "medium": 0.03
    }
  },
  "clean_body": "User reports error 500 when attempting to login..."
}`;

  const resultsExample = `[
  {
    "ticket_id": "TKT-2024-001",
    "subject": "Unable to access dashboard",
    "queue_pred": "Technical Support",
    "type_pred": "Incident",
    "priority_pred": "high",
    "timestamp": "2024-01-15T14:30:00Z",
    "confidences": { ... },
    "clean_body": "User reports error 500..."
  },
  ...
]`;

  return (
    <Layout>
      <div className="space-y-24">
        {/* Hero Section */}
        <section className="text-center space-y-8 py-12">
          <div className="space-y-4">
            <h1 className="text-5xl font-bold tracking-tight">
              How Ticket Router Works
            </h1>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
              AI-powered support ticket triage using multi-task learning to predict queue, type, and priority with confidence scores.
            </p>
          </div>
          <div className="flex items-center justify-center gap-4">
            <Button
              size="lg"
              onClick={() => navigate('/')}
              className="bg-accent-primary text-accent-primary-contrast hover:bg-accent-primary-hover gap-2"
            >
              Try it now
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => navigate('/dashboard')}
            >
              View Dashboard
            </Button>
          </div>
        </section>

        {/* Visual Stepper */}
        <section className="space-y-8">
          <h2 className="text-3xl font-bold text-center">The Process</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map((step, index) => {
              const Icon = step.icon;
              return (
                <Card key={index} className="shadow-premium group hover:shadow-premium-md transition-all duration-300 hover:-translate-y-1">
                  <CardContent className="p-6 space-y-4">
                    <div className="h-12 w-12 rounded-2xl bg-accent-primary-soft flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                      <Icon className="h-6 w-6 text-accent-primary transition-transform duration-300 group-hover:rotate-12" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-semibold text-lg">{step.title}</h3>
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        {step.description}
                      </p>
                      <p className="text-xs text-muted-foreground pt-2 border-t border-border">
                        {step.detail}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Payload Example */}
        <section className="space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-3xl font-bold">Request Format</h2>
            <p className="text-muted-foreground">
              Submit tickets via POST to /predict endpoint
            </p>
          </div>
          <CodeBlock
            title="POST /predict - Request Body"
            code={requestExample}
            language="json"
          />
        </section>

        {/* API Contracts */}
        <section className="space-y-12">
          <div className="text-center space-y-2">
            <h2 className="text-3xl font-bold">API Contracts</h2>
            <p className="text-muted-foreground">
              Clear endpoints for prediction and retrieval
            </p>
          </div>

          <div className="grid gap-8">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-accent-success-soft text-accent-success px-3 py-1 text-xs font-bold">
                  POST
                </span>
                <code className="text-sm font-mono text-foreground">/predict</code>
              </div>
              <CodeBlock
                title="Response"
                code={responseExample}
                language="json"
              />
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-accent-primary-soft text-accent-primary px-3 py-1 text-xs font-bold">
                  GET
                </span>
                <code className="text-sm font-mono text-foreground">/results</code>
              </div>
              <CodeBlock
                title="Response - Array of Predictions"
                code={resultsExample}
                language="json"
              />
            </div>
          </div>
        </section>

        {/* Architecture */}
        <section className="space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-3xl font-bold">Architecture</h2>
            <p className="text-muted-foreground">
              Full-stack solution with React frontend and model-serving backend
            </p>
          </div>
          <Card className="shadow-premium-md">
            <CardContent className="p-8">
              <div className="grid md:grid-cols-3 gap-8">
                <div className="space-y-3">
                  <div className="h-10 w-10 rounded-xl bg-accent-primary-soft flex items-center justify-center">
                    <span className="text-accent-primary font-bold">F</span>
                  </div>
                  <h3 className="font-semibold">Frontend</h3>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• React + TypeScript</li>
                    <li>• Tailwind CSS</li>
                    <li>• React Router (3 pages)</li>
                    <li>• Form validation & sanitization</li>
                  </ul>
                </div>
                <div className="space-y-3">
                  <div className="h-10 w-10 rounded-xl bg-accent-primary-soft flex items-center justify-center">
                    <span className="text-accent-primary font-bold">B</span>
                  </div>
                  <h3 className="font-semibold">Backend</h3>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• FastAPI or Flask</li>
                    <li>• POST /predict endpoint</li>
                    <li>• GET /results endpoint</li>
                    <li>• In-memory or SQLite storage</li>
                  </ul>
                </div>
                <div className="space-y-3">
                  <div className="h-10 w-10 rounded-xl bg-accent-primary-soft flex items-center justify-center">
                    <span className="text-accent-primary font-bold">M</span>
                  </div>
                  <h3 className="font-semibold">Model</h3>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• XLM-RoBERTa base</li>
                    <li>• Multi-task heads (3)</li>
                    <li>• Saved tokenizer</li>
                    <li>• Checkpoint loader</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Mock Mode & Privacy */}
        <section className="space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-3xl font-bold">Mock Mode & Privacy</h2>
            <p className="text-muted-foreground">
              Offline demo capabilities with robust security
            </p>
          </div>
          <Card className="shadow-premium-md">
            <CardContent className="p-8 space-y-6">
              <div className="space-y-3">
                <h3 className="font-semibold text-lg">Automatic Fallback</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  When the backend API is unavailable (CORS errors, offline, etc.), the app automatically 
                  switches to mock mode. Predictions are generated in-memory with deterministic but realistic 
                  values, allowing full UI demonstration without a live backend.
                </p>
              </div>
              <div className="space-y-3">
                <h3 className="font-semibold text-lg">Data Sanitization</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  All user inputs are sanitized to prevent XSS attacks. HTML tags are stripped, whitespace 
                  is normalized, and text is properly escaped. The app never renders raw HTML from server 
                  responses—only cleaned, truncated previews are displayed.
                </p>
              </div>
              <div className="space-y-3">
                <h3 className="font-semibold text-lg">Security Best Practices</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Input validation enforces length limits (Subject: 200 chars, Body: 2000 chars). 
                  Character counters provide real-time feedback. All API payloads are validated before 
                  transmission to prevent injection attacks.
                </p>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Quick Links */}
        <section className="py-12">
          <Card className="shadow-premium-md bg-accent-primary-soft/50 border-accent-primary/20">
            <CardContent className="p-12">
              <div className="text-center space-y-8">
                <h2 className="text-2xl font-bold">Ready to get started?</h2>
                <div className="flex flex-wrap items-center justify-center gap-4">
                  <Button
                    size="lg"
                    onClick={() => navigate('/')}
                    className="bg-accent-primary text-accent-primary-contrast hover:bg-accent-primary-hover"
                  >
                    Create New Ticket
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    onClick={() => navigate('/dashboard')}
                  >
                    View Dashboard
                  </Button>
                  <Button
                    size="lg"
                    variant="ghost"
                    onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  >
                    Back to Top
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>
      </div>
    </Layout>
  );
};

export default How;
