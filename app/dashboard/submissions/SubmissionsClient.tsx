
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
import { ExternalLink, Filter, Video, AlertCircle, Info, ArrowRight } from "lucide-react";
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
import Image from "next/image";
import React from "react";
import { centsToDollars } from "@/lib/currency-utils";
import { getFullRejectionDetails } from "@/lib/submission-metadata";
import { cn } from "@/lib/utils";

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
type PlatformFilter = "all" | "youtube" | "instagram" | "twitter" | "other";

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

    setFilteredSubmissions(submissions);
  }, [allSubmissions, contestTypeFilter, statusFilter, platformFilter]);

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
    <div>
      <div className="flex flex-col sm:flex-row items-center justify-between mb-6 gap-4">
        <h1 className="text-2xl font-bold">My Submissions</h1>
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          <Button asChild className="w-full text-md py-3 sm:w-auto">
            <Link href="/dashboard/opportunities">Find Opportunities</Link>
          </Button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4 mb-3">
        <Select
          value={contestTypeFilter}
          onValueChange={(value) =>
            setContestTypeFilter(value as ContestTypeFilter)
          }
        >
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Filter by Type" />
          </SelectTrigger>
          <SelectContent isDark={isDark}>
            <SelectItem isDark={isDark} value="all">All Types of Contests</SelectItem>
            <SelectItem isDark={isDark} value="leaderboard">Leaderboard</SelectItem>
            <SelectItem isDark={isDark} value="cpm">CPM</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={platformFilter}
          onValueChange={(value) => setPlatformFilter(value as PlatformFilter)}
        >
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Filter by Platform" />
          </SelectTrigger>
          <SelectContent isDark={isDark}>
            <SelectItem isDark={isDark} value="all">All Platforms</SelectItem>
            <SelectItem isDark={isDark} value="youtube">YouTube</SelectItem>
            <SelectItem isDark={isDark} value="instagram">Instagram</SelectItem>
          </SelectContent>
        </Select>
        {/* Consider replacing Button with Tabs for status filters for better UX */}
        <button className="w-full sm:w-auto py-2.5 px-4 border rounded-md flex items-center">
          <Filter className="h-4 w-4 mr-2" />
          <span>Filter by Status (Soon)</span>
        </button>
      </div>
      {/* Enhanced Tabs with better visual distinction and responsive design */}
      <Tabs
        defaultValue="all"
        value={statusFilter}
        onValueChange={(value) => setStatusFilter(value as StatusFilter)}
        className="mt-10 mb-8 overflow-visible"
      >
        <TabsList className="flex gap-4 bg-transparent border-none py-10 px-2 -my-10 h-auto overflow-visible items-center">
          <TabsTrigger
            value="all"
            className={cn(
              "border text-md h-11 px-4 btn-status-tab",
              isDark ? "text-purple-100 border-purple-800/50" : "text-[#7F39EC] border-purple-200 bg-white"
            )}
          >
            All
          </TabsTrigger>
          <TabsTrigger
            value="active"
            className={cn(
              "border text-md h-11 px-4 btn-status-tab",
              isDark ? "text-purple-100 border-purple-800/50" : "text-[#7F39EC] border-purple-200 bg-white"
            )}
          >
            Active
          </TabsTrigger>
          <TabsTrigger
            value="pending"
            className={cn(
              "border text-md h-11 px-4 btn-status-tab",
              isDark ? "text-purple-100 border-purple-800/50" : "text-[#7F39EC] border-purple-200 bg-white"
            )}
          >
            Pending
          </TabsTrigger>
          <TabsTrigger
            value="verified"
            className={cn(
              "border text-md h-11 px-4 btn-status-tab",
              isDark ? "text-purple-100 border-purple-800/50" : "text-[#7F39EC] border-purple-200 bg-white"
            )}
          >
            Verified
          </TabsTrigger>
          <TabsTrigger
            value="rejected"
            className={cn(
              "border text-md h-11 px-4 btn-status-tab",
              isDark ? "text-purple-100 border-purple-800/50" : "text-[#7F39EC] border-purple-200 bg-white"
            )}
          >
            Rejected
          </TabsTrigger>
          <TabsTrigger
            value="ended"
            className={cn(
              "border text-md h-11 px-4 btn-status-tab",
              isDark ? "text-purple-100 border-purple-800/50" : "text-[#7F39EC] border-purple-200 bg-white"
            )}
          >
            Ended
          </TabsTrigger>
          <TabsTrigger
            value="paid"
            className={cn(
              "border text-md h-11 px-4 btn-status-tab",
              isDark ? "text-purple-100 border-purple-800/50" : "text-[#7F39EC] border-purple-200 bg-white"
            )}
          >
            Paid
          </TabsTrigger>
        </TabsList>

        <TabsContent value={statusFilter} className="space-y-4">
          <div>
            <div className="py-4 md:px-4">
              <div className="flex items-start justify-between flex-wrap gap-2">
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-xl md:text-2xl font-bold truncate">
                    {filterDisplayInfo[statusFilter].title}
                  </CardTitle>
                  <p className="mt-1 text-sm md:text-[14px] text-muted-foreground">
                    {filterDisplayInfo[statusFilter].description}
                  </p>
                </div>
                <Badge
                  variant="secondary"
                  className={cn(
                    "px-4 py-1.5 text-[13px] font-bold flex-shrink-0 rounded-full mr-6 shadow-sm border transition-all",
                    isDark
                      ? "bg-slate-700 text-white border-slate-600"
                      : "bg-white text-slate-500 border-slate-200"
                  )}
                >
                  {filteredSubmissions.length} submission
                  {filteredSubmissions.length !== 1 ? "s" : ""}
                </Badge>
              </div>
            </div>
            <CardContent>
              <div className="grid gap-6">
                {filteredSubmissions.map((submission) => {
                  const contest = submission.contests;
                  // Correctly extract the nested cpm_contest object and type it
                  const cpmConfig =
                    contest?.contest_type === "cpm" &&
                      contest.contest_based_details &&
                      typeof contest.contest_based_details === "object" &&
                      contest.contest_based_details !== null &&
                      "cpm_contest" in contest.contest_based_details
                      ? (contest.contest_based_details
                        .cpm_contest as unknown as CpmContestDetails)
                      : null;

                  const displayStatus = getDisplayStatus(submission);
                  const views = submission.views ?? 0;
                  const contestId = submission.contests?.id;
                  const isEnded = contest?.end_date
                    ? new Date(contest.end_date) < new Date()
                    : false;
                  const rejectionDetails =
                    submission.status === "rejected"
                      ? getFullRejectionDetails(submission.metadata)
                      : null;

                  let primaryEarningsDisplay: React.ReactNode | null = null;

                  if (contest?.contest_type === "cpm") {
                    let cpmLabel = "";
                    let cpmAmount: string | number = "0.00";

                    if (submission.status === "paid") {
                      cpmLabel = "Paid";
                      // Convert cents to dollars for display
                      const earningsInDollars = submission.earnings
                        ? centsToDollars(submission.earnings)
                        : 0;
                      cpmAmount = earningsInDollars.toFixed(2);
                    } else if (submission.status === "rejected") {
                      cpmLabel = isEnded ? "Earnings" : "Estimated Earnings";
                      cpmAmount = "0.00";
                    } else {
                      // pending or verified
                      let effectiveViews = views;
                      if (
                        cpmConfig?.min_views != null &&
                        views < cpmConfig.min_views
                      ) {
                        effectiveViews = 0;
                      } else if (
                        cpmConfig?.max_views != null &&
                        views > cpmConfig.max_views
                      ) {
                        effectiveViews = cpmConfig.max_views;
                      }
                      const calculatedEarnings =
                        (effectiveViews * (cpmConfig?.cpm_rate_usd || 0)) /
                        1000;
                      cpmAmount = calculatedEarnings.toFixed(2);
                      if (isEnded) {
                        cpmLabel = "Final Earnings";
                      } else {
                        cpmLabel = "Estimated Earnings";
                      }
                    }
                    primaryEarningsDisplay = (
                      <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                        {cpmLabel}: ${cpmAmount} USD
                      </p>
                    );
                  } else if (contest?.contest_type === "leaderboard") {
                    // Simplified leaderboard logic using calculateLeaderboardEarnings function
                    console.log("🏆 Processing leaderboard contest:", {
                      submissionId: submission.id,
                      contestId: contestId,
                      isEnded,
                      status: submission.status,
                      hasContestDetails: !!contest?.contest_based_details,
                      contestBasedDetails: contest?.contest_based_details,
                      postContestStatus: contest?.post_contest_status,
                    });

                    // Use the simplified earnings calculation for all cases
                    const earningsData = calculateLeaderboardEarnings(
                      submission,
                      contest
                    );

                    console.log("🎯 Earnings data result:", earningsData);

                    if (earningsData.label === "check_leaderboard") {
                      console.log("🔗 Setting leaderboard link display");
                      primaryEarningsDisplay = (
                        <Link
                          href={`/dashboard/opportunities/${contestId}#leaderboard`}
                          className="text-xs text-sky-600 dark:text-sky-400 hover:underline mt-0.5 block"
                        >
                          Check your ranking and earnings in the leaderboard.
                        </Link>
                      );
                    } else if (earningsData.label === "No Prize Won") {
                      console.log("❌ Setting no prize won display");
                      primaryEarningsDisplay = (
                        <div className="mt-0.5">
                          <p className="text-xs font-semibold text-gray-600 dark:text-gray-400">
                            No Prize Won:{" "}
                            <span className="font-bold">$0.00</span> USD
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">
                            Keep creating amazing content! 🎬
                          </p>
                        </div>
                      );
                    } else if (earningsData.label === "Submission Rejected") {
                      console.log("🚫 Setting rejected display");
                      primaryEarningsDisplay = (
                        <div className="mt-0.5">
                          <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                            Submission Rejected:{" "}
                            <span className="font-bold">$0.00</span> USD
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">
                            Check contest guidelines for next time.
                          </p>
                        </div>
                      );
                    } else {
                      console.log("💰 Setting earnings display:", earningsData);
                      primaryEarningsDisplay = (
                        <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                          {earningsData.label}:{" "}
                          <span className="font-bold">
                            ${earningsData.amount.toFixed(2)}
                          </span>{" "}
                          USD
                        </p>
                      );
                    }
                  }
                  // If contest_type is other than 'cpm' or 'leaderboard', primaryEarningsDisplay remains null.

                  return (
                    <div
                      key={submission.id}
                      className={cn(
                        "rounded-xl p-5 flex flex-col gap-5 transition-all duration-300",
                        isDark ? "border border-slate-800 bg-[#0B0E14]" : "border border-[#D1B7F9] bg-white shadow-sm"
                      )}
                    >
                      {/* Top Row: Thumbnail, Info, and Actions */}
                      <div className="flex flex-col lg:flex-row items-start gap-6">
                        {/* Left Side: Thumbnail */}
                        <div className="relative w-full lg:w-[320px] aspect-video group overflow-hidden rounded-2xl border-2 border-slate-200 dark:border-slate-800 shrink-0 shadow-md">
                          {(() => {
                            const isInstagram = (submission.platform || "").toLowerCase() === "instagram";
                            const isBroken = !!brokenThumbs[submission.id];
                            const hasThumb = !!submission.video_thumbnail_url;
                            const shouldShowIgPoster = isInstagram && (!hasThumb || isBroken);

                            if (shouldShowIgPoster) {
                              return (
                                <Image
                                  src="/instagram-poster.svg"
                                  alt="Instagram content"
                                  fill
                                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                                  priority={false}
                                />
                              );
                            }

                            if (hasThumb) {
                              return (
                                <Image
                                  src={submission.video_thumbnail_url as string}
                                  alt={submission.video_title || "Video thumbnail"}
                                  fill
                                  className="object-cover transition-transform duration-700 group-hover:scale-110"
                                  onError={() =>
                                    setBrokenThumbs((prev) => ({
                                      ...prev,
                                      [submission.id]: true,
                                    }))
                                  }
                                />
                              );
                            }

                            return (
                              <div className="w-full h-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                                <Video className="h-16 w-16 text-slate-400" />
                              </div>
                            );
                          })()}
                          {/* High-Visibility Platform Tag */}
                          <div className="absolute top-4 left-4 px-4 py-2 bg-black/90 backdrop-blur-xl rounded-xl text-xs font-black text-white uppercase tracking-[0.2em] border border-white/20 shadow-2xl">
                            {submission.platform || "Video"}
                          </div>
                        </div>

                        {/* Middle: Title Section */}
                        <div className="flex-grow flex flex-col justify-start min-w-0 w-full lg:pt-0">
                          <div className="flex flex-col gap-0">
                            <div className="flex items-center gap-3">
                              {contestId ? (
                                <Link
                                  href={`/dashboard/opportunities/${contestId}`}
                                  className="group/title inline-block w-fit"
                                >
                                  <h3 className={cn(
                                    "text-2xl md:text-3xl font-black leading-none tracking-tight transition-colors",
                                    isDark ? "text-white group-hover/title:text-[#BC83FA]" : "text-slate-900 group-hover/title:text-[#4A00BE]"
                                  )}>
                                    {contest?.title || "Contest Title N/A"}
                                  </h3>
                                </Link>
                              ) : (
                                <h3 className={cn(
                                  "text-2xl md:text-3xl font-black leading-none tracking-tight",
                                  isDark ? "text-white" : "text-slate-900"
                                )}>
                                  {contest?.title || "Contest Title N/A"}
                                </h3>
                              )}

                              <Badge
                                className={cn(
                                  "text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 shrink-0",
                                  getStatusBadgeColor(submission.status, contest?.end_date)
                                )}
                              >
                                {displayStatus}
                              </Badge>
                            </div>

                            <div className="flex flex-wrap items-center gap-3 mt-1.5">
                              <span className="text-sm font-bold text-slate-500 dark:text-slate-400">
                                Submitted {submission.formatted_created_at || "Date N/A"}
                              </span>
                              {contest?.contest_type && (
                                <Badge
                                  variant={contest.contest_type === "cpm" ? "secondary" : "default"}
                                  className="text-xs h-6 px-2 font-black uppercase tracking-wider"
                                >
                                  {contest.contest_type.toUpperCase()}
                                </Badge>
                              )}
                              <div className="flex items-center gap-1.5 ml-1 border-l-2 border-slate-200 dark:border-slate-800 pl-3">
                                <span className={cn(
                                  "text-lg lg:text-xl font-black",
                                  isDark ? "text-white" : "text-black"
                                )}>
                                  {views.toLocaleString()}
                                </span>
                                <span className={cn(
                                  "text-xs uppercase font-black tracking-widest leading-none",
                                  isDark ? "text-slate-300" : "text-slate-600"
                                )}>
                                  views
                                </span>
                              </div>
                            </div>

                            {/* Earnings & Bonus Display: Moved below submitted */}
                            <div className="mt-2 flex flex-col gap-0.5">
                              {primaryEarningsDisplay}

                              {/* Bonus Display Section */}
                              {(() => {
                                const bonusAmount = (submission as any).bonus_amount || 0;
                                const bonusInDollars = centsToDollars(bonusAmount);
                                const isEarned = bonusInDollars > 0;

                                return (
                                  <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                                    {isEarned ? "Bonus Earned" : "Estimated Bonus"}: ${bonusInDollars.toFixed(2)} USD
                                  </p>
                                );
                              })()}
                            </div>
                          </div>

                          {isEnded &&
                            submission.contests?.post_contest_status &&
                            postContestStatusMap[submission.contests.post_contest_status] && (
                              <div className="mt-3 inline-flex items-center gap-2 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 w-fit">
                                <Info className="h-3 w-3 text-slate-500" />
                                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                                  Stage: {postContestStatusMap[submission.contests.post_contest_status]}
                                </span>
                              </div>
                            )}
                        </div>

                        {/* Right Side: Action Buttons horizontally aligned */}
                        <div className="flex flex-row items-center justify-end gap-3 self-end min-w-fit shrink-0 mt-4 lg:mt-0">
                          <Button
                            asChild
                            className="btn-action-purple"
                          >
                            <Link
                              href={submission.content_link || "#"}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={cn(
                                "flex items-center gap-2",
                                !submission.content_link && "pointer-events-none opacity-50 transition-all"
                              )}
                            >
                              <Video className="h-4 w-4" />
                              VIEW CONTENT
                            </Link>
                          </Button>

                          <Button
                            asChild
                            className="btn-action-purple"
                          >
                            <Link
                              href={`/dashboard/opportunities/${contestId}`}
                              className="flex items-center gap-2"
                            >
                              <Info className="h-4 w-4" />
                              VIEW CONTEST
                            </Link>
                          </Button>
                        </div>
                      </div>


                      {/* Bottom Section: Compact Rejection Container */}
                      {submission.status === "rejected" && rejectionDetails && (
                        <div className={cn(
                          "rounded-xl p-3 w-full border border-red-200/60 shadow-lg transition-colors",
                          isDark ? "bg-[#0f111a] border-slate-800" : "bg-red-50"
                        )}>
                          <div className="flex items-center gap-3">
                            <div className="h-7 w-7 rounded-full bg-red-100/80 dark:bg-red-50 flex items-center justify-center shrink-0">
                              <AlertCircle className="h-4 w-4 text-red-600" />
                            </div>
                            <div className="flex-grow flex flex-col sm:flex-row sm:items-center gap-x-6 gap-y-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-black text-red-600 uppercase tracking-widest shrink-0">
                                  Rejection Reason:
                                </span>
                                <span className={cn(
                                  "text-sm font-black",
                                  isDark ? "text-red-400" : "text-red-700"
                                )}>
                                  {rejectionDetails.reason}
                                </span>
                              </div>

                              {rejectionDetails.additionalNotes && (
                                <div className="flex items-center gap-2 sm:border-l border-red-200 dark:border-slate-800 sm:pl-4">
                                  <span className="text-[11px] font-black text-red-600 uppercase tracking-widest shrink-0">
                                    Note:
                                  </span>
                                  <span className={cn(
                                    "text-sm font-bold italic",
                                    isDark ? "text-red-300" : "text-red-800"
                                  )}>
                                    {rejectionDetails.additionalNotes}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </div>

          {filteredSubmissions.length === 0 && (
            <div className="col-span-full text-center py-12">
              <Video className="h-12 w-12 mx-auto text-gray-400 mb-4" />
              <h2 className="text-xl font-medium mb-2">No submissions found</h2>
              <p className="text-muted-foreground mb-4">
                You haven't submitted any content for contests matching the
                current filter criteria.
              </p>
              <Button asChild>
                <Link href="/dashboard/opportunities">
                  Browse Opportunities
                </Link>
              </Button>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

