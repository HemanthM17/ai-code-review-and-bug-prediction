import { HistoryReportActions } from "@/components/HistoryReportActions";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  History,
  RefreshCw,
  FileCode,
  Gauge,
  ShieldAlert,
  Trophy,
  Loader2,
  AlertCircle,
  Search,
  SlidersHorizontal,
  RotateCcw
} from "lucide-react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription
} from "@/components/ui/card";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from "recharts";

import {
  getReviewHistory,
  type HistoryRecord
} from "@/services/historyApi";

interface ReviewHistoryProps {
  refreshKey?: number;
}

type SortOption =
  | "newest"
  | "oldest"
  | "highest"
  | "lowest";

const selectClass =
  "flex h-10 w-full rounded-md border border-input " +
  "bg-background px-3 py-2 text-sm";

function getLocalDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function ReviewHistory({
  refreshKey = 0
}: ReviewHistoryProps) {

  const [records, setRecords] =
    useState<HistoryRecord[]>([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] =
    useState<string | null>(null);

  // Search and filter states
  const [search, setSearch] = useState("");
  const [language, setLanguage] = useState("all");
  const [minScore, setMinScore] = useState("0");
  const [maxScore, setMaxScore] = useState("100");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [sortBy, setSortBy] =
    useState<SortOption>("newest");

  const loadHistory = useCallback(async () => {

    setLoading(true);
    setError(null);

    try {

      const history = await getReviewHistory();

      setRecords(history);

    } catch (err) {

      setRecords([]);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load review history."
      );

    } finally {

      setLoading(false);

    }

  }, []);

  useEffect(() => {

    void loadHistory();

  }, [loadHistory, refreshKey]);

  const minimum = minScore === "" ? 0 : Number(minScore);
  const maximum = maxScore === "" ? 100 : Number(maxScore);

  const invalidScoreRange =
    !Number.isFinite(minimum) ||
    !Number.isFinite(maximum) ||
    minimum < 0 ||
    maximum > 100 ||
    minimum > maximum;

  const invalidDateRange =
    Boolean(startDate && endDate && startDate > endDate);

  const filterError = invalidScoreRange
    ? "Enter a valid score range between 0 and 100."
    : invalidDateRange
    ? "Start date must not be after end date."
    : "";

  // Filter and sort saved reports
  const filteredRecords = useMemo(() => {

    if (filterError) {
      return [];
    }

    const query = search.trim().toLowerCase();

    const filtered = records.filter(record => {

      const searchableText =
        `review #${record.id} ${record.language}`
          .toLowerCase();

      const matchesSearch =
        !query || searchableText.includes(query);

      const matchesLanguage =
        language === "all" ||
        record.language.toLowerCase() === language;

      const matchesScore =
        record.quality_score >= minimum &&
        record.quality_score <= maximum;

      const localDate = getLocalDate(record.created_at);

      const matchesStartDate =
        !startDate ||
        Boolean(localDate && localDate >= startDate);

      const matchesEndDate =
        !endDate ||
        Boolean(localDate && localDate <= endDate);

      return (
        matchesSearch &&
        matchesLanguage &&
        matchesScore &&
        matchesStartDate &&
        matchesEndDate
      );

    });

    return filtered.sort((a, b) => {

      const newestFirst =
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime() ||
        b.id - a.id;

      switch (sortBy) {

        case "oldest":
          return -newestFirst;

        case "highest":
          return (
            b.quality_score - a.quality_score ||
            newestFirst
          );

        case "lowest":
          return (
            a.quality_score - b.quality_score ||
            newestFirst
          );

        default:
          return newestFirst;

      }

    });

  }, [
    records,
    search,
    language,
    minimum,
    maximum,
    startDate,
    endDate,
    sortBy,
    filterError
  ]);

  function resetFilters() {

    setSearch("");
    setLanguage("all");
    setMinScore("0");
    setMaxScore("100");
    setStartDate("");
    setEndDate("");
    setSortBy("newest");

  }

  const hasActiveFilters =
    search.trim() !== "" ||
    language !== "all" ||
    minimum !== 0 ||
    maximum !== 100 ||
    startDate !== "" ||
    endDate !== "" ||
    sortBy !== "newest";

  // Statistics for matching reports
  const total = filteredRecords.length;

  const averageScore = total
    ? Math.round(
        filteredRecords.reduce(
          (sum, record) => sum + record.quality_score,
          0
        ) / total
      )
    : 0;

  const bestScore = total
    ? Math.max(
        ...filteredRecords.map(
          record => record.quality_score
        )
      )
    : 0;

  const criticalCount = filteredRecords.reduce(
    (sum, record) => sum + record.critical_count,
    0
  );

  // Chart always uses chronological order
  const chartData = useMemo(() => {

    return [...filteredRecords]
      .sort((a, b) =>
        new Date(a.created_at).getTime() -
        new Date(b.created_at).getTime() ||
        a.id - b.id
      )
      .map(record => ({
        review: `#${record.id}`,
        score: record.quality_score,
        date: new Date(
          record.created_at
        ).toLocaleString()
      }));

  }, [filteredRecords]);

  const stats = [
    {
      label: "Matching Analyses",
      value: total,
      icon: FileCode
    },
    {
      label: "Average Quality",
      value: total ? `${averageScore}/100` : "N/A",
      icon: Gauge
    },
    {
      label: "Critical Issues",
      value: criticalCount,
      icon: ShieldAlert
    },
    {
      label: "Best Score",
      value: total ? `${bestScore}/100` : "N/A",
      icon: Trophy
    }
  ];

  return (

    <Card className="border-border/50 bg-card/50 mt-8">

      <CardHeader>

        <div className="flex items-center justify-between gap-4">

          <div>

            <CardTitle className="flex items-center gap-2">

              <History className="h-5 w-5 text-primary" />

              Review History

            </CardTitle>

            <CardDescription className="mt-2">

              Search, filter and track your saved code analyses.

            </CardDescription>

          </div>

          <Button
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => void loadHistory()}
          >

            <RefreshCw
              className={`h-4 w-4 mr-2 ${
                loading ? "animate-spin" : ""
              }`}
            />

            Refresh

          </Button>

        </div>

      </CardHeader>

      <CardContent className="space-y-6">

        {loading ? (

          <div className="flex items-center justify-center gap-3 py-12">

            <Loader2 className="h-5 w-5 animate-spin text-primary" />

            <span className="text-muted-foreground">

              Loading your review history...

            </span>

          </div>

        ) : error ? (

          <div className="flex items-center gap-3 text-destructive py-6">

            <AlertCircle className="h-5 w-5 shrink-0" />

            <p>{error}</p>

          </div>

        ) : (

          <>

            {/* SEARCH AND FILTERS */}

            <div className="rounded-xl border border-border bg-background/40 p-4 space-y-4">

              <div className="flex items-center justify-between gap-3 flex-wrap">

                <h3 className="font-semibold flex items-center gap-2">

                  <SlidersHorizontal className="h-4 w-4 text-primary" />

                  Search & Filters

                </h3>

                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!hasActiveFilters}
                  onClick={resetFilters}
                >

                  <RotateCcw className="h-4 w-4 mr-2" />

                  Reset Filters

                </Button>

              </div>

              <div className="relative">

                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />

                <Input
                  aria-label="Search review history"
                  placeholder="Search by review ID or language..."
                  value={search}
                  onChange={event =>
                    setSearch(event.target.value)
                  }
                  className="pl-10"
                />

              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">

                <label className="space-y-2">

                  <span className="text-sm font-medium">
                    Programming Language
                  </span>

                  <select
                    className={selectClass}
                    value={language}
                    onChange={event =>
                      setLanguage(event.target.value)
                    }
                  >

                    <option value="all">All Languages</option>
                    <option value="python">Python</option>
                    <option value="java">Java</option>

                  </select>

                </label>

                <label className="space-y-2">

                  <span className="text-sm font-medium">
                    Sort By
                  </span>

                  <select
                    className={selectClass}
                    value={sortBy}
                    onChange={event =>
                      setSortBy(event.target.value as SortOption)
                    }
                  >

                    <option value="newest">Newest First</option>
                    <option value="oldest">Oldest First</option>
                    <option value="highest">Highest Score</option>
                    <option value="lowest">Lowest Score</option>

                  </select>

                </label>

                <label className="space-y-2">

                  <span className="text-sm font-medium">
                    Minimum Score
                  </span>

                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={minScore}
                    onChange={event =>
                      setMinScore(event.target.value)
                    }
                  />

                </label>

                <label className="space-y-2">

                  <span className="text-sm font-medium">
                    Maximum Score
                  </span>

                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={maxScore}
                    onChange={event =>
                      setMaxScore(event.target.value)
                    }
                  />

                </label>

                <label className="space-y-2">

                  <span className="text-sm font-medium">
                    Start Date
                  </span>

                  <Input
                    type="date"
                    value={startDate}
                    onChange={event =>
                      setStartDate(event.target.value)
                    }
                  />

                </label>

                <label className="space-y-2">

                  <span className="text-sm font-medium">
                    End Date
                  </span>

                  <Input
                    type="date"
                    value={endDate}
                    onChange={event =>
                      setEndDate(event.target.value)
                    }
                  />

                </label>

              </div>

              {filterError && (

                <p
                  role="alert"
                  className="text-sm text-destructive"
                >

                  {filterError}

                </p>

              )}

              <div className="flex items-center justify-between flex-wrap gap-2">

                <p
                  className="text-sm text-muted-foreground"
                  aria-live="polite"
                >

                  Showing {total} of {records.length} loaded reviews

                </p>

                {hasActiveFilters && (

                  <Badge variant="outline">

                    Filters Active

                  </Badge>

                )}

              </div>

            </div>

            {/* STATISTICS */}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">

              {stats.map(stat => (

                <div
                  key={stat.label}
                  className="rounded-xl border border-border bg-background/50 p-4"
                >

                  <div className="flex items-center justify-between gap-2">

                    <p className="text-sm text-muted-foreground">

                      {stat.label}

                    </p>

                    <stat.icon className="h-5 w-5 text-primary" />

                  </div>

                  <p className="text-2xl font-bold mt-3">

                    {stat.value}

                  </p>

                </div>

              ))}

            </div>

            {total > 0 ? (

              <>

                {/* QUALITY TREND CHART */}

                <div className="rounded-xl border border-border p-4">

                  <h3 className="font-semibold mb-1">

                    Code Quality Trend

                  </h3>

                  <p className="text-xs text-muted-foreground mb-5">

                    Quality scores of matching reviews in chronological order.

                  </p>

                  <div className="h-[280px] w-full">

                    <ResponsiveContainer
                      width="100%"
                      height="100%"
                    >

                      <LineChart data={chartData}>

                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="hsl(var(--border))"
                        />

                        <XAxis
                          dataKey="review"
                          tick={{ fontSize: 12 }}
                          stroke="hsl(var(--muted-foreground))"
                        />

                        <YAxis
                          domain={[0, 100]}
                          stroke="hsl(var(--muted-foreground))"
                        />

                        <Tooltip
                          labelFormatter={label => `Review ${label}`}
                          contentStyle={{
                            backgroundColor: "hsl(var(--card))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: "8px",
                            color: "hsl(var(--foreground))"
                          }}
                        />

                        <Line
                          type="linear"
                          dataKey="score"
                          name="Quality Score"
                          stroke="hsl(var(--primary))"
                          strokeWidth={3}
                          dot={{ r: 4 }}
                          activeDot={{ r: 6 }}
                        />

                      </LineChart>

                    </ResponsiveContainer>

                  </div>

                </div>

                {/* FILTERED REVIEW LIST */}

                <div className="space-y-3">

                  <h3 className="font-semibold">

                    Review Reports ({total})

                  </h3>

                  {filteredRecords.map(record => (

                    <div
                      key={record.id}
                      className="rounded-xl border border-border p-4 bg-background/40"
                    >

                      <div className="flex items-center justify-between gap-4">

                        <div className="flex items-center gap-3">

                          <div className="p-3 rounded-lg bg-primary/10">

                            <FileCode className="h-5 w-5 text-primary" />

                          </div>

                          <div>

                            <div className="flex items-center gap-2 flex-wrap">

                              <span className="font-semibold">

                                Review #{record.id}

                              </span>

                              <Badge variant="outline">

                                {record.language.toUpperCase()}

                              </Badge>

                            </div>

                            <p className="text-xs text-muted-foreground mt-1">

                              {new Date(
                                record.created_at
                              ).toLocaleString()}

                            </p>

                          </div>

                        </div>

                        <div className="text-right">

                          <p className={`text-2xl font-bold ${
                            record.quality_score >= 80
                              ? "text-green-500"
                              : record.quality_score >= 60
                              ? "text-yellow-500"
                              : "text-red-500"
                          }`}>

                            {record.quality_score}

                          </p>

                          <p className="text-xs text-muted-foreground">

                            Quality Score

                          </p>

                        </div>

                      </div>

                      <div className="flex flex-wrap gap-4 mt-4 text-sm">

                        <span className="text-red-500">

                          {record.critical_count} Critical

                        </span>

                        <span className="text-yellow-500">

                          {record.warning_count} Warnings

                        </span>

                        <span className="text-muted-foreground">

                          {record.info_count} Info

                        </span>

                      </div>

                      <HistoryReportActions
                        reviewId={record.id}
                        onDeleted={(id) => {
                          setRecords(previous =>
                            previous.filter(
                              item => item.id !== id
                            )
                          );

                          void loadHistory();
                        }}
                      />


                    </div>

                  ))}

                </div>

              </>

            ) : (

              <div className="text-center py-12">

                <History className="h-12 w-12 mx-auto text-muted-foreground mb-4" />

                <h3 className="font-semibold">

                  {records.length === 0
                    ? "No saved reviews yet"
                    : "No matching reviews"}

                </h3>

                <p className="text-sm text-muted-foreground mt-2">

                  {records.length === 0
                    ? "Analyze Python or Java code to build your review history."
                    : "Try changing your search or filter settings."}

                </p>

                {hasActiveFilters && (

                  <Button
                    variant="outline"
                    className="mt-4"
                    onClick={resetFilters}
                  >

                    <RotateCcw className="h-4 w-4 mr-2" />

                    Clear Filters

                  </Button>

                )}

              </div>

            )}

            <p className="text-xs text-muted-foreground">

              Statistics reflect matching reports from up to
              100 recent saved analyses. Dates use your local
              timezone. Quality scores are client-reported
              heuristic estimates and do not guarantee code
              correctness or security.

            </p>

          </>

        )}

      </CardContent>

    </Card>

  );

}
