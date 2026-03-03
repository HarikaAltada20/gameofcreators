import { Suspense } from "react";
import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import SubmissionsClient from "./SubmissionsClient";
import { SubmissionWithContest } from "@/types/supabase";

export default async function SubmissionsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/signin");
  }

  // Get user role from the database
  const { data: userData, error: userError } = await supabase
    .from("users")
    .select("user_type")
    .eq("id", user.id)
    .single();

  if (userError) {
    console.error("Error fetching user data:", userError);
    redirect("/dashboard?error=user_fetch_failed");
  }

  if (userData?.user_type !== "creator") {
    console.warn(`User ${user.id} with type ${userData?.user_type} attempted to access creator content page.`);
    redirect("/dashboard");
  }

  // 1. Fetch submissions first
  const { data: submissionsData, error: submissionsError } = await supabase
    .from("submissions")
    .select("*")
    .eq("creator_id", user.id)
    .order("created_at", { ascending: false });

  if (submissionsError) {
    console.error("Error fetching submissions:", submissionsError.message);
    return (
      <SubmissionsClient initialSubmissions={[]} fetchError={submissionsError.message} />
    );
  }

  const submissionsToFormat = submissionsData || [];
  const contestsMap = new Map();

  // 2. Fetch contests using the "contests_with_status" view (same as Opportunities page)
  // This view correctly calculates lifecycle status (Active, Upcoming, etc.)
  if (submissionsToFormat.length > 0) {
    const contestIds = [...new Set(submissionsToFormat.map(sub => sub.contest_id).filter(Boolean))];

    if (contestIds.length > 0) {
      // First, get the contest data from the primary view
      const { data: fetchedContests, error: contestError } = await supabase
        .from("contests_with_status")
        .select(`
          *,
          contest_based_details
        `)
        .in("id", contestIds);

      if (fetchedContests) {
        // 3. Manually fetch brand data (Users/Profiles) and merge them
        // This is more reliable than joining views which can sometimes return null nodes
        const advertiserIds = [...new Set(fetchedContests.map(c => c.advertiser_id).filter(Boolean))];

        const [{ data: brandUsers }, { data: brandProfiles }] = await Promise.all([
          supabase.from("users").select("id, profile_picture_url").in("id", advertiserIds),
          supabase.from("advertiser_profiles").select("id, company_name").in("id", advertiserIds)
        ]);

        fetchedContests.forEach(contest => {
          const mergedContest = {
            ...contest,
            // Add nested objects expected by the component logic
            users: brandUsers?.find(u => u.id === contest.advertiser_id) || null,
            advertiser_profiles: brandProfiles?.find(p => p.id === contest.advertiser_id) || null,
            // Ensure status fallback for the frontend logic
            status: contest.status || "active"
          };
          contestsMap.set(contest.id, mergedContest);
        });
      }
    }
  }

  // 4. Map everything back to submissions
  const formattedSubmissions = submissionsToFormat.map(sub => {
    // Crucial: some IDs might be stored as strings but the map might have them as UUIDs
    const contestIdKey = sub.contest_id;
    const contestObj = contestIdKey ? contestsMap.get(contestIdKey) : null;

    return {
      ...sub,
      contests: contestObj || null,
      formatted_created_at: sub.created_at
        ? new Date(sub.created_at).toLocaleDateString('en-US', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
        })
        : 'Date N/A'
    };
  });

  return (
    <SubmissionsClient
      initialSubmissions={(formattedSubmissions as SubmissionWithContest[]) || []}
    />
  );
}