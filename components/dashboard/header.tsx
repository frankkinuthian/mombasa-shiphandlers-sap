"use client";

import React from "react";
import { SidebarTrigger } from "@/components/ui/sidebar";

export function Header() {
  return (
    <header className="flex h-14 items-center border-b bg-background px-4">
      <div className="flex items-center gap-2">
        <SidebarTrigger className="h-8 w-8" />
        <h1 className="text-lg font-semibold">Dashboard</h1>
      </div>
    </header>
  );
}
