"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

interface SessionStatusActionsProps {
  sessionId: string;
  currentStatus: "DRAFT" | "ACTIVE" | "CLOSED";
  canActivate: boolean;
}

export function SessionStatusActions({
  sessionId,
  currentStatus,
  canActivate,
}: SessionStatusActionsProps) {
  const router = useRouter();
  const [isUpdating, setIsUpdating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const changeStatus = async (nextStatus: "DRAFT" | "ACTIVE" | "CLOSED") => {
    setErrorMsg(null);
    setIsUpdating(true);
    try {
      const response = await fetch(`/api/guru/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        setErrorMsg(data?.error ?? "Gagal mengubah status sesi.");
        return;
      }

      router.refresh();
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server.");
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap gap-2">
        {currentStatus !== "ACTIVE" && (
          <Button
            variant="primary"
            disabled={isUpdating || !canActivate}
            title={
              !canActivate
                ? "Lengkapi minimal 1 peserta dan 1 soal terlebih dahulu"
                : undefined
            }
            onClick={() => void changeStatus("ACTIVE")}
          >
            {isUpdating ? "Memproses..." : "Aktifkan sesi"}
          </Button>
        )}

        {currentStatus === "ACTIVE" && (
          <Button
            variant="secondary"
            disabled={isUpdating}
            onClick={() => void changeStatus("CLOSED")}
          >
            {isUpdating ? "Memproses..." : "Tutup sesi"}
          </Button>
        )}

        {currentStatus === "CLOSED" && (
          <Button
            variant="secondary"
            disabled={isUpdating}
            onClick={() => void changeStatus("DRAFT")}
          >
            Kembalikan ke draf
          </Button>
        )}
      </div>

      {errorMsg && (
        <p role="status" className="text-[13px] font-medium text-fail">
          {errorMsg}
        </p>
      )}
    </div>
  );
}
