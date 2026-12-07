import { redirect } from "next/navigation";

import Navigation from "./_components/Navigation";
import { SearchCommand } from "@/components/search-command";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const MainLayout = async ({ children }: { children: React.ReactNode }) => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  return (
    <div className="dark:bg-dark flex h-full">
      <Navigation />
      <main className="h-full flex-1 overflow-y-auto">
        <SearchCommand />
        {children}
      </main>
    </div>
  );
};
export default MainLayout;
