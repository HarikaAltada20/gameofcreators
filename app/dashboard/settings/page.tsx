import React, { Suspense } from "react";
import SettingsPage from "./client";
import { createClient } from "@/utils/supabase/server";

function SettingsLoading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#7F39EC] border-t-transparent" />
    </div>
  );
}

export default async function page() {
  const supabase = await createClient();
  const { data: user } = await supabase.auth.getUser();
  return (
    <Suspense fallback={<SettingsLoading />}>
      <SettingsPage user={user?.user} />
    </Suspense>
  );
}
