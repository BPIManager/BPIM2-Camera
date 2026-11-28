import { useRef } from "react";
import CameraPickerUi from "./ui";
import { useCameraOptions } from "./useCameraOptions";
import { useCameraPreview } from "./useCameraPreview";

interface Props {
  /** 選んだカメラの deviceId。null は「自動（背面カメラ）」 */
  value: string | null;
  onChange: (deviceId: string | null) => void;
}

/** 使うカメラの選択。カメラの一覧と、選んだカメラのプレビューを受け持つ */
export default function CameraPicker({ value, onChange }: Props) {
  const { status, cameras } = useCameraOptions();
  const videoRef = useRef<HTMLVideoElement>(null);
  const previewFailed = useCameraPreview(videoRef, status === "ready", value);
  return <CameraPickerUi status={status} cameras={cameras} value={value} onChange={onChange} videoRef={videoRef} previewFailed={previewFailed} />;
}
