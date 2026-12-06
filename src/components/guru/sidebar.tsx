"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  ClipboardList,
  FileText,
  LogOut,
  Menu,
  Users,
  UserCheck,
  X,
} from "lucide-react";
import { BrandHeader } from "@/components/brand-header";
import { Button } from "@/components/ui/button";

interface TeacherSidebarProps {
  teacherName: string;
  teacherRole: "OWNER" | "TEACHER";
}

const NAV_ITEMS = [
  { href: "/guru", label: "Daftar sesi", icon: ClipboardList, exact: true },
  { href: "/guru/kelas", label: "Kelas dan siswa", icon: Users, exact: false },
  { href: "/guru/bank-soal", label: "Bank soal", icon: FileText, exact: false },
  { href: "/guru/rekan-guru", label: "Rekan guru", icon: UserCheck, exact: false },
  { href: "/guru/mapel", label: "Pengaturan mapel", icon: BookOpen, exact: false },
];

export function TeacherSidebar({ teacherName, teacherRole }: TeacherSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/guru/login");
      router.refresh();
    } finally {
      setIsLoggingOut(false);
    }
  };

  const renderNavLinks = () => (
    <nav aria-label="Menu portal guru" className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = item.exact
          ? pathname === item.href
          : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-2.5 px-3 min-h-[44px] rounded-lg text-[14px] font-medium transition-colors ${
              isActive
                ? "bg-card text-ink font-semibold border border-border"
                : "text-body hover:bg-card/70"
            }`}
          >
            <Icon className="w-[18px] h-[18px] shrink-0 text-ink" strokeWidth={1.75} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  const renderProfileFooter = () => (
    <div className="pt-4 border-t border-border flex flex-col gap-3">
      <div className="flex flex-col gap-0.5 px-1">
        <span className="text-[14px] font-semibold text-body truncate">{teacherName}</span>
        <span className="text-[13px] text-muted">
          {teacherRole === "OWNER" ? "Guru Pemilik" : "Guru Mapel"}
        </span>
      </div>
      <Button
        variant="secondary"
        fullWidth
        disabled={isLoggingOut}
        onClick={handleLogout}
      >
        <LogOut className="w-4 h-4 shrink-0" strokeWidth={1.75} />
        <span>{isLoggingOut ? "Keluar..." : "Keluar"}</span>
      </Button>
    </div>
  );

  return (
    <>
      {/* Header seluler / layar sempit */}
      <header className="lg:hidden sticky top-0 z-30 bg-surface border-b border-border px-4 py-3 flex items-center justify-between print:hidden">
        <BrandHeader subtitle="Portal Guru" />
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
          className="inline-flex items-center justify-center w-11 h-11 rounded-lg border border-border bg-card text-ink cursor-pointer"
        >
          {mobileOpen ? (
            <X className="w-5 h-5" strokeWidth={1.75} />
          ) : (
            <Menu className="w-5 h-5" strokeWidth={1.75} />
          )}
        </button>
      </header>

      {/* Drawer seluler */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-body/25"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-[264px] max-w-[85vw] bg-surface border-r border-border p-5 flex flex-col justify-between min-h-screen">
            <div className="flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <BrandHeader subtitle="Portal Guru" />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Tutup menu"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-body hover:bg-card cursor-pointer"
                >
                  <X className="w-5 h-5" strokeWidth={1.75} />
                </button>
              </div>
              {renderNavLinks()}
            </div>
            {renderProfileFooter()}
          </aside>
        </div>
      )}

      {/* Sidebar desktop 236px sesuai spesifikasi FigCraft */}
      <aside className="hidden lg:flex lg:w-[236px] lg:shrink-0 bg-surface border-r border-border p-5 flex-col justify-between min-h-screen sticky top-0 h-screen print:hidden">
        <div className="flex flex-col gap-7">
          <BrandHeader subtitle="Portal Guru" />
          {renderNavLinks()}
        </div>
        {renderProfileFooter()}
      </aside>
    </>
  );
}
