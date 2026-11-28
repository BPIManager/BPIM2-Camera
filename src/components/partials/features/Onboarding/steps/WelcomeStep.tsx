import BrandMark from "@/components/partials/common/BrandMark";
import Button from "@/components/ui/button";
import { PRIVACY_URL, TERMS_URL } from "@/lib/links";

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="underline">
      {children}
    </a>
  );
}

/** ① ロゴ・利用規約とプライバシーポリシーへのリンク・同意して始める */
export default function WelcomeStep({ onAgree }: { onAgree: () => void }) {
  return (
    <div className="flex min-h-full flex-col justify-between gap-8">
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <BrandMark />
        <h1 className="text-2xl font-semibold">IIDX Camera</h1>
        <p className="text-sm text-muted-foreground">リザルト画面の撮影をもっと便利に</p>
      </div>
      <div className="flex flex-col gap-4">
        <p className="text-center text-xs leading-relaxed text-muted-foreground">
          ご利用いただくにあたり、<ExternalLink href={TERMS_URL}>利用規約</ExternalLink>と<ExternalLink href={PRIVACY_URL}>プライバシーポリシー</ExternalLink>に同意したものとみなします。
        </p>
        <Button size="lg" onClick={onAgree}>
          同意して始める
        </Button>
      </div>
    </div>
  );
}
