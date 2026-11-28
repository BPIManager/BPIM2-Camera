import Label from "@/components/ui/label";

/** ラベルと説明の下に、選択肢やボタンを置いた 1 項目 */
export default function SettingBlock({ label, hint, children }: { label: string; hint: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-b border-border py-3">
      <Label>{label}</Label>
      <p className="text-xs text-muted-foreground">{hint}</p>
      {children}
    </div>
  );
}
