import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { submitTicket } from "@/lib/api";
import { sanitizeInput } from "@/lib/sanitize";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

const Index = () => {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isMockMode, setIsMockMode] = useState(false);
  
  const [formData, setFormData] = useState({
    ticket_id: '',
    language: 'en',
    subject: '',
    body: '',
  });

  const [errors, setErrors] = useState({
    ticket_id: '',
    subject: '',
    body: '',
  });

  const validateForm = (): boolean => {
    const newErrors = {
      ticket_id: '',
      subject: '',
      body: '',
    };

    if (!formData.ticket_id.trim()) {
      newErrors.ticket_id = 'Ticket ID is required';
    }

    if (!formData.subject.trim()) {
      newErrors.subject = 'Subject is required';
    } else if (formData.subject.length > 200) {
      newErrors.subject = 'Subject must be less than 200 characters';
    }

    if (!formData.body.trim()) {
      newErrors.body = 'Description is required';
    } else if (formData.body.length > 2000) {
      newErrors.body = 'Description must be less than 2000 characters';
    }

    setErrors(newErrors);
    return !Object.values(newErrors).some(error => error !== '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      const sanitizedData = {
        ticket_id: sanitizeInput(formData.ticket_id),
        language: formData.language,
        subject: sanitizeInput(formData.subject),
        body: sanitizeInput(formData.body),
      };

      const result = await submitTicket(sanitizedData);

      if (result.mockMode) {
        setIsMockMode(true);
        toast("Prediction failed. Showing mock result.");
      }

      navigate(`/dashboard?ticket_id=${encodeURIComponent(sanitizedData.ticket_id)}`);
    } catch (error) {
      toast.error("Failed to submit ticket");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Layout isMockMode={isMockMode}>
      <div className="mx-auto max-w-2xl">
        <Card className="shadow-premium-md">
          <CardHeader className="space-y-1 pb-8">
            <CardTitle className="text-2xl font-semibold tracking-tight">
              Create Support Ticket
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Submit a ticket to receive AI-powered routing predictions
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-8">
              <div className="space-y-2">
                <Label htmlFor="ticket_id">Customer Ticket ID</Label>
                <Input
                  id="ticket_id"
                  placeholder="e.g., TKT-1234"
                  value={formData.ticket_id}
                  onChange={(e) => setFormData({ ...formData, ticket_id: e.target.value })}
                  className={errors.ticket_id ? 'border-destructive' : ''}
                />
                {errors.ticket_id && (
                  <p className="text-xs text-destructive">{errors.ticket_id}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="language">Language</Label>
                <Select value={formData.language} onValueChange={(value) => setFormData({ ...formData, language: value })}>
                  <SelectTrigger id="language">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English (en)</SelectItem>
                    <SelectItem value="de">German (de)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="subject">Subject</Label>
                  <span className="text-xs text-muted-foreground">
                    {formData.subject.length}/200
                  </span>
                </div>
                <Input
                  id="subject"
                  placeholder="Brief description of the issue"
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  className={errors.subject ? 'border-destructive' : ''}
                  maxLength={200}
                />
                {errors.subject && (
                  <p className="text-xs text-destructive">{errors.subject}</p>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="body">Description</Label>
                  <span className="text-xs text-muted-foreground">
                    {formData.body.length}/2000
                  </span>
                </div>
                <Textarea
                  id="body"
                  placeholder="Detailed description of the issue, steps to reproduce, and any relevant information..."
                  value={formData.body}
                  onChange={(e) => setFormData({ ...formData, body: e.target.value })}
                  className={`min-h-[200px] resize-y ${errors.body ? 'border-destructive' : ''}`}
                  maxLength={2000}
                />
                {errors.body && (
                  <p className="text-xs text-destructive">{errors.body}</p>
                )}
              </div>

              <div className="flex justify-end pt-4">
                <Button
                  type="submit"
                  size="lg"
                  disabled={isSubmitting}
                  className="min-w-[180px] bg-accent-primary text-accent-primary-contrast hover:bg-accent-primary-hover"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    'Predict Routing'
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default Index;
