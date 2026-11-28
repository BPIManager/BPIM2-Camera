import type { CSSProperties } from "react";
import { Check } from "lucide-react";
import { GUIDE_KEYS, GUIDE_LABELS } from "@/lib/vision/guides";
import type { GuideLayout } from "@/types/vision";
import FauxResult from "./FauxResult";
import { rectStyle } from "./rectStyle";

/** カメラの画面。斜めにずれた画面が動いて、白枠にぴったり重なると、枠が緑になって OK が出る。繰り返す */
export default function AlignAnimation({ layout, aspect }: { layout: GuideLayout; aspect: number }) {
  return (
    <div aria-hidden className="relative mx-auto w-48 overflow-hidden rounded-md border border-border bg-background" style={{ aspectRatio: String(aspect) }}>
      <div className="align-screen absolute inset-0 rounded-md bg-secondary" style={{ "--ax": "26px", "--ay": "-22px" } as CSSProperties}>
        <FauxResult layout={layout} />
      </div>
      {GUIDE_KEYS.map((key) => (
        <div key={key} className="align-frame absolute rounded-sm border-2" style={rectStyle(layout[key])}>
          <span className="absolute -top-4 left-0 text-[10px] whitespace-nowrap text-foreground">{GUIDE_LABELS[key]}</span>
        </div>
      ))}
      <span className="align-ok absolute top-2 right-2 flex size-7 items-center justify-center rounded-full bg-success text-background">
        <Check className="size-4" />
      </span>
    </div>
  );
}
