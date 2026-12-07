import { Navbar } from "./_components/Navbar";
import { SessionUserProvider } from "@/components/providers/user-provider";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { toSupabaseUser } from "@/lib/supabase/user";

const LandingLayout = async ({ children }: { children: React.ReactNode }) => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <SessionUserProvider user={toSupabaseUser(user)}>
      <div className="dark:bg-dark h-full">
        <Navbar />
        <main className="h-full pt-20">{children}</main>
      </div>
    </SessionUserProvider>
  );
};
export default LandingLayout;
