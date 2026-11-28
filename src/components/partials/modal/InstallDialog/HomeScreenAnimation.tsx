import BrandMark from "@/components/partials/common/BrandMark";

/** 「ホーム画面」に見立てた面に、アプリのアイコンが落ちて収まる。ぐるぐる繰り返す */
export default function HomeScreenAnimation() {
  return (
    <div aria-hidden className="relative mx-auto flex h-40 w-full max-w-64 flex-col items-center justify-center overflow-hidden rounded-2xl border border-border bg-secondary/60">
      <div className="grid grid-cols-4 gap-3">
        {Array.from({ length: 8 }, (_, i) => (
          <span key={i} className="size-9 rounded-xl bg-muted/70" />
        ))}
      </div>
      <div className="install-drop absolute top-1/2 left-1/2 -mt-5 -ml-5">
        <BrandMark className="size-10 rounded-xl shadow-lg" />
      </div>
      <span className="install-ring absolute top-1/2 left-1/2 -mt-5 -ml-5 size-10 rounded-xl border-2 border-primary" />
    </div>
  );
}
