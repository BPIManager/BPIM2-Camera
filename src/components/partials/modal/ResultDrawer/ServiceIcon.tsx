import { cn } from "@/lib/utils";
import type { SyncService } from "./syncServices";

/** サービスのアイコン。送るものは普通に、送らない（外した・送れない）ものは淡く出す */
export default function ServiceIcon({ service, className }: { service: SyncService; className?: string }) {
  return (
    <img
      src={service.icon}
      alt=""
      title={`${service.label}${service.on ? "" : service.blocked ? `（${service.blocked}）` : "（送らない）"}`}
      className={cn("size-4 shrink-0 rounded-xs transition-opacity", !service.on && "opacity-35 grayscale", className)}
    />
  );
}
