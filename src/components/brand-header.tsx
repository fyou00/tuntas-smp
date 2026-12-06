import Image from "next/image";

interface BrandHeaderProps {
  subtitle?: string;
}

export function BrandHeader({ subtitle = "Portal Remedial Ujian" }: BrandHeaderProps) {
  return (
    <div className="inline-flex items-center gap-2.5">
      <Image
        src="/images/tut-wuri-handayani.png"
        alt="Logo Tut Wuri Handayani"
        width={34}
        height={34}
        className="w-[34px] h-[34px] object-contain shrink-0"
        priority
      />
      <div className="flex flex-col leading-tight">
        <span className="text-[18px] font-bold tracking-tight text-ink">Tuntas SMP</span>
        <span className="text-[13px] text-muted">{subtitle}</span>
      </div>
    </div>
  );
}
