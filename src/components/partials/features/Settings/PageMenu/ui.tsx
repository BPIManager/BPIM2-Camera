import { ChevronRight } from "lucide-react";
import { PAGES, type PageKey } from "../pages";

interface Props {
  /** 一覧に出すページの親。トップの一覧は null */
  parent: PageKey | null;
  /** ページごとの、いまの状態（連携中のアカウントなど）。なければ、ページの説明を出す */
  hints: Partial<Record<PageKey, string>>;
  onOpen: (key: PageKey) => void;
}

/** ページの一覧（押すとそのページを開く） */
export default function PageMenuUi({ parent, hints, onOpen }: Props) {
  return (
    <nav className="flex flex-col">
      {PAGES.filter((p) => p.parent === parent).map(({ key, title, hint, icon: Icon }) => (
        <button key={key} type="button" onClick={() => onOpen(key)} className="flex items-center gap-3 border-b border-border py-3 text-left">
          {typeof Icon === "string" ? <img src={Icon} alt="" className="size-5 shrink-0 rounded-sm" /> : <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />}
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-sm font-medium">{title}</span>
            <span className="truncate text-xs text-muted-foreground">{hints[key] ?? hint}</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      ))}
    </nav>
  );
}
