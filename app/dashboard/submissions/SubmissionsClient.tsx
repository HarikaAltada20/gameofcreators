
"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { SubmissionWithContest, CpmContestDetails } from "@/types/supabase";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  EnhancedTabs as Tabs,
  EnhancedTabsContent as TabsContent,
  EnhancedTabsList as TabsList,
  EnhancedTabsTrigger as TabsTrigger,
} from "@/components/ui/enhanced-tabs";
import { ExternalLink, Filter, Video, AlertCircle, Info, ArrowRight, Search, Layers, Clock, CheckCircle2, XCircle, History, DollarSign, Menu, MoreVertical, Eye } from "lucide-react";
import Image from "next/image";
import React from "react";
import { centsToDollars } from "@/lib/currency-utils";
import { getFullRejectionDetails } from "@/lib/submission-metadata";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { CalendarIcon } from "lucide-react";
import { subDays, subWeeks, subMonths, subYears, startOfToday, format } from "date-fns";
import { DateRange } from "react-day-picker";

// Map human-readable rejection reason labels to their descriptions (new canonical set only)
const REJECTION_REASON_DESCRIPTIONS: Record<string, string> = {
  "Contest brief or rules not followed":
    "Submission does not follow the contest brief or rules",
  "Terms & Conditions violation":
    "Violates the platform or contest terms and conditions",
  "Inappropriate content":
    "Content contains inappropriate, offensive, or unsuitable material for our platform",
  "Copyright issue":
    "Content may violate copyright, trademark, or intellectual property rights",
  "Technical issues":
    "Content has technical problems, is not accessible, or was deleted",
  "Duplicate content":
    "Content appears to be duplicate or very similar to existing submissions or previous work",
  "Quality standards not met":
    "Content quality does not meet the required standards",
  "Custom Reason":
    "Other reason not listed above - please provide specific details",
};


interface SubmissionsClientProps {
  initialSubmissions: SubmissionWithContest[];
  fetchError?: string;
}

type ContestTypeFilter = "all" | "leaderboard" | "cpm";
type StatusFilter =
  | "all"
  | "active"
  | "pending"
  | "verified"
  | "rejected"
  | "ended"
  | "paid";
type PlatformFilter = "all" | "youtube" | "instagram" | "tiktok" | "twitter" | "other";
type ViewMode = "all" | "contest";
type SortOrder = "normal" | "newest" | "oldest" | "views_high" | "views_low" | "earnings_high" | "earnings_low";
type DateFilter = "all" | "today" | "3days" | "1week" | "1month" | "1year" | "custom";

/**
 * Smart Lock Action Buttons - Enterprise Interaction
 * - Expands on hover (160px)
 * - Neighbor shrinks (36px)
 * - 3s delay before closing on leave
 * - ESC or Click Outside to close
 */
const SubmissionActionButtons = ({ contentLink, contestId }: { contentLink: string; contestId: string | null | undefined }) => {
  const [activeButton, setActiveButton] = useState<"content" | "contest" | null>(null);
  const timeoutRef = React.useRef<NodeJS.Timeout | null>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const clearTimer = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const handleHover = (type: "content" | "contest") => {
    clearTimer();
    setActiveButton(type);
  };

  const handleLeave = () => {
    clearTimer();
    timeoutRef.current = setTimeout(() => {
      setActiveButton(null);
    }, 3000);
  };

  // Keyboard and Click Outside handling
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveButton(null);
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setActiveButton(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("mousedown", handleClickOutside);
      clearTimer();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="flex flex-col lg:flex-row items-center gap-[10px] w-full lg:w-auto self-end lg:mb-1"
    >
      <div className="flex flex-col lg:flex-row gap-[10px] items-center w-full lg:w-auto">
        {/* View Content Button */}
        <Button
          asChild
          onMouseEnter={() => handleHover("content")}
          onMouseLeave={handleLeave}
          className={cn(
            "relative flex items-center h-[42px] rounded-[10px] transition-all duration-300 ease-in-out p-0 overflow-hidden shadow-sm",
            "bg-[#4211a1] hover:bg-[#350d81] border-none text-white",
            "w-full lg:w-[42px]",
            activeButton === "content" && "lg:!w-[160px]",
            activeButton === "contest" && "lg:!w-[36px]"
          )}
        >
          <Link href={contentLink || "#"} target="_blank" rel="noopener noreferrer">
            <div className="flex items-center justify-center w-full h-full">
              <Video className="w-[18px] h-[18px] text-white" strokeWidth={3} />
            </div>
          </Link>
        </Button>

        {/* View Contest Button */}
        <Button
          asChild
          onMouseEnter={() => handleHover("contest")}
          onMouseLeave={handleLeave}
          className={cn(
            "relative flex items-center justify-center h-[42px] rounded-[10px] transition-all duration-300 ease-in-out p-0 overflow-hidden shadow-sm",
            "bg-[#4211a1] hover:bg-[#350d81] border-none text-white",
            // Width Logic: Mobile = full. Desktop: Active=160, OtherLocked=36, Default=42
            "w-full lg:w-[42px]",
            activeButton === "contest" && "lg:!w-[160px]",
            activeButton === "content" && "lg:!w-[36px]"
          )}
        >
          <Link href={contestId ? `/dashboard/opportunities/${contestId}` : "#"}>
            <div className="flex items-center justify-center w-full h-full">
              <Info className="w-[18px] h-[18px] text-white" strokeWidth={3} />
            </div>
          </Link>
        </Button>
      </div>
    </div>
  );
};

export default function SubmissionsClient({
  initialSubmissions,
  fetchError,
}: SubmissionsClientProps) {
  const [allSubmissions, setAllSubmissions] =
    useState<SubmissionWithContest[]>(initialSubmissions);
  const [filteredSubmissions, setFilteredSubmissions] =
    useState<SubmissionWithContest[]>(initialSubmissions);

  const [contestTypeFilter, setContestTypeFilter] =
    useState<ContestTypeFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [platformFilter, setPlatformFilter] = useState<PlatformFilter>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [mode, setMode] = useState<"light" | "dark">("light");
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({});

  // Read mode from data attribute
  useEffect(() => {
    const checkMode = () => {
      const modeElement = document.querySelector("[data-mode]");
      if (modeElement) {
        const currentMode = modeElement.getAttribute("data-mode") as
          | "light"
          | "dark";
        if (currentMode) {
          setMode(currentMode);
        }
      }
    };

    checkMode();

    // Watch for changes in the data attribute
    const observer = new MutationObserver(checkMode);
    const targetNode = document.querySelector("[data-mode]");
    if (targetNode) {
      observer.observe(targetNode, {
        attributes: true,
        attributeFilter: ["data-mode"],
      });
    }

    return () => observer.disconnect();
  }, []);

  const isDark = mode === "dark";
  // Helper for dynamic card titles and descriptions
  const filterDisplayInfo: Record<
    StatusFilter,
    { title: string; description: string }
  > = {
    all: {
      title: "All Submissions",
      description: "Showing all your submissions across different statuses.",
    },
    active: {
      title: "Active Submissions",
      description:
        "Submissions for ongoing contests with 'pending' or 'verified' status.",
    },
    pending: {
      title: "Pending Submissions",
      description: "Submissions that are awaiting verification.",
    },
    verified: {
      title: "Verified Submissions",
      description: "Submissions that have been verified by the team.",
    },
    rejected: {
      title: "Rejected Submissions",
      description: "Submissions that have been rejected.",
    },
    ended: {
      title: "Ended Submissions",
      description: "Submissions for contests that have already ended.",
    },
    paid: {
      title: "Paid Submissions",
      description: "Submissions for which earnings have been paid out.",
    },
  };

  useEffect(() => {
    setAllSubmissions(initialSubmissions);
    setFilteredSubmissions(initialSubmissions);
  }, [initialSubmissions]);

  useEffect(() => {
    let submissions = [...allSubmissions];

    // Filter by contest type
    if (contestTypeFilter !== "all") {
      submissions = submissions.filter(
        (sub) => sub.contests?.contest_type === contestTypeFilter
      );
    }

    // Filter by platform
    if (platformFilter !== "all") {
      submissions = submissions.filter(
        (sub) => sub.platform?.toLowerCase() === platformFilter
      );
    }

    // Filter by search query (URL or Title)
    if (activeSearch.trim() !== "") {
      const query = activeSearch.toLowerCase();
      submissions = submissions.filter(
        (sub) =>
          sub.content_link?.toLowerCase().includes(query) ||
          sub.contests?.title?.toLowerCase().includes(query)
      );
    }

    // Filter by status
    if (statusFilter !== "all") {
      console.log("🔍 Filtering submissions by status:", statusFilter);
      console.log(
        "📊 All submissions before filtering:",
        allSubmissions.map((sub) => ({
          id: sub.id,
          status: sub.status,
          contestType: sub.contests?.contest_type,
          isEnded: sub.contests?.end_date
            ? new Date(sub.contests.end_date) < new Date()
            : false,
          earnings: sub.earnings, // in cents
          earningsInDollars: sub.earnings ? centsToDollars(sub.earnings) : null,
          postContestStatus: sub.contests?.post_contest_status,
        }))
      );

      submissions = submissions.filter((sub) => {
        const contestEndDate = sub.contests?.end_date
          ? new Date(sub.contests.end_date)
          : null;
        const isEnded = contestEndDate ? contestEndDate < new Date() : false;

        let shouldInclude = false;
        switch (statusFilter) {
          case "active":
            shouldInclude =
              !isEnded &&
              (sub.status === "pending" || sub.status === "verified");
            break;
          case "pending":
            shouldInclude = sub.status === "pending";
            break;
          case "verified":
            shouldInclude = sub.status === "verified";
            break;
          case "rejected":
            shouldInclude = sub.status === "rejected";
            break;
          case "ended":
            shouldInclude = isEnded;
            break;
          case "paid":
            // Check if submission should be considered "paid" based on earnings and contest status
            const hasEarnings =
              sub.earnings !== null &&
              sub.earnings !== undefined &&
              sub.earnings > 0;
            const isContestCompleted =
              sub.contests?.post_contest_status === "verification_complete" ||
              sub.contests?.post_contest_status === "payouts_processed";
            const shouldBeConsideredPaid =
              sub.status === "paid" || (hasEarnings && isContestCompleted); // This means even the submission status is not paid and contest is ended and user has earnings show as paid ..

            console.log(`💰 Paid check for ${sub.id}:`, {
              status: sub.status,
              hasEarnings,
              earningsInCents: sub.earnings,
              earningsInDollars: sub.earnings
                ? centsToDollars(sub.earnings)
                : null,
              isContestCompleted,
              postContestStatus: sub.contests?.post_contest_status,
              shouldBeConsideredPaid,
            });

            shouldInclude = shouldBeConsideredPaid;
            break;
          default:
            shouldInclude = true;
        }

        console.log(
          `📋 Submission ${sub.id} (${sub.status}) - isEnded: ${isEnded}, shouldInclude: ${shouldInclude}`
        );
        return shouldInclude;
      });

      console.log(
        "✅ Filtered submissions:",
        submissions.map((sub) => ({
          id: sub.id,
          status: sub.status,
          contestType: sub.contests?.contest_type,
          earnings: sub.earnings ? centsToDollars(sub.earnings) : null,
        }))
      );
    }

    // Filter by Date
    if (dateFilter !== "all") {
      const now = new Date();
      let start: Date | null = null;
      let end = now;

      switch (dateFilter) {
        case "today":
          start = startOfToday();
          break;
        case "3days":
          start = subDays(now, 3);
          break;
        case "1week":
          start = subWeeks(now, 1);
          break;
        case "1month":
          start = subMonths(now, 1);
          break;
        case "1year":
          start = subYears(now, 1);
          break;
        case "custom":
          if (dateRange?.from) {
            start = dateRange.from;
            if (dateRange.to) {
              const endOfDay = new Date(dateRange.to);
              endOfDay.setHours(23, 59, 59, 999);
              end = endOfDay;
            } else {
              const endOfFromDay = new Date(dateRange.from);
              endOfFromDay.setHours(23, 59, 59, 999);
              end = endOfFromDay;
            }
          }
          break;
      }

      if (start) {
        submissions = submissions.filter((sub) => {
          const createdAt = new Date(sub.created_at);
          return createdAt >= start! && createdAt <= end;
        });
      }
    }

    // Sort submissions
    submissions.sort((a, b) => {
      if (sortOrder === "normal" || sortOrder === "newest") {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      if (sortOrder === "oldest") {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      if (sortOrder === "views_high") {
        return (b.views || 0) - (a.views || 0);
      }
      if (sortOrder === "views_low") {
        return (a.views || 0) - (b.views || 0);
      }
      if (sortOrder === "earnings_high") {
        return (b.earnings || 0) - (a.earnings || 0);
      }
      if (sortOrder === "earnings_low") {
        return (a.earnings || 0) - (b.earnings || 0);
      }
      return 0;
    });

    setFilteredSubmissions(submissions);
  }, [allSubmissions, contestTypeFilter, statusFilter, platformFilter, activeSearch, sortOrder, dateFilter, dateRange]);

  const handleSearch = () => {
    setActiveSearch(searchTerm);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  const getStatusBadgeColor = (
    status: SubmissionWithContest["status"] | null,
    contestEndDate?: string | null
  ) => {
    if (contestEndDate && new Date(contestEndDate) < new Date())
      return "bg-gray-500"; // Ended
    if (status === "verified") return "bg-green-500";
    if (status === "pending") return "bg-yellow-500";
    if (status === "rejected") return "bg-red-500";
    if (status === "paid") return "bg-blue-500";
    return "bg-gray-400"; // Default or unknown
  };

  // Helper function to calculate leaderboard earnings
  const calculateLeaderboardEarnings = (
    submission: SubmissionWithContest,
    contest: any
  ) => {
    console.log("🔍 calculateLeaderboardEarnings called with:", {
      submissionId: submission.id,
      submissionStatus: submission.status,
      submissionEarnings: submission.earnings, // This is in cents
      submissionEarningsInDollars: submission.earnings
        ? centsToDollars(submission.earnings)
        : null,
      contestType: contest?.contest_type,
      contestEndDate: contest?.end_date,
      postContestStatus: contest?.post_contest_status,
      hasContestDetails: !!contest?.contest_based_details,
    });

    if (!contest?.contest_based_details) {
      console.log("❌ No contest details found, returning default");
      return { amount: 0, label: "Earnings" };
    }

    try {
      const contestDetails = contest.contest_based_details as any;
      const leaderboardConfig = contestDetails.leaderboard_contest;

      console.log("🔍 Contest details structure:", {
        contestDetails,
        leaderboardConfig,
        hasLeaderboardConfig: !!leaderboardConfig,
        prizes: leaderboardConfig?.prizes,
        totalPrize: leaderboardConfig?.total_prize,
      });

      if (!leaderboardConfig || !leaderboardConfig.prizes) {
        console.log("❌ No leaderboard config or prizes found");
        return { amount: 0, label: "Earnings" };
      }

      const postContestStatus = contest.post_contest_status;
      const isContestCompleted =
        postContestStatus === "verification_complete" ||
        postContestStatus === "payouts_processed";

      console.log("📊 Contest state analysis:", {
        postContestStatus,
        isContestCompleted,
        submissionStatus: submission.status,
        submissionEarnings: submission.earnings, // in cents
        submissionEarningsInDollars: submission.earnings
          ? centsToDollars(submission.earnings)
          : null,
      });

      // For rejected submissions
      if (submission.status === "rejected") {
        console.log("🚫 Submission rejected, returning appropriate message");
        if (isContestCompleted) {
          return { amount: 0, label: "No Prize Won" };
        } else {
          return { amount: 0, label: "Submission Rejected" };
        }
      }

      // For paid submissions
      if (submission.status === "paid") {
        console.log("💰 Submission paid, returning paid amount");
        // Convert cents to dollars for display
        const earningsInDollars = submission.earnings
          ? centsToDollars(submission.earnings)
          : 0;
        return { amount: earningsInDollars, label: "Paid" };
      }

      // For leaderboard contests - simplified logic
      if (contest.contest_type === "leaderboard") {
        console.log("🏆 Processing leaderboard contest logic");

        // If contest is not completed (earnings not calculated yet)
        if (!isContestCompleted) {
          console.log("⏳ Contest not completed yet");
          if (submission.earnings === null) {
            console.log("📋 Earnings is null, showing check leaderboard link");
            return { amount: -1, label: "check_leaderboard" };
          } else {
            console.log("💰 Earnings calculated, showing estimated amount");
            // Convert cents to dollars for display
            const earningsInDollars = centsToDollars(submission.earnings);
            return { amount: earningsInDollars, label: "Estimated Earnings" };
          }
        }

        // If contest is completed (earnings have been calculated)
        console.log("✅ Contest completed, checking final earnings");
        if (submission.earnings === null) {
          console.log(
            "❌ Earnings still null for completed contest, showing no prize won"
          );
          // Shouldn't happen for completed contests, but fallback
          return { amount: 0, label: "No Prize Won" };
        } else if (submission.earnings > 0) {
          console.log("🏆 Winner! Showing final earnings");
          // Convert cents to dollars for display
          const earningsInDollars = centsToDollars(submission.earnings);
          return { amount: earningsInDollars, label: "Final Earnings" };
        } else {
          console.log("😔 No prize won, showing zero earnings");
          return { amount: 0, label: "No Prize Won" };
        }
      }

      // For non-leaderboard contests, use default logic
      console.log("🔄 Using default fallback for non-leaderboard contest");
      // Convert cents to dollars for display
      const earningsInDollars = submission.earnings
        ? centsToDollars(submission.earnings)
        : 0;
      return { amount: earningsInDollars, label: "Earnings" };
    } catch (error) {
      console.warn("❌ Error calculating leaderboard earnings:", error);
      return { amount: 0, label: "Earnings" };
    }
  };

  const getDisplayStatus = (submission: SubmissionWithContest): string => {
    if (!submission.status) return "Unknown"; // Fallback for missing status
    // Capitalize first letter of submission.status for display
    return (
      submission.status.charAt(0).toUpperCase() + submission.status.slice(1)
    );
  };

  const postContestStatusMap: Record<string, string> = {
    pending_review: "Pending Review",
    in_review: "In Review",
    verification_complete: "Verification Complete",
    payouts_processed: "Payouts Processed",
  };

  const renderSubmissionCard = (submission: SubmissionWithContest) => {
    const contest = submission.contests;
    const cpmConfig =
      contest?.contest_type === "cpm" &&
        contest.contest_based_details &&
        typeof contest.contest_based_details === "object" &&
        contest.contest_based_details !== null &&
        "cpm_contest" in contest.contest_based_details
        ? (contest.contest_based_details.cpm_contest as unknown as CpmContestDetails)
        : null;

    const displayStatus = getDisplayStatus(submission);
    const views = submission.views ?? 0;
    const contestId = contest?.id;
    const isEnded = contest?.end_date ? new Date(contest.end_date) < new Date() : false;
    const rejectionDetails = submission.status === "rejected" ? getFullRejectionDetails(submission.metadata) : null;

    let earningsDisplay: { label: string; amount: string } | null = null;
    if (contest?.contest_type === "cpm") {
      let effectiveViews = views;
      if (cpmConfig?.min_views != null && views < cpmConfig.min_views) effectiveViews = 0;
      else if (cpmConfig?.max_views != null && views > cpmConfig.max_views) effectiveViews = cpmConfig.max_views;
      const amount = (effectiveViews * (cpmConfig?.cpm_rate_usd || 0)) / 1000;
      earningsDisplay = { label: isEnded ? "Final Earnings" : "Estimated Earnings", amount: amount.toFixed(2) };
    } else {
      const data = calculateLeaderboardEarnings(submission, contest);
      earningsDisplay = data.label !== "check_leaderboard" ? { label: data.label, amount: data.amount.toFixed(2) } : null;
    }

    return (
      <div
        key={submission.id}
        className={cn(
          "relative grid grid-cols-1 md:grid-cols-[280px_1fr] lg:grid-cols-[280px_1fr_220px] gap-6 p-6 rounded-[16px] border shadow-sm transition-none overflow-hidden",
          isDark ? "bg-[#0f172a] border-slate-800" : "bg-white border-slate-200"
        )}
      >
        {/* Options Menu - Three Dots */}
        <div className="absolute top-4 right-4 z-20">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className={cn(
                  "h-8 w-8 p-0 hover:bg-slate-200/50 dark:hover:bg-slate-800/50 rounded-full transition-all",
                  isDark ? "text-white" : "text-slate-900"
                )}
              >
                <MoreVertical className="h-5 w-5" strokeWidth={3} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className={cn(
              "w-40 rounded-[12px] border shadow-lg",
              isDark ? "bg-[#1e293b] border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
            )}>
              <DropdownMenuItem
                asChild
                className="cursor-pointer font-bold focus:bg-slate-100 dark:focus:bg-slate-800"
              >
                <Link href={`/dashboard/opportunities/${contestId}`} className="flex items-center gap-2">
                  <Eye className="w-4 h-4" strokeWidth={2.5} />
                  <span>View All</span>
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {/* Column 1: Thumbnail */}
        <div className="relative w-[280px] aspect-[4/3] rounded-[12px] overflow-hidden border border-slate-200 dark:border-slate-800 shrink-0 bg-slate-100 dark:bg-slate-900">
          {submission.video_thumbnail_url ? (
            <Image
              src={submission.video_thumbnail_url}
              alt="Thumbnail"
              fill
              className="object-cover"
              onError={() => setBrokenThumbs((prev) => ({ ...prev, [submission.id]: true }))}
            />
          ) : (
            <div className="flex items-center justify-center h-full"><Video className="h-10 w-10 text-slate-400" /></div>
          )}
          <div className="absolute top-2 left-2 px-2 py-1 bg-black/80 rounded text-[10px] font-bold text-white uppercase tracking-wider">
            {submission.platform || "Video"}
          </div>
        </div>

        {/* Column 2: Info */}
        <div className="flex flex-col gap-2 min-w-0">
          <div className="flex items-center gap-3">
            <h3 className={cn("text-[20px] font-bold truncate", isDark ? "text-white" : "text-slate-900")}>
              {contest?.title || "Untitled Contest"}
            </h3>
            <Badge className={cn("text-[11px] font-bold uppercase tracking-wider h-5 px-2", getStatusBadgeColor(submission.status, contest?.end_date))}>
              {displayStatus}
            </Badge>
          </div>

          <div className={cn("flex items-center gap-1.5 text-[13px] font-medium", isDark ? "text-slate-300" : "text-slate-500")}>
            <span>{submission.formatted_created_at || "Date N/A"}</span>
            <span className="opacity-40">•</span>
            <span className="uppercase">{contest?.contest_type || "N/A"}</span>
            <span className="opacity-40">•</span>
            <span>{views.toLocaleString()} Views</span>
          </div>

          <div className="flex flex-col gap-1 mt-1">
            {earningsDisplay && (
              <p className={cn("text-[15px] font-medium", isDark ? "text-emerald-400" : "text-emerald-600")}>
                {earningsDisplay.label}: ${earningsDisplay.amount} USD
              </p>
            )}
            <p className={cn("text-[15px] font-medium", isDark ? "text-slate-300" : "text-slate-600")}>
              Estimated Bonus: ${centsToDollars((submission as any).bonus_amount || 0).toFixed(2)} USD
            </p>
          </div>

          {submission.status === "rejected" && rejectionDetails && (
            <div className="mt-3 p-3 bg-red-500/5 border-l-4 border-red-500 rounded-r-lg flex flex-col gap-1.5 overflow-hidden">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[11px] font-black text-red-600 uppercase tracking-widest shrink-0">Rejection Reason:</span>
                <span className="text-[14px] font-bold text-red-700 dark:text-red-300 truncate">{rejectionDetails.reason}</span>
              </div>
              {rejectionDetails.additionalNotes && (
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[11px] font-black text-red-600 uppercase tracking-widest shrink-0">Note:</span>
                  <span className="text-[14px] font-medium text-red-600/80 dark:text-red-400/80 italic truncate">{rejectionDetails.additionalNotes}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Column 3: Actions - Professional Enterprise Interaction */}
        <SubmissionActionButtons
          contentLink={submission.content_link || "#"}
          contestId={contestId}
        />
      </div>
    );
  };

  if (fetchError) {
    return (
      <div className="flex flex-col items-center justify-center h-64">
        <AlertCircle className="w-12 h-12 text-red-500 mb-4" />
        <h2 className="text-xl font-semibold mb-2">
          Error Fetching Submissions
        </h2>
        <p className="text-muted-foreground text-center">
          There was an issue retrieving your submissions: {fetchError}
        </p>
        <p className="text-muted-foreground text-center mt-2">
          Please try refreshing the page or contact support if the problem
          persists.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto py-[24px] px-[16px] flex flex-col gap-[24px]">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className={cn("text-[24px] font-semibold leading-tight", isDark ? "text-white" : "text-slate-900")}>My Submissions</h1>
          <p className={cn("text-[14px] mt-1", isDark ? "text-slate-400" : "text-slate-500")}>Showing all your submissions across different statuses</p>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-grow md:w-[320px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" strokeWidth={3} />
            <Input
              placeholder="Search by URL or Contest..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={handleKeyDown}
              className={cn(
                "pl-10 h-10 rounded-lg transition-all shadow-none",
                isDark
                  ? "border-slate-700 bg-[#1e293b] text-slate-100 placeholder:text-slate-500 focus:border-[#6366f1]"
                  : "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-[#4211a1]"
              )}
            />
          </div>
          <Button
            onClick={handleSearch}
            className="h-10 px-4 rounded-lg bg-[#4211a1] hover:bg-[#350d81] text-white font-bold text-sm uppercase tracking-wide shadow-none"
          >
            Search
          </Button>
          <Button asChild className="h-10 px-[18px] rounded-[10px] bg-[#4211a1] hover:bg-[#350d81] text-white font-bold text-sm uppercase tracking-wide shadow-none shrink-0 transition-all">
            <Link href="/dashboard/opportunities">Find Opportunities</Link>
          </Button>
        </div>
      </div>

      {/* Filters Row */}
      <div className="flex flex-wrap items-center gap-[16px]">
        <Select value={contestTypeFilter} onValueChange={(v) => setContestTypeFilter(v as ContestTypeFilter)}>
          <SelectTrigger className={cn(
            "w-[180px] h-10 rounded-lg transition-none shadow-none",
            isDark ? "border-slate-700 bg-[#1e293b] text-slate-100" : "border-slate-200 bg-white text-slate-900"
          )}><SelectValue placeholder="All Types" /></SelectTrigger>
          <SelectContent isDark={isDark}>
            <SelectItem isDark={isDark} value="all">All Types</SelectItem>
            <SelectItem isDark={isDark} value="leaderboard">Leaderboard</SelectItem>
            <SelectItem isDark={isDark} value="cpm">CPM</SelectItem>
          </SelectContent>
        </Select>

        <Select value={platformFilter} onValueChange={(v) => setPlatformFilter(v as PlatformFilter)}>
          <SelectTrigger className={cn(
            "w-[180px] h-10 rounded-lg transition-none shadow-none",
            isDark ? "border-slate-700 bg-[#1e293b] text-slate-100" : "border-slate-200 bg-white text-slate-900"
          )}><SelectValue placeholder="All Platforms" /></SelectTrigger>
          <SelectContent isDark={isDark}>
            <SelectItem isDark={isDark} value="all">All Platforms</SelectItem>
            <SelectItem isDark={isDark} value="youtube">YouTube</SelectItem>
            <SelectItem isDark={isDark} value="instagram">Instagram</SelectItem>
            <SelectItem isDark={isDark} value="tiktok">TikTok</SelectItem>
          </SelectContent>
        </Select>

        <Select value={viewMode} onValueChange={(v) => setViewMode(v as ViewMode)}>
          <SelectTrigger className={cn(
            "w-[180px] h-10 rounded-lg transition-none shadow-none",
            isDark ? "border-slate-700 bg-[#1e293b] text-slate-100" : "border-slate-200 bg-white text-slate-900"
          )}><SelectValue placeholder="View Mode" /></SelectTrigger>
          <SelectContent isDark={isDark}>
            <SelectItem isDark={isDark} value="all">All Submissions</SelectItem>
            <SelectItem isDark={isDark} value="contest">Contest View</SelectItem>
          </SelectContent>
        </Select>

        <Select value={sortOrder} onValueChange={(v) => setSortOrder(v as SortOrder)}>
          <SelectTrigger className={cn(
            "w-[180px] h-10 rounded-lg transition-none shadow-none",
            isDark ? "border-slate-700 bg-[#1e293b] text-slate-100" : "border-slate-200 bg-white text-slate-900"
          )}><SelectValue placeholder="Sort By" /></SelectTrigger>
          <SelectContent isDark={isDark}>
            <SelectItem isDark={isDark} value="newest">Newest to Oldest</SelectItem>
            <SelectItem isDark={isDark} value="oldest">Oldest to Newest</SelectItem>
            <SelectItem isDark={isDark} value="views_high">Highest to Lowest Views</SelectItem>
            <SelectItem isDark={isDark} value="views_low">Lowest to Highest Views</SelectItem>
            <SelectItem isDark={isDark} value="earnings_high">Highest Earnings</SelectItem>
            <SelectItem isDark={isDark} value="earnings_low">Lowest Earnings</SelectItem>
          </SelectContent>
        </Select>

        <div className="flex items-center gap-2">
          <Select
            value={dateFilter}
            onValueChange={(value) => setDateFilter(value as DateFilter)}
          >
            <SelectTrigger className={cn(
              "w-[150px] h-10 rounded-lg transition-none shadow-none",
              isDark ? "border-slate-700 bg-[#1e293b] text-slate-100" : "border-slate-200 bg-white text-slate-900"
            )}>
              <SelectValue placeholder="Date" />
            </SelectTrigger>
            <SelectContent isDark={isDark}>
              <SelectItem isDark={isDark} value="all">Anytime</SelectItem>
              <SelectItem isDark={isDark} value="today">Today</SelectItem>
              <SelectItem isDark={isDark} value="3days">Last 3 Days</SelectItem>
              <SelectItem isDark={isDark} value="1week">Last 1 Week</SelectItem>
              <SelectItem isDark={isDark} value="1month">Last 1 Month</SelectItem>
              <SelectItem isDark={isDark} value="1year">Last 1 Year</SelectItem>
              <SelectItem isDark={isDark} value="custom">Custom Range</SelectItem>
            </SelectContent>
          </Select>

          {dateFilter === "custom" && (
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-[240px] justify-start text-left font-normal h-10 rounded-lg",
                    !dateRange && "text-muted-foreground",
                    isDark ? "bg-[#0f172a] border-slate-800 text-white" : "bg-white"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4 opacity-70" strokeWidth={3} />
                  {dateRange?.from ? (
                    dateRange.to ? (
                      <>
                        {format(dateRange.from, "LLL dd, y")} -{" "}
                        {format(dateRange.to, "LLL dd, y")}
                      </>
                    ) : (
                      format(dateRange.from, "LLL dd, y")
                    )
                  ) : (
                    <span>Pick a date</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0 rounded-xl overflow-hidden shadow-2xl border-slate-200 dark:border-slate-800" align="end">
                <Calendar
                  initialFocus
                  mode="range"
                  defaultMonth={dateRange?.from}
                  selected={dateRange}
                  onSelect={setDateRange}
                  numberOfMonths={2}
                  className={isDark ? "bg-[#0b0e14] text-white" : "bg-white"}
                />
              </PopoverContent>
            </Popover>
          )}
        </div>
      </div>

      {/* Status Tabs */}
      <Tabs defaultValue="all" value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)} className="w-full">
        <TabsList className="flex gap-2 bg-transparent p-0 h-auto w-full justify-start overflow-x-auto pb-2 scrollbar-hide">
          {[
            { id: "all", icon: Layers },
            { id: "active", icon: Video },
            { id: "pending", icon: Clock },
            { id: "verified", icon: CheckCircle2 },
            { id: "rejected", icon: XCircle },
            { id: "ended", icon: History },
            { id: "paid", icon: DollarSign },
          ].map(({ id, icon: Icon }) => (
            <TabsTrigger
              key={id}
              value={id}
              className={cn(
                "h-[36px] px-4 rounded-[8px] text-[14px] font-bold uppercase tracking-wider border shadow-none transition-all duration-200",
                isDark ? (
                  statusFilter === id
                    ? "data-[state=active]:bg-[#4211a1] data-[state=active]:text-white data-[state=active]:border-[#4211a1] bg-[#4211a1] text-white shadow-sm"
                    : "bg-transparent border-slate-800 text-white/70 hover:bg-slate-800/50 hover:text-white"
                ) : (
                  statusFilter === id
                    ? "data-[state=active]:bg-[#4211a1] data-[state=active]:text-white data-[state=active]:border-[#4211a1] bg-[#4211a1] text-white border-transparent shadow-sm"
                    : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                )
              )}
            >
              <div className="flex items-center justify-center gap-2">
                <Icon className="w-4 h-4 shrink-0" strokeWidth={3} />
                <span className="font-bold">{id}</span>
              </div>
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value={statusFilter} className="mt-0">
          <div className="grid gap-6">
            {viewMode === "contest" ? (
              Object.entries(
                filteredSubmissions.reduce((acc, sub) => {
                  const title = sub.contests?.title || "Unknown Contest";
                  if (!acc[title]) acc[title] = [];
                  acc[title].push(sub);
                  return acc;
                }, {} as Record<string, typeof filteredSubmissions>)
              ).map(([title, subs]) => (
                <div key={title} className="flex flex-col gap-4">
                  <div className={cn("flex items-center gap-4 py-2 border-b", isDark ? "border-slate-800" : "border-slate-100")}>
                    <h2 className={cn("text-[18px] font-bold uppercase tracking-tight", isDark ? "text-white" : "text-slate-900")}>{title}</h2>
                    <Badge variant="secondary" className="rounded-full px-3">{subs.length} items</Badge>
                  </div>
                  <div className="grid gap-6">{subs.map(renderSubmissionCard)}</div>
                </div>
              ))
            ) : (
              filteredSubmissions.map(renderSubmissionCard)
            )}
          </div>

          {filteredSubmissions.length === 0 && (
            <div className={cn("text-center py-20 rounded-2xl border border-dashed", isDark ? "bg-slate-900/50 border-slate-800" : "bg-slate-50 border-slate-200")}>
              <Video className="h-12 w-12 mx-auto text-slate-300 mb-4" />
              <h2 className={cn("text-[20px] font-medium", isDark ? "text-white" : "text-slate-900")}>No submissions found</h2>
              <p className={cn("mt-2", isDark ? "text-slate-400" : "text-slate-500")}>Try adjusting your filters or searching for something else.</p>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

