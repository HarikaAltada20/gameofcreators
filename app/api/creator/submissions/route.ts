import { createClient } from "@/utils/supabase/server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Fetch all submissions for the logged-in creator
    const { data: submissionsData, error: submissionsError } = await supabase
        .from("submissions")
        .select("*")
        .eq("creator_id", user.id)
        .order("created_at", { ascending: false });

    if (submissionsError) {
        return NextResponse.json(
            { error: submissionsError.message },
            { status: 500 }
        );
    }

    const submissionsToFormat = submissionsData || [];

    // Fetch contest data
    const contestIds = [
        ...new Set(
            submissionsToFormat.map((sub) => sub.contest_id).filter(Boolean)
        ),
    ];

    let contestsData: any[] = [];
    if (contestIds.length > 0) {
        const { data: fetchedContests } = await supabase
            .from("contests")
            .select(
                "id, title, contest_type, contest_based_details, end_date, post_contest_status"
            )
            .in("id", contestIds);
        contestsData = fetchedContests || [];
    }

    const contestsMap = new Map<string, any>();
    contestsData.forEach((contest) => contestsMap.set(contest.id, contest));

    const formattedSubmissions = submissionsToFormat.map((sub) => ({
        ...sub,
        contests: sub.contest_id ? contestsMap.get(sub.contest_id) || null : null,
        formatted_created_at: sub.created_at
            ? new Date(sub.created_at).toLocaleDateString("en-US", {
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
            })
            : "Date N/A",
    }));

    return NextResponse.json({ submissions: formattedSubmissions });
}
