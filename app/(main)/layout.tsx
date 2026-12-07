import { redirect } from "next/navigation";

import Navigation from "./_components/Navigation";
import { SearchCommand } from "@/components/search-command";
import { SessionUserProvider } from "@/components/providers/user-provider";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { toSupabaseUser } from "@/lib/supabase/user";

const MainLayout = async ({ children }: { children: React.ReactNode }) => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  return (
    <SessionUserProvider user={toSupabaseUser(user)}>
      <div className="dark:bg-dark flex h-full">
        <Navigation />
        <main className="h-full flex-1 overflow-y-auto">
          <SearchCommand />
          {children}
        </main>
      </div>
    </SessionUserProvider>
  );
};
export default MainLayout;
