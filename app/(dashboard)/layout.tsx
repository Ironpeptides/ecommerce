
import { Suspense } from "react";
import type { ReactNode } from "react";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/config/auth";
import { PermissionsProvider } from "@/components/auth/PermissionsProvider";
import Navbar from "@/components/dashboard/Navbar";
import Sidebar from "@/components/dashboard/Sidebar";
import MobileNav from "@/components/dashboard/MobileNav";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect("/login");
  }
  const user = session.user;

  return (
    // `dashboard-luxury` remaps your shadcn colour tokens (see dashboard-theme.css),
    // so every existing page/card/table/input inside picks up the dark luxury look.
    <PermissionsProvider permissions={user.permissions ?? []}>
      
       <div className="dashboard-luxury min-h-screen w-full bg-background text-foreground">
      {/* Suspense is required because these components read useSearchParams() */}
      <Suspense fallback={null}>
        <Sidebar session={session} />
      </Suspense>

      <div className="lg:ml-[280px]">
        <Suspense fallback={<div className="h-16 border-b border-[#2B2823] lg:h-20" />}>
          <Navbar session={session} />
        </Suspense>

        {/* Bottom padding clears the floating tab bar on mobile */}
        <main className="px-4 pb-32 pt-8 sm:px-8 lg:px-10 lg:pb-12">{children}</main>
      </div>

      <Suspense fallback={null}>
        <MobileNav session={session} />
      </Suspense>
    </div>
      
    </PermissionsProvider>
    
   
  );
}