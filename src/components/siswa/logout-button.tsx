"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export function StudentLogoutButton() {
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <Button variant="secondary" disabled={isLoggingOut} onClick={handleLogout}>
      <LogOut className="w-4 h-4 shrink-0" strokeWidth={1.75} />
      <span>{isLoggingOut ? "Keluar..." : "Keluar"}</span>
    </Button>
  );
}
