import { useEffect, useState, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import PriorityBadge from "@/components/PriorityBadge";
import ConfidenceBar from "@/components/ConfidenceBar";
import {
  getResults,
  getLabelOptions,
  updateTicketLabels,
} from "@/lib/api";
import { TicketPrediction } from "@/lib/mockData";
import { RefreshCw, Search, X, ChevronLeft, ChevronRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

// charts
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
} from "recharts";

const ITEMS_PER_PAGE = 15;

const DONUT_COLORS = [
  "hsl(var(--accent-primary))",
  "hsl(var(--accent-primary) / 0.8)",
  "hsl(var(--accent-primary) / 0.6)",
  "hsl(var(--accent-primary) / 0.4)",
  "hsl(var(--accent-primary) / 0.25)",
];

type Timeframe = "today" | "week" | "all";

type DailyCount = {
  date: string;
  count: number;
};

function buildDailyCounts(records: TicketPrediction[]): DailyCount[] {
  const map: Record<string, number> = {};
  records.forEach((r) => {
    if (!r.timestamp) return;
    const d = new Date(r.timestamp);
    if (Number.isNaN(d.getTime())) return;
    const key = d.toISOString().slice(0, 10); // YYYY-MM-DD
    map[key] = (map[key] || 0) + 1;
  });
  return Object.entries(map)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, count]) => ({ date, count }));
}

function filterDaily(data: DailyCount[], mode: Timeframe): DailyCount[] {
  if (mode === "all") return data;
  const now = new Date();
  const todayKey = now.toISOString().slice(0, 10);

  if (mode === "today") {
    return data.filter((d) => d.date === todayKey);
  }

  const sevenDaysAgo = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - 6
  );
  const startKey = sevenDaysAgo.toISOString().slice(0, 10);
  return data.filter((d) => d.date >= startKey && d.date <= todayKey);
}

function makeDistribution(
  records: TicketPrediction[],
  key: "queue_pred" | "type_pred" | "priority_pred"
) {
  const counts: Record<string, number> = {};
  records.forEach((r) => {
    const val = r[key];
    if (!val) return;
    counts[val] = (counts[val] || 0) + 1;
  });
  return Object.entries(counts).map(([name, value]) => ({ name, value }));
}

function computeAverageConfidence(
  records: TicketPrediction[]
): number | undefined {
  let sum = 0;
  let n = 0;

  records.forEach((r) => {
    const c = r.confidences;
    if (!c) return;
    const qp = c.queue?.[r.queue_pred];
    const tp = c.type?.[r.type_pred];
    const pp = c.priority?.[r.priority_pred];
    [qp, tp, pp].forEach((p) => {
      if (typeof p === "number" && !Number.isNaN(p)) {
        sum += p;
        n += 1;
      }
    });
  });

  return n ? sum / n : undefined;
}

const Dashboard = () => {
  const [searchParams] = useSearchParams();
  const highlightTicketId = searchParams.get("ticket_id");

  const [predictions, setPredictions] = useState<TicketPrediction[]>([]);
  const [filteredPredictions, setFilteredPredictions] =
    useState<TicketPrediction[]>([]);
  const [loading, setLoading] = useState(true);
  const [isMockMode, setIsMockMode] = useState(false);

  const [queueFilter, setQueueFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const [timeframe, setTimeframe] = useState<Timeframe>("week");
  const [labelOptions, setLabelOptions] = useState<{
    queues: string[];
    types: string[];
    priorities: string[];
  }>({
    queues: [],
    types: [],
    priorities: [],
  });

  const fetchData = async () => {
    setLoading(true);
    const result = await getResults();
    setPredictions(result.data);
    setIsMockMode(result.mockMode);

    if (!result.mockMode) {
      const options = await getLabelOptions();
      if (options) {
        setLabelOptions(options);
      }
    } else {
      const queues = Array.from(new Set(result.data.map((p) => p.queue_pred)));
      const types = Array.from(new Set(result.data.map((p) => p.type_pred)));
      const priorities = Array.from(
        new Set(result.data.map((p) => p.priority_pred))
      );
      setLabelOptions({ queues, types, priorities });
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    let filtered = [...predictions];

    if (queueFilter !== "all") {
      filtered = filtered.filter((p) => p.queue_pred === queueFilter);
    }

    if (priorityFilter !== "all") {
      filtered = filtered.filter((p) => p.priority_pred === priorityFilter);
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.ticket_id.toLowerCase().includes(query) ||
          p.subject.toLowerCase().includes(query)
      );
    }

    setFilteredPredictions(filtered);
    setCurrentPage(1);
  }, [predictions, queueFilter, priorityFilter, searchQuery]);

  const uniqueQueues =
    labelOptions.queues.length > 0
      ? labelOptions.queues
      : Array.from(new Set(predictions.map((p) => p.queue_pred)));
  const priorities =
    labelOptions.priorities.length > 0
      ? labelOptions.priorities
      : ["very_low", "low", "medium", "high", "critical"];

  const latestPrediction = highlightTicketId
    ? predictions.find((p) => p.ticket_id === highlightTicketId) ||
    predictions[0]
    : predictions[0];

  const activeFilterCount = [
    queueFilter !== "all",
    priorityFilter !== "all",
    searchQuery.trim() !== "",
  ].filter(Boolean).length;

  const clearFilters = () => {
    setQueueFilter("all");
    setPriorityFilter("all");
    setSearchQuery("");
  };

  const handleLabelChange = async (
    ticketId: string,
    field: "queue_pred" | "type_pred" | "priority_pred",
    value: string
  ) => {
    setPredictions((prev) =>
      prev.map((p) =>
        p.ticket_id === ticketId ? { ...p, [field]: value } : p
      )
    );

    try {
      const payload: any = { ticket_id: ticketId };
      if (field === "queue_pred") payload.queue_pred = value;
      if (field === "type_pred") payload.type_pred = value;
      if (field === "priority_pred") payload.priority_pred = value;

      await updateTicketLabels(payload);
      toast.success("Label updated");
    } catch (error) {
      toast.error("Failed to save change");
      fetchData();
    }
  };

  const totalPages = Math.ceil(filteredPredictions.length / ITEMS_PER_PAGE);
  const paginatedData = filteredPredictions.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  };

  const totalTickets = predictions.length;
  const avgConfidence = useMemo(
    () => computeAverageConfidence(predictions),
    [predictions]
  );

  const dailyAll = useMemo(
    () => buildDailyCounts(predictions),
    [predictions]
  );
  const dailyFiltered = useMemo(
    () => filterDaily(dailyAll, timeframe),
    [dailyAll, timeframe]
  );

  const queueDist = useMemo(
    () => makeDistribution(predictions, "queue_pred"),
    [predictions]
  );
  const typeDist = useMemo(
    () => makeDistribution(predictions, "type_pred"),
    [predictions]
  );
  const priorityDist = useMemo(
    () => makeDistribution(predictions, "priority_pred"),
    [predictions]
  );

  const activeQueuesCount = new Set(
    predictions.map((p) => p.queue_pred)
  ).size;

  return (
    <Layout isMockMode={isMockMode}>
      <div className="space-y-10">
        {/* Latest prediction summary */}
        {loading ? (
          <Card className="shadow-premium-md">
            <CardHeader className="pb-6">
              <Skeleton className="h-6 w-40" />
            </CardHeader>
            <CardContent className="space-y-4">
              <Skeleton className="h-6 w-64" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <div className="grid gap-4 md:grid-cols-3">
                <Skeleton className="h-20" />
                <Skeleton className="h-20" />
                <Skeleton className="h-20" />
              </div>
            </CardContent>
          </Card>
        ) : latestPrediction ? (
          <Card className="shadow-premium-md">
            <CardHeader className="pb-6">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <CardTitle className="text-lg font-medium text-muted-foreground">
                    Latest Prediction
                  </CardTitle>
                  <div className="flex items-center gap-3">
                    <Badge variant="outline" className="font-mono">
                      {latestPrediction.ticket_id}
                    </Badge>
                    <span className="text-sm text-muted-foreground">
                      {formatTimestamp(latestPrediction.timestamp)}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => (window.location.href = "/")}
                  >
                    Create New Ticket
                  </Button>
                  <Button variant="ghost" size="sm" onClick={fetchData}>
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <h3 className="text-xl font-semibold">
                  {latestPrediction.subject}
                </h3>
                <p className="text-sm text-muted-foreground line-clamp-3">
                  {latestPrediction.body}
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div className="rounded-xl border border-border bg-bg-soft p-4">
                  <div className="text-xs font-medium text-muted-foreground">
                    Queue
                  </div>
                  <div className="mt-1 text-base font-semibold">
                    {latestPrediction.queue_pred}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-bg-soft p-4">
                  <div className="text-xs font-medium text-muted-foreground">
                    Type
                  </div>
                  <div className="mt-1 text-base font-semibold">
                    {latestPrediction.type_pred}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-bg-soft p-4">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-medium text-muted-foreground">
                      Priority
                    </div>
                    <PriorityBadge priority={latestPrediction.priority_pred} />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Higher priority tickets should be routed faster.
                  </p>
                </div>
              </div>

              {latestPrediction.confidences && (
                <div className="space-y-4 rounded-xl border border-border bg-bg-soft p-6">
                  <h4 className="text-sm font-medium">Confidence Scores</h4>
                  <div className="space-y-3">
                    {latestPrediction.confidences.queue && (
                      <ConfidenceBar
                        label="Queue"
                        confidences={latestPrediction.confidences.queue}
                      />
                    )}
                    {latestPrediction.confidences.type && (
                      <ConfidenceBar
                        label="Type"
                        confidences={latestPrediction.confidences.type}
                      />
                    )}
                    {latestPrediction.confidences.priority && (
                      <ConfidenceBar
                        label="Priority"
                        confidences={latestPrediction.confidences.priority}
                      />
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card className="shadow-premium-md">
            <CardContent className="py-16 text-center">
              <p className="text-muted-foreground">
                No tickets yet. Submit your first prediction.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Analytics section */}
        {!loading && predictions.length > 0 && (
          <div className="space-y-6">
            {/* KPI cards */}
            <div className="grid gap-4 md:grid-cols-3">
              <Card className="shadow-premium border-border/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Total Tickets Routed
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-semibold tracking-tight">
                    {totalTickets.toLocaleString()}
                  </div>
                </CardContent>
              </Card>

              <Card className="shadow-premium border-border/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Average Model Confidence
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-semibold tracking-tight">
                    {avgConfidence !== undefined
                      ? `${(avgConfidence * 100).toFixed(1)}%`
                      : "—"}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Mean probability assigned to the predicted queue, type, and
                    priority.
                  </p>
                </CardContent>
              </Card>

              <Card className="shadow-premium border-border/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Active Queues
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-semibold tracking-tight">
                    {activeQueuesCount}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Distinct queues that received tickets.
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Line chart + main donut */}
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="shadow-premium border-border/60 lg:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Tickets Over Time
                  </CardTitle>
                  <div className="flex items-center gap-1 rounded-full bg-background/80 border border-border/60 px-1 py-1 text-xs">
                    {[
                      { id: "today", label: "Today" },
                      { id: "week", label: "This Week" },
                      { id: "all", label: "All" },
                    ].map((t) => (
                      <Button
                        key={t.id}
                        size="sm"
                        variant={timeframe === t.id ? "default" : "ghost"}
                        className={`h-7 rounded-full px-3 text-[11px] ${timeframe === t.id
                          ? "bg-accent-primary text-primary-foreground"
                          : "text-muted-foreground"
                          }`}
                        onClick={() => setTimeframe(t.id as Timeframe)}
                      >
                        {t.label}
                      </Button>
                    ))}
                  </div>
                </CardHeader>
                <CardContent className="h-64">
                  {dailyFiltered.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                      Not enough data yet.
                    </div>
                  ) : (
                    <ChartContainer
                      className="h-full w-full"
                      config={{
                        count: {
                          label: "Tickets",
                          color: "hsl(var(--accent-primary))",
                        },
                      }}
                    >
                      <ResponsiveContainer>
                        <LineChart data={dailyFiltered}>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="date"
                            tickLine={false}
                            axisLine={false}
                            tickMargin={8}
                            fontSize={11}
                          />
                          <YAxis
                            allowDecimals={false}
                            tickLine={false}
                            axisLine={false}
                            tickMargin={8}
                            fontSize={11}
                          />
                          <ChartTooltip
                            content={<ChartTooltipContent />}
                          />
                          <Line
                            type="monotone"
                            dataKey="count"
                            stroke="hsl(var(--accent-primary))"
                            strokeWidth={2.3}
                            dot={{ r: 2.5 }}
                            activeDot={{ r: 4 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </ChartContainer>
                  )}
                </CardContent>
              </Card>

              <Card className="shadow-premium border-border/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Queue Distribution
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {queueDist.length === 0 ? (
                    <div className="text-sm text-muted-foreground">
                      No tickets yet.
                    </div>
                  ) : (
                    <>
                      <ChartContainer
                        className="h-40 w-full"
                        config={{
                          value: {
                            label: "Tickets",
                            color: "hsl(var(--accent-primary))",
                          },
                        }}
                      >
                        <ResponsiveContainer>
                          <PieChart>
                            <ChartTooltip
                              content={<ChartTooltipContent />}
                            />
                            <Pie
                              data={queueDist}
                              dataKey="value"
                              nameKey="name"
                              innerRadius="60%"
                              outerRadius="90%"
                              paddingAngle={2}
                            >
                              {queueDist.map((entry, index) => (
                                <Cell
                                  key={entry.name}
                                  fill={
                                    DONUT_COLORS[index % DONUT_COLORS.length]
                                  }
                                />
                              ))}
                            </Pie>
                          </PieChart>
                        </ResponsiveContainer>
                      </ChartContainer>
                      <div className="space-y-1 text-xs text-muted-foreground">
                        {queueDist.map((q) => (
                          <div
                            key={q.name}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="truncate">{q.name}</span>
                            <span className="font-mono">
                              {q.value.toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Additional donuts */}
            <div className="grid gap-4 md:grid-cols-2">
              <Card className="shadow-premium border-border/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Type Distribution
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {typeDist.length === 0 ? (
                    <div className="text-sm text-muted-foreground">
                      No tickets yet.
                    </div>
                  ) : (
                    <>
                      <ChartContainer
                        className="h-40 w-full"
                        config={{
                          value: {
                            label: "Tickets",
                            color: "hsl(var(--accent-primary))",
                          },
                        }}
                      >
                        <ResponsiveContainer>
                          <PieChart>
                            <ChartTooltip
                              content={<ChartTooltipContent />}
                            />
                            <Pie
                              data={typeDist}
                              dataKey="value"
                              nameKey="name"
                              innerRadius="60%"
                              outerRadius="90%"
                              paddingAngle={2}
                            >
                              {typeDist.map((entry, index) => (
                                <Cell
                                  key={entry.name}
                                  fill={
                                    DONUT_COLORS[index % DONUT_COLORS.length]
                                  }
                                />
                              ))}
                            </Pie>
                          </PieChart>
                        </ResponsiveContainer>
                      </ChartContainer>
                      <div className="space-y-1 text-xs text-muted-foreground">
                        {typeDist.map((q) => (
                          <div
                            key={q.name}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="truncate">{q.name}</span>
                            <span className="font-mono">
                              {q.value.toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

              <Card className="shadow-premium border-border/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Priority Distribution
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {priorityDist.length === 0 ? (
                    <div className="text-sm text-muted-foreground">
                      No tickets yet.
                    </div>
                  ) : (
                    <>
                      <ChartContainer
                        className="h-40 w-full"
                        config={{
                          value: {
                            label: "Tickets",
                            color: "hsl(var(--accent-primary))",
                          },
                        }}
                      >
                        <ResponsiveContainer>
                          <PieChart>
                            <ChartTooltip
                              content={<ChartTooltipContent />}
                            />
                            <Pie
                              data={priorityDist}
                              dataKey="value"
                              nameKey="name"
                              innerRadius="60%"
                              outerRadius="90%"
                              paddingAngle={2}
                            >
                              {priorityDist.map((entry, index) => (
                                <Cell
                                  key={entry.name}
                                  fill={
                                    DONUT_COLORS[index % DONUT_COLORS.length]
                                  }
                                />
                              ))}
                            </Pie>
                          </PieChart>
                        </ResponsiveContainer>
                      </ChartContainer>
                      <div className="space-y-1 text-xs text-muted-foreground">
                        {priorityDist.map((q) => (
                          <div
                            key={q.name}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="truncate">{q.name}</span>
                            <span className="font-mono">
                              {q.value.toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* Ticket history table */}
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold tracking-tight">
              Ticket History
            </h2>
            {activeFilterCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="gap-2"
              >
                <X className="h-4 w-4" />
                Clear filters ({activeFilterCount})
              </Button>
            )}
          </div>

          {/* Filters */}
          <Card className="shadow-premium border-border/60">
            <CardContent className="space-y-4 pt-4">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="flex items-center gap-3">
                  <div className="relative w-full md:w-64">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Search by ticket ID or subject..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="h-9 pl-9"
                    />
                    {searchQuery && (
                      <button
                        className="absolute right-3 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-bg-soft text-muted-foreground hover:bg-bg-subtle"
                        onClick={() => setSearchQuery("")}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      Queue:
                    </span>
                    <Button
                      size="sm"
                      variant={queueFilter === "all" ? "default" : "outline"}
                      onClick={() => setQueueFilter("all")}
                      className="h-8 rounded-full px-3 text-xs"
                    >
                      All
                    </Button>
                    {uniqueQueues.map((queue) => (
                      <Button
                        key={queue}
                        size="sm"
                        variant={queueFilter === queue ? "default" : "outline"}
                        onClick={() => setQueueFilter(queue)}
                        className="h-8 rounded-full px-3 text-xs"
                      >
                        {queue}
                      </Button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      Priority:
                    </span>
                    <Button
                      size="sm"
                      variant={
                        priorityFilter === "all" ? "default" : "outline"
                      }
                      onClick={() => setPriorityFilter("all")}
                      className="h-8 rounded-full px-3 text-xs"
                    >
                      All
                    </Button>
                    {priorities.map((priority) => (
                      <Button
                        key={priority}
                        size="sm"
                        variant={
                          priorityFilter === priority ? "default" : "outline"
                        }
                        onClick={() => setPriorityFilter(priority)}
                        className="h-8 rounded-full px-3 text-xs"
                      >
                        {priority.replace("_", " ")}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Table */}
          <Card className="shadow-premium border-border/60">
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full border-t border-border/60">
                  <thead>
                    <tr className="border-b border-border/60 bg-bg-soft/80">
                      <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Ticket ID
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Subject
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Queue
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Type
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Priority
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Timestamp
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <tr key={i} className="border-b border-border/60">
                          <td className="px-6 py-4">
                            <Skeleton className="h-4 w-24" />
                          </td>
                          <td className="px-6 py-4">
                            <Skeleton className="h-4 w-48" />
                          </td>
                          <td className="px-6 py-4">
                            <Skeleton className="h-4 w-32" />
                          </td>
                          <td className="px-6 py-4">
                            <Skeleton className="h-4 w-24" />
                          </td>
                          <td className="px-6 py-4">
                            <Skeleton className="h-6 w-20" />
                          </td>
                          <td className="px-6 py-4">
                            <Skeleton className="h-4 w-32" />
                          </td>
                        </tr>
                      ))
                    ) : paginatedData.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-6 py-16 text-center text-sm text-muted-foreground"
                        >
                          No tickets found matching your filters.
                        </td>
                      </tr>
                    ) : (
                      paginatedData.map((prediction) => (
                        <tr
                          key={prediction.ticket_id}
                          className={`border-b border-border transition-all duration-200 
                          hover:bg-bg-soft hover:-translate-y-[1px] hover:shadow-premium
                          ${prediction.ticket_id === highlightTicketId
                              ? "bg-accent-primary-soft/30"
                              : ""
                            }
                        `}
                        >
                          <td className="px-6 py-4">
                            <code className="text-sm font-mono">
                              {prediction.ticket_id}
                            </code>
                          </td>
                          <td className="px-6 py-4">
                            <div className="max-w-md truncate text-sm">
                              {prediction.subject}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <Select
                              value={prediction.queue_pred}
                              onValueChange={(value) =>
                                handleLabelChange(
                                  prediction.ticket_id,
                                  "queue_pred",
                                  value
                                )
                              }
                            >
                              <SelectTrigger className="w-[180px]">
                                <SelectValue placeholder="Select queue" />
                              </SelectTrigger>
                              <SelectContent>
                                {uniqueQueues.map((q) => (
                                  <SelectItem key={q} value={q}>
                                    {q}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="px-6 py-4">
                            <Select
                              value={prediction.type_pred}
                              onValueChange={(value) =>
                                handleLabelChange(
                                  prediction.ticket_id,
                                  "type_pred",
                                  value
                                )
                              }
                            >
                              <SelectTrigger className="w-[160px]">
                                <SelectValue placeholder="Select type" />
                              </SelectTrigger>
                              <SelectContent>
                                {(labelOptions.types.length > 0
                                  ? labelOptions.types
                                  : Array.from(
                                    new Set(
                                      predictions.map((p) => p.type_pred)
                                    )
                                  )
                                ).map((t) => (
                                  <SelectItem key={t} value={t}>
                                    {t}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="px-6 py-4">
                            <Select
                              value={prediction.priority_pred}
                              onValueChange={(value) =>
                                handleLabelChange(
                                  prediction.ticket_id,
                                  "priority_pred",
                                  value
                                )
                              }
                            >
                              <SelectTrigger className="w-[140px]">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {priorities.map((p) => (
                                  <SelectItem key={p} value={p}>
                                    <PriorityBadge priority={p} />
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="px-6 py-4">
                            <span className="text-sm text-muted-foreground">
                              {formatTimestamp(prediction.timestamp)}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {!loading && filteredPredictions.length > ITEMS_PER_PAGE && (
                <div className="flex items-center justify-between border-t border-border px-6 py-4">
                  <div className="text-sm text-muted-foreground">
                    Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1} to{" "}
                    {Math.min(
                      currentPage * ITEMS_PER_PAGE,
                      filteredPredictions.length
                    )}{" "}
                    of {filteredPredictions.length} tickets
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={currentPage === 1}
                      onClick={() =>
                        setCurrentPage((prev) => Math.max(1, prev - 1))
                      }
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="text-xs text-muted-foreground">
                      Page {currentPage} of {totalPages}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={currentPage === totalPages}
                      onClick={() =>
                        setCurrentPage((prev) =>
                          Math.min(totalPages, prev + 1)
                        )
                      }
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
};

export default Dashboard;
