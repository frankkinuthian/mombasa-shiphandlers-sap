"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { dashboardNav } from "@/lib/nav";
import { SidebarMenuItem, SidebarMenuButton } from "@/components/ui/sidebar";
import { LayoutDashboard, Settings, FileText, Activity } from "lucide-react";

const icons = {
  "/dashboard": LayoutDashboard,
  "/dashboard/automations": Activity,
  "/dashboard/logs": FileText,
  "/dashboard/settings": Settings,
};

export function NavItems() {
  const pathname = usePathname();

  return (
    <>
      {dashboardNav.map((item) => {
        const isActive = pathname === item.href;
        const Icon = icons[item.href as keyof typeof icons];

        return (
          <SidebarMenuItem key={item.href}>
            <SidebarMenuButton asChild isActive={isActive}>
              <Link href={item.href} className="flex items-center gap-2">
                {Icon && <Icon className="h-4 w-4" />}
                <span>{item.title}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </>
  );
}
