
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
import { ExternalLink, Filter, Video, AlertCircle, Info, ArrowRight, Search, Layers, Clock, CheckCircle2, XCircle, History, DollarSign, Menu, MoreVertical, Eye, Trophy, TrendingUp, Coins, CalendarDays, Tag } from "lucide-react";
import Image from "next/image";
import React from "react";
import { centsToDollars } from "@/lib/currency-utils";
import { getFullRejectionDetails } from "@/lib/submission-metadata";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Calendar } from "@/components/ui/calendar";
import { CalendarIcon } from "lucide-react";
import { subDays, subWeeks, subMonths, subYears, startOfToday, format } from "date-fns";
import { DateRange } from "react-day-picker";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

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
      className="flex flex-col lg:flex-row items-center gap-[10px] w-full lg:w-auto lg:justify-self-end self-end lg:mb-1"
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
  const [selectedContestGroup, setSelectedContestGroup] = useState<any>(null);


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

  const groupedContests = useMemo(() => {
    const groups: Record<string, {
      id: string;
      contest: any;
      submissions: SubmissionWithContest[];
      totalViews: number;
      totalEarnings: number;
      totalBonus: number;
      videoCount: number;
    }> = {};

    console.log("DEBUG: groupedContests computing with", filteredSubmissions.length, "submissions");
    filteredSubmissions.forEach((sub, idx) => {
      if (idx === 0) console.log("DEBUG: Sample submission:", sub);
      const contestId = sub.contest_id || "unknown";
      if (!groups[contestId]) {
        groups[contestId] = {
          id: contestId,
          contest: sub.contests,
          submissions: [],
          totalViews: 0,
          totalEarnings: 0,
          totalBonus: 0,
          videoCount: 0,
        };
      }
      groups[contestId].submissions.push(sub);
      groups[contestId].videoCount += 1;
      groups[contestId].totalViews += sub.views || 0;
      groups[contestId].totalEarnings += sub.earnings || 0;
      groups[contestId].totalBonus += sub.bonus_amount || 0;
    });

    return Object.values(groups).sort((a, b) => {
      const latestA = Math.max(
        ...a.submissions.map((s) => new Date(s.created_at).getTime())
      );
      const latestB = Math.max(
        ...b.submissions.map((s) => new Date(s.created_at).getTime())
      );
      return latestB - latestA;
    });
  }, [filteredSubmissions]);

  const stats = useMemo(() => {
    const contests = new Set(allSubmissions.map(s => s.contest_id).filter(Boolean));
    const totalViews = allSubmissions.reduce((sum, s) => sum + (s.views || 0), 0);
    const totalEarnings = allSubmissions.reduce((sum, s) => sum + (s.earnings || 0), 0);
    const totalBonus = allSubmissions.reduce((sum, s) => sum + (s.bonus_amount || 0), 0);

    return {
      contests: contests.size,
      views: totalViews,
      earnings: totalEarnings,
      bonus: totalBonus
    };
  }, [allSubmissions]);

  const handleSearch = () => {
    setActiveSearch(searchTerm);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  const getStatusBadgeStyles = (
    status: SubmissionWithContest["status"] | null,
    contestEndDate?: string | null
  ): { bg: string; text: string; border: string } => {
    if (status === "rejected")
      return { bg: "bg-red-500/15", text: "text-red-500", border: "border-red-500/40" };
    if (status === "paid")
      return { bg: "bg-green-500/15", text: "text-green-500", border: "border-green-500/40" };
    if (status === "verified")
      return { bg: "bg-blue-500/15", text: "text-blue-400", border: "border-blue-500/40" };
    if (status === "pending")
      return { bg: "bg-yellow-500/15", text: "text-yellow-400", border: "border-yellow-500/40" };
    if (contestEndDate && new Date(contestEndDate) < new Date())
      return { bg: "bg-gray-500/15", text: "text-gray-400", border: "border-gray-500/40" };
    return { bg: "bg-gray-500/15", text: "text-gray-400", border: "border-gray-500/40" };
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
    const systemNote = rejectionDetails?.reason ? REJECTION_REASON_DESCRIPTIONS[rejectionDetails.reason] : null;
    const displayNote = rejectionDetails?.additionalNotes || systemNote;

    let earningsDisplay: { label: string; amount: string; color: string } | null = null;
    if (contest?.contest_type === "cpm") {
      let effectiveViews = views;
      if (cpmConfig?.min_views != null && views < cpmConfig.min_views) effectiveViews = 0;
      else if (cpmConfig?.max_views != null && views > cpmConfig.max_views) effectiveViews = cpmConfig.max_views;
      const amount = (effectiveViews * (cpmConfig?.cpm_rate_usd || 0)) / 1000;
      const isPaid = submission.status === "paid" || (submission as any).paid === true;
      earningsDisplay = {
        label: isPaid ? "Paid" : isEnded ? "Final Earnings" : "Estimated Earnings",
        amount: amount.toFixed(2),
        color: isPaid ? "text-green-500" : isDark ? "text-emerald-400" : "text-emerald-600",
      };
    } else {
      const data = calculateLeaderboardEarnings(submission, contest);
      if (data.label === "check_leaderboard") {
        earningsDisplay = {
          label: "Leaderboard Position",
          amount: "Check Ranking",
          color: isDark ? "text-blue-400" : "text-blue-600"
        };
      } else {
        // Determine color based on label/status
        let color = isDark ? "text-emerald-400" : "text-emerald-600";
        if (data.label === "No Prize Won" || data.label === "Submission Rejected") {
          color = "text-red-500";
        } else if (data.label === "Paid") {
          color = "text-green-500";
        } else if (data.label === "No Prize Won" && data.amount === 0) {
          color = "text-red-500";
        }
        earningsDisplay = { label: data.label, amount: data.amount.toFixed(2), color };
      }
    }

    // Bonus display
    const bonusPaid = (submission as any).bonus_paid === true;
    const bonusAmountCents = (submission as any).bonus_amount || 0;
    const bonusAmountDollars = centsToDollars(bonusAmountCents).toFixed(2);
    const bonusLabel = bonusPaid ? "Bonus Won" : "Estimated Bonus";
    const bonusColor = bonusPaid
      ? "text-green-500"
      : isDark ? "text-slate-300" : "text-slate-600";

    // Massively expanded thumbnail detection for all social platforms (IG, TikTok, YT, Twitter)
    const meta = submission.metadata as any;

    // Log keys for the first submission to help diagnose field mismatches if any
    if (submission === filteredSubmissions[0]) {
      console.log("DEBUG: First submission fields:", Object.keys(submission));
    }

    // Capture the primary DB column and every possible variation from metadata (IG/TikTok/YT)
    const bestThumbnail = submission.video_thumbnail_url ||
      (submission as any).thumbnail_url ||
      (submission as any).thumbnail ||
      meta?.video_thumbnail_url ||
      meta?.thumbnail_url ||
      meta?.thumbnail ||
      meta?.display_url ||
      meta?.thumbnail_src ||
      meta?.image_url ||
      meta?.cover_image_url ||
      meta?.cover ||
      meta?.video?.cover ||
      meta?.shortcode_media?.display_url ||
      meta?.image_versions2?.candidates?.[0]?.url ||
      meta?.candidates?.[0]?.url ||
      meta?.video_details?.thumbnail_url;

    // Diagnostic check for development
    if (!bestThumbnail && meta) {
      console.log(`[SUBMISSION-DEBUG] No thumbnail for ${submission.id}. Keys:`, Object.keys(meta));
    }

    return (
      <div
        key={submission.id}
        className={cn(
          "relative grid grid-cols-1 md:grid-cols-[280px_1fr] lg:grid-cols-[280px_1fr_220px] gap-6 p-6 rounded-[16px] border shadow-sm transition-none overflow-hidden",
          isDark ? "bg-[#0f172a] border-slate-800" : "bg-white border-slate-200"
        )}
      >

        {/* Column 1: Thumbnail */}
        <div className="relative w-[280px] aspect-[4/3] rounded-[12px] overflow-hidden border border-slate-200 dark:border-slate-800 shrink-0 bg-slate-100 dark:bg-slate-900 group/thumb">
          {(() => {
            const isInstagram = (submission.platform || "").toLowerCase() === "instagram";
            const isBroken = !!brokenThumbs[submission.id];
            const hasThumb = !!bestThumbnail;
            const shouldShowIgPoster = isInstagram && (!hasThumb || isBroken);

            if (shouldShowIgPoster) {
              return (
                <img
                  src="/instagram-poster.svg"
                  alt="Instagram content"
                  className="absolute inset-0 w-full h-full object-cover"
                />
              );
            }

            if (hasThumb && !isBroken) {
              return (
                <img
                  src={bestThumbnail}
                  alt="Thumbnail"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover transition-opacity duration-300"
                  onError={() => setBrokenThumbs((prev) => ({ ...prev, [submission.id]: true }))}
                />
              );
            }

            return (
              <div className="flex flex-col items-center justify-center h-full bg-slate-50 dark:bg-slate-800/20 gap-2">
                <Video className="h-12 w-12 text-slate-300 dark:text-slate-700" />
                {isBroken && (
                  <span className="text-[10px] font-black uppercase tracking-tighter text-red-500/80">Link Expired</span>
                )}
              </div>
            );
          })()}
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
            {(() => {
              const styles = getStatusBadgeStyles(submission.status, contest?.end_date);
              return (
                <span className={cn(
                  "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border",
                  styles.bg, styles.text, styles.border
                )}>
                  {displayStatus}
                </span>
              );
            })()}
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
              <p className={cn("text-[15px] font-semibold", earningsDisplay.color)}>
                {earningsDisplay.label}: {earningsDisplay.amount === "Check Ranking" ? (
                  <Link href={`/dashboard/leaderboard?contestId=${contestId}`} className="underline hover:opacity-80 transition-opacity">
                    Check Ranking <ExternalLink className="inline h-3 w-3 ml-1" />
                  </Link>
                ) : `$${earningsDisplay.amount} USD`}
              </p>
            )}
            {!earningsDisplay && submission.status === "rejected" && (
              <p className="text-[15px] font-semibold text-red-500">
                No Prize Won: $0.00 USD
              </p>
            )}
            <p className={cn("text-[15px] font-medium", bonusColor)}>
              {bonusLabel}: ${bonusAmountDollars} USD
            </p>
          </div>

          {submission.status === "rejected" && rejectionDetails && (
            <div className="mt-3 p-3 bg-red-500/5 border-l-4 border-red-500 rounded-r-lg flex flex-col gap-1.5 overflow-hidden">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[11px] font-black text-red-600 uppercase tracking-widest shrink-0">Rejection Reason:</span>
                <span className="text-[14px] font-bold text-red-700 dark:text-red-300 truncate">{rejectionDetails.reason}</span>
              </div>
              {displayNote && (
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[11px] font-black text-red-600 uppercase tracking-widest shrink-0">Note:</span>
                  <span className="text-[14px] font-medium text-red-600/80 dark:text-red-400/80 italic truncate">{displayNote}</span>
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

  const renderContestGroupCard = (group: {
    id: string;
    contest: any;
    submissions: SubmissionWithContest[];
    totalViews: number;
    totalEarnings: number;
    totalBonus: number;
    videoCount: number;
  }) => {
    const { contest, totalViews, totalEarnings, totalBonus, videoCount } = group;
    const isEnded = contest?.end_date ? new Date(contest.end_date) < new Date() : false;

    return (
      <Card
        key={group.id}
        className={cn(
          "overflow-hidden rounded-[16px] shadow-sm transition-all duration-300 border flex flex-col md:flex-row group w-full relative",
          isDark ? "bg-[#0f172a] border-slate-800" : "bg-white border-slate-200"
        )}
      >
        {/* Status Badge - Aligned with Opportunities Page */}
        <div className="absolute top-4 right-4 z-10 flex flex-row gap-2">
          {(contest?.status === "active" ||
            contest?.status === "upcoming" ||
            contest?.status === "ended") && (
              <Badge
                className={cn(
                  "capitalize text-[11px] px-3 py-1 font-bold tracking-wider border rounded-full",
                  contest.status === "active" && "bg-[#7F39EC] text-white border-[#7F39EC]",
                  contest.status === "upcoming" && "bg-[#7F39EC] text-white border-[#7F39EC]",
                  contest.status === "ended" && "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700",
                )}
              >
                {contest.status === "active"
                  ? "Live"
                  : contest.status === "upcoming"
                    ? "Upcoming"
                    : contest.status === "ended"
                      ? "Completed"
                      : contest.status || "Unknown"}
              </Badge>
            )}
          {contest?.post_contest_status === "payouts_processed" && (
            <Badge className="font-bold capitalize text-[11px] px-3 py-1 border rounded-full bg-[#7F39EC] text-white border-[#7F39EC]">
              Paid
            </Badge>
          )}
        </div>

        {/* Thumbnail Section - Corrected logic for Thumbnail vs Logo */}
        <div className="w-full md:w-[280px] aspect-[16/9] md:aspect-square flex-shrink-0 overflow-hidden bg-slate-100 dark:bg-slate-900 border-b md:border-b-0 md:border-r border-slate-100 dark:border-slate-800 relative">
          {contest?.thumbnail_url ? (
            <img
              src={contest.thumbnail_url}
              alt={contest?.title || "Contest Thumbnail"}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex items-center justify-center h-full bg-slate-50 dark:bg-slate-800/20 relative group-hover:bg-slate-100 dark:group-hover:bg-slate-800/40 transition-colors duration-300">
              <Avatar className="h-24 w-24 border-4 border-white dark:border-slate-700 shadow-xl transition-transform duration-300 group-hover:scale-110">
                {/* Fallback to advertiser logo if contest thumbnail is missing */}
                <AvatarImage src={contest?.users?.profile_picture_url} className="object-cover" referrerPolicy="no-referrer" />
                <AvatarFallback className="bg-slate-200 dark:bg-slate-800 text-2xl font-black text-slate-400">
                  {contest?.title?.[0]?.toUpperCase() || group.submissions[0]?.platform?.[0]?.toUpperCase() || <Trophy className="h-10 w-10 text-slate-300" />}
                </AvatarFallback>
              </Avatar>
            </div>
          )}
        </div>

        {/* Content Section */}
        <div className="flex-1 p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              {contest?.advertiser_profiles?.company_name && (
                <Badge variant="outline" className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full bg-indigo-50/50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/50">
                  {contest.advertiser_profiles.company_name}
                </Badge>
              )}
              <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full border-slate-200 dark:border-slate-800">
                {contest?.platform || "Platform"}
              </Badge>
              <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full border-slate-200 dark:border-slate-800">
                {contest?.contest_type || "Type"}
              </Badge>
            </div>

            <h3 className={cn("text-[26px] font-black leading-tight mb-2 tracking-tight transition-colors", isDark ? "text-white group-hover:text-indigo-400" : "text-slate-900 group-hover:text-[#4211a1]")}>
              {contest?.title || (contest?.platform || group.submissions[0]?.platform || "Contest").replace(/_/g, " ").toUpperCase()}
            </h3>

            <div className="flex items-center gap-4 flex-wrap">
              <p className={cn("text-[13px] font-semibold flex items-center gap-1.5", isDark ? "text-slate-400" : "text-slate-500")}>
                <Clock className="w-3.5 h-3.5 text-indigo-500" />
                {contest?.status === "upcoming"
                  ? `Starts: ${contest?.start_date ? format(new Date(contest.start_date), "MMM d, yyyy") : 'TBA'}`
                  : `Deadline: ${contest?.end_date ? format(new Date(contest.end_date), "MMM d, yyyy") : 'No deadline'}`}
              </p>
              {contest?.advertiser_profiles?.company_name && (
                <p className={cn("text-[13px] font-medium flex items-center gap-1.5", isDark ? "text-slate-500" : "text-slate-400")}>
                  <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
                  by <span className="font-bold text-indigo-500">{contest.advertiser_profiles.company_name}</span>
                </p>
              )}
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1.5 text-slate-400">
                <Video className="w-3.5 h-3.5" />
                <span className="text-[10px] font-bold uppercase tracking-wider">Videos</span>
              </div>
              <p className={cn("text-[16px] font-black", isDark ? "text-white" : "text-slate-900")}>
                {videoCount}
              </p>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1.5 text-slate-400">
                <DollarSign className="w-3.5 h-3.5" />
                <span className="text-[10px] font-bold uppercase tracking-wider">Earned</span>
              </div>
              <p className={cn("text-[16px] font-black text-green-500")}>
                ${centsToDollars(totalEarnings)}
              </p>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1.5 text-slate-400">
                <Coins className="w-3.5 h-3.5" />
                <span className="text-[10px] font-bold uppercase tracking-wider">Bonus</span>
              </div>
              <p className={cn("text-[16px] font-black text-purple-500")}>
                ${centsToDollars(totalBonus)}
              </p>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1.5 text-slate-400">
                <TrendingUp className="w-3.5 h-3.5" />
                <span className="text-[10px] font-bold uppercase tracking-wider">Views</span>
              </div>
              <p className={cn("text-[16px] font-black", isDark ? "text-white" : "text-slate-900")}>
                {totalViews.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              size="sm"
              variant="outline"
              className="rounded-full h-8 px-4 text-[12px] font-bold border-slate-200 dark:border-slate-700 transition-all hover:bg-slate-100 dark:hover:bg-slate-800"
              onClick={() => setSelectedContestGroup(group)}
            >
              View Submission
            </Button>
          </div>
        </div>
      </Card>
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

      {/* Quick Stats Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Submitted to", value: stats.contests, sub: "Contests", icon: Trophy, color: "text-blue-500" },
          { label: "Viral Views", value: stats.views.toLocaleString(), sub: "Total", icon: TrendingUp, color: "text-indigo-500" },
          { label: "Cash Earned", value: `$${centsToDollars(stats.earnings)}`, sub: "USD", icon: DollarSign, color: "text-green-500" },
          { label: "Extra Bonus", value: `$${centsToDollars(stats.bonus)}`, sub: "USD", icon: Coins, color: "text-purple-500" },
        ].map((item, idx) => (
          <Card key={idx} className={cn("border shadow-none rounded-[16px]", isDark ? "bg-[#1e293b] border-slate-800" : "bg-white border-slate-100")}>
            <CardContent className="p-4 flex items-center gap-4">
              <div className={cn("p-2.5 rounded-xl shadow-sm", isDark ? "bg-slate-800" : "bg-slate-50")}>
                <item.icon className={cn("w-5 h-5", item.color)} strokeWidth={2.5} />
              </div>
              <div>
                <p className={cn("text-[10px] font-bold uppercase tracking-wider", isDark ? "text-slate-500" : "text-slate-400")}>{item.label}</p>
                <div className="flex items-baseline gap-1.5 leading-none mt-0.5">
                  <h3 className={cn("text-[18px] font-black", isDark ? "text-white" : "text-slate-900")}>{item.value}</h3>
                  <span className="text-[10px] text-slate-400 font-bold uppercase">{item.sub}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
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
                    dateRange?.to ? (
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
              groupedContests.map((group) => renderContestGroupCard(group))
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

      {/* Contest Submissions Modal */}
      <Dialog open={!!selectedContestGroup} onOpenChange={(open) => !open && setSelectedContestGroup(null)} isdark={isDark}>
        <DialogContent className={cn("max-w-2xl max-h-[85vh] overflow-y-auto scrollbar-thin", isDark ? "bg-[#0f172a] border-slate-800" : "bg-white border-slate-200")}>
          <DialogHeader>
            <DialogTitle className={cn("text-xl font-black", isDark ? "text-white" : "text-slate-900")}>
              {selectedContestGroup?.contest?.title || "Contest Submissions"}
            </DialogTitle>
            <DialogDescription className={cn("text-[13px]", isDark ? "text-slate-400" : "text-slate-500")}>
              Showing all {selectedContestGroup?.submissions?.length} submissions for this contest.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4 mt-4">
            {selectedContestGroup?.submissions?.map((submission: SubmissionWithContest) => {
              const contest = submission.contests;
              const cpmConfig =
                contest?.contest_type === "cpm" &&
                  contest.contest_based_details &&
                  typeof contest.contest_based_details === "object" &&
                  contest.contest_based_details !== null &&
                  "cpm_contest" in contest.contest_based_details
                  ? (contest.contest_based_details.cpm_contest as unknown as CpmContestDetails)
                  : null;
              const views = submission.views ?? 0;
              const contestId = contest?.id;
              const isEnded = contest?.end_date ? new Date(contest.end_date) < new Date() : false;
              const displayStatus = getDisplayStatus(submission);
              const statusStyles = getStatusBadgeStyles(submission.status, contest?.end_date);
              const rejectionDetails = submission.status === "rejected" ? getFullRejectionDetails(submission.metadata) : null;
              const systemNote = rejectionDetails?.reason ? REJECTION_REASON_DESCRIPTIONS[rejectionDetails.reason] : null;
              const displayNote = rejectionDetails?.additionalNotes || systemNote;

              // Thumbnail
              const meta = submission.metadata as any;
              const bestThumbnail = submission.video_thumbnail_url ||
                (submission as any).thumbnail_url ||
                (submission as any).thumbnail ||
                meta?.video_thumbnail_url ||
                meta?.thumbnail_url ||
                meta?.thumbnail ||
                meta?.display_url ||
                meta?.thumbnail_src ||
                meta?.image_url ||
                meta?.cover_image_url ||
                meta?.cover ||
                meta?.video?.cover ||
                meta?.shortcode_media?.display_url ||
                meta?.image_versions2?.candidates?.[0]?.url ||
                meta?.candidates?.[0]?.url ||
                meta?.video_details?.thumbnail_url;

              // Earnings
              let earningsDisplay: { label: string; amount: string; color: string } | null = null;
              if (contest?.contest_type === "cpm") {
                let effectiveViews = views;
                if (cpmConfig?.min_views != null && views < cpmConfig.min_views) effectiveViews = 0;
                else if (cpmConfig?.max_views != null && views > cpmConfig.max_views) effectiveViews = cpmConfig.max_views;
                const amount = (effectiveViews * (cpmConfig?.cpm_rate_usd || 0)) / 1000;
                const isPaid = submission.status === "paid" || (submission as any).paid === true;
                earningsDisplay = {
                  label: isPaid ? "Paid" : isEnded ? "Final Earnings" : "Estimated Earnings",
                  amount: amount.toFixed(2),
                  color: isPaid ? "text-green-500" : isDark ? "text-emerald-400" : "text-emerald-600",
                };
              } else {
                const data = calculateLeaderboardEarnings(submission, contest);
                if (data.label === "check_leaderboard") {
                  earningsDisplay = { label: "Leaderboard Position", amount: "Check Ranking", color: isDark ? "text-blue-400" : "text-blue-600" };
                } else {
                  let color = isDark ? "text-emerald-400" : "text-emerald-600";
                  if (data.label === "No Prize Won" || data.label === "Submission Rejected") color = "text-red-500";
                  else if (data.label === "Paid") color = "text-green-500";
                  earningsDisplay = { label: data.label, amount: data.amount.toFixed(2), color };
                }
              }
              const bonusPaid = (submission as any).bonus_paid === true;
              const bonusAmountCents = (submission as any).bonus_amount || 0;
              const bonusAmountDollars = centsToDollars(bonusAmountCents).toFixed(2);
              const bonusLabel = bonusPaid ? "Bonus Won" : "Estimated Bonus";

              const isInstagram = (submission.platform || "").toLowerCase() === "instagram";
              const isBroken = !!brokenThumbs[submission.id];
              const hasThumb = !!bestThumbnail;

              return (
                <div
                  key={submission.id}
                  className={cn(
                    "rounded-[14px] border overflow-hidden",
                    isDark ? "bg-[#1e293b] border-slate-700" : "bg-white border-slate-200"
                  )}
                >
                  {/* ── SECTION 1: Thumbnail banner ── */}
                  <div className="relative w-full h-[160px] bg-slate-100 dark:bg-slate-900">
                    {isInstagram && (!hasThumb || isBroken) ? (
                      <img src="/instagram-poster.svg" alt="Instagram content" className="absolute inset-0 w-full h-full object-cover" />
                    ) : hasThumb && !isBroken ? (
                      <img
                        src={bestThumbnail}
                        alt="Thumbnail"
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover"
                        onError={() => setBrokenThumbs((prev) => ({ ...prev, [submission.id]: true }))}
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center bg-slate-100 dark:bg-slate-800/30">
                        <Video className="h-12 w-12 text-slate-300 dark:text-slate-600" />
                      </div>
                    )}
                    {/* Gradient overlay for readability */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                    {/* Platform badge – top left */}
                    <div className="absolute top-3 left-3 px-2 py-1 bg-black/75 backdrop-blur-sm rounded text-[10px] font-bold text-white uppercase tracking-wider">
                      {submission.platform || "Video"}
                    </div>
                    {/* Status badge – top right */}
                    <span className={cn(
                      "absolute top-3 right-3 inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border",
                      statusStyles.bg, statusStyles.text, statusStyles.border
                    )}>
                      {displayStatus}
                    </span>
                  </div>

                  {/* ── SECTION 2: Title row ── */}
                  <div className={cn("px-4 pt-3 pb-3 border-b", isDark ? "border-slate-700" : "border-slate-100")}>
                    <h4 className={cn("text-[15px] font-bold leading-snug", isDark ? "text-white" : "text-slate-900")}>
                      {contest?.title || "Untitled Contest"}
                    </h4>
                  </div>

                  {/* ── SECTION 3: Meta chips row ── */}
                  <div className={cn("px-4 py-3 flex items-center gap-2 flex-wrap border-b", isDark ? "border-slate-700" : "border-slate-100")}>
                    <span className={cn("inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold", isDark ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600")}>
                      <CalendarDays className="w-3 h-3 shrink-0" /> {submission.formatted_created_at || "Date N/A"}
                    </span>
                    <span className={cn("inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase", isDark ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600")}>
                      <Tag className="w-3 h-3 shrink-0" /> {contest?.contest_type || "N/A"}
                    </span>
                    <span className={cn("inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold", isDark ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600")}>
                      <Eye className="w-3 h-3 shrink-0" /> {views.toLocaleString()} Views
                    </span>
                  </div>

                  {/* ── SECTION 4: Earnings grid ── */}
                  <div className={cn("px-4 py-3 grid grid-cols-2 gap-3 border-b", isDark ? "border-slate-700" : "border-slate-100")}>
                    <div className={cn("rounded-[10px] p-3", isDark ? "bg-slate-800/60" : "bg-slate-50")}>
                      <p className={cn("text-[10px] font-black uppercase tracking-widest mb-1", isDark ? "text-slate-500" : "text-slate-400")}>
                        {earningsDisplay?.label || "Estimated Earnings"}
                      </p>
                      <p className={cn("text-[16px] font-black", earningsDisplay?.color || (isDark ? "text-emerald-400" : "text-emerald-600"))}>
                        {earningsDisplay?.amount === "Check Ranking" ? (
                          <Link href={`/dashboard/leaderboard?contestId=${contestId}`} className="underline hover:opacity-80 transition-opacity text-[13px]">
                            Check Ranking <ExternalLink className="inline h-3 w-3 ml-1" />
                          </Link>
                        ) : `$${earningsDisplay?.amount || "0.00"} USD`}
                      </p>
                    </div>
                    <div className={cn("rounded-[10px] p-3", isDark ? "bg-slate-800/60" : "bg-slate-50")}>
                      <p className={cn("text-[10px] font-black uppercase tracking-widest mb-1", isDark ? "text-slate-500" : "text-slate-400")}>
                        {bonusLabel}
                      </p>
                      <p className={cn("text-[16px] font-black", bonusPaid ? "text-green-500" : isDark ? "text-slate-300" : "text-slate-600")}>
                        ${bonusAmountDollars} USD
                      </p>
                    </div>
                  </div>

                  {/* ── SECTION 5: Rejection block (only if rejected) ── */}
                  {submission.status === "rejected" && rejectionDetails && (
                    <div className={cn("px-4 py-3 border-b", isDark ? "border-slate-700" : "border-slate-100")}>
                      <div className="rounded-[10px] border-l-4 border-red-500 bg-red-500/5 px-3 py-2.5 flex flex-col gap-2">
                        <div>
                          <p className="text-[10px] font-black text-red-600 uppercase tracking-widest mb-0.5">Rejection Reason</p>
                          <p className="text-[13px] font-bold text-red-700 dark:text-red-300 break-words">
                            {rejectionDetails.reason}
                          </p>
                        </div>
                        {displayNote && (
                          <div>
                            <p className="text-[10px] font-black text-red-600 uppercase tracking-widest mb-0.5">Note</p>
                            <p className="text-[13px] font-medium text-red-600/80 dark:text-red-400/80 italic break-words">
                              {displayNote}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* ── SECTION 6: Action buttons ── */}
                  <div className="px-4 py-3 flex items-center gap-2">
                    <Button
                      asChild
                      size="sm"
                      className="h-9 px-4 rounded-[8px] bg-[#4211a1] hover:bg-[#350d81] text-white text-[12px] font-bold gap-2 flex-1"
                    >
                      <Link href={submission.content_link || "#"} target="_blank" rel="noopener noreferrer">
                        <Video className="w-3.5 h-3.5 shrink-0" strokeWidth={3} />

                      </Link>
                    </Button>
                    {contestId && (
                      <Button
                        asChild
                        size="sm"
                        className="h-9 px-4 rounded-[8px] bg-[#4211a1] hover:bg-[#350d81] text-white text-[12px] font-bold gap-2 flex-1"
                      >
                        <Link href={`/dashboard/opportunities/${contestId}`}>
                          <Info className="w-3.5 h-3.5 shrink-0" strokeWidth={3} />

                        </Link>
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end mt-4">
            <Button
              variant="ghost"
              className={cn("rounded-full font-bold", isDark ? "text-white hover:bg-slate-800" : "text-slate-600 hover:bg-slate-100")}
              onClick={() => setSelectedContestGroup(null)}
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

