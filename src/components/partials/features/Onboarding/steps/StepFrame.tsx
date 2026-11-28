import type { Settings } from "@/lib/storage/settings";

/** 設定を扱うステップが受け取るもの */
export interface StepProps {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  onNext: () => void;
}

interface Props {
  title: string;
  lead?: string;
  children?: React.ReactNode;
  actions: React.ReactNode;
}

/** ステップの共通の枠。見出しと説明、中身、下に固定するボタン */
export default function StepFrame({ title, lead, children, actions }: Props) {
  return (
    <div className="flex min-h-full flex-col gap-6">
      <div className="flex flex-1 flex-col gap-4">
        <h1 className="text-xl font-semibold">{title}</h1>
        {lead && <p className="text-sm leading-relaxed text-muted-foreground">{lead}</p>}
        {children}
      </div>
      {/* 内容が長くてスクロールするときも、ボタンは下に固定する（親の p-6 を打ち消して端まで背景を敷く） */}
      <div className="sticky bottom-0 -mx-6 -mb-6 flex flex-col gap-2 bg-background px-6 pt-3 pb-6">{actions}</div>
    </div>
  );
}

/** 設定せずに進む、目立たないリンク */
export function SkipLink({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="self-center py-1 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
      {children}
    </button>
  );
}
