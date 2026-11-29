import React, { useEffect, useRef, useState } from 'react';
import { Film, Monitor, Trash2, Upload, Video } from 'lucide-react';
import { DemoVideoScenario, generateDemoBugVideo } from '../utils/sampleVideoRecorder';

interface VideoInputPanelProps {
  videoFile: File | null;
  onVideoChange: (file: File | null) => void;
  seekSeconds: number | null;
  onSeekHandled: () => void;
  activePresetId: string;
  onOpenLab: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const VideoInputPanel: React.FC<VideoInputPanelProps> = ({
  videoFile,
  onVideoChange,
  seekSeconds,
  onSeekHandled,
  activePresetId,
  onOpenLab,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isRecordingScreen, setIsRecordingScreen] = useState(false);
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const [generatingSamplePct, setGeneratingSamplePct] = useState<number | null>(null);

  useEffect(() => {
    if (!videoFile) {
      setVideoUrl(null);
      setDuration(0);
      setCurrentTime(0);
      return;
    }
    const url = URL.createObjectURL(videoFile);
    setVideoUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [videoFile]);

  useEffect(() => {
    if (seekSeconds === null || !videoElRef.current) return;
    const vid = videoElRef.current;
    vid.currentTime = Math.max(0, Math.min(seekSeconds, vid.duration || seekSeconds));
    vid.pause();
    onSeekHandled();
  }, [seekSeconds, onSeekHandled]);

  const handleFilesSelected = (fileList: FileList | null) => {
    setRecordingError(null);
    if (!fileList || fileList.length === 0) return;
    const file = fileList[0];
    if (!file.type.startsWith('video/')) {
      setRecordingError('Unsupported file format. Please upload an .mp4, .webm, or .mov video.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setRecordingError('Video exceeds 25 MB limit. Please upload a shorter clip.');
      return;
    }
    onVideoChange(file);
  };

  const handleStartScreenCapture = async () => {
    setRecordingError(null);
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setRecordingError(
        'Browser screen capture is unavailable in this frame. Upload a recording or generate a sample capture below.'
      );
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
      streamRef.current = displayStream;

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(displayStream, { mimeType });
      mediaRecorderRef.current = recorder;

      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const file = new File([blob], `screen-capture-${Date.now()}.webm`, {
          type: 'video/webm',
        });
        onVideoChange(file);
        setIsRecordingScreen(false);
        displayStream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      };

      displayStream.getVideoTracks()[0].addEventListener('ended', () => {
        if (recorder.state === 'recording') {
          recorder.stop();
        }
      });

      recorder.start(250);
      setIsRecordingScreen(true);
    } catch (err) {
      setIsRecordingScreen(false);
      setRecordingError(
        err instanceof Error
          ? `Screen capture cancelled or blocked (${err.message}). Upload an .mp4/.webm or use Sample Capture.`
          : 'Screen capture was cancelled or blocked.'
      );
    }
  };

  const handleStopScreenCapture = () => {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleGenerateSampleVideo = async () => {
    setRecordingError(null);
    setGeneratingSamplePct(0);
    const scenario = activePresetId as DemoVideoScenario;
    try {
      const file = await generateDemoBugVideo(scenario, (pct) =>
        setGeneratingSamplePct(pct)
      );
      onVideoChange(file);
    } catch (err) {
      setRecordingError(
        err instanceof Error ? err.message : 'Failed to generate sample recording.'
      );
    } finally {
      setGeneratingSamplePct(null);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Screen Recording Input
          </h2>
          <p className="text-xs text-slate-500">
            Upload a bug reproduction clip (.mp4, .webm) or capture directly
          </p>
        </div>

        <div className="flex items-center gap-2">
          {videoFile && (
            <button
              type="button"
              onClick={() => onVideoChange(null)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenLab}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Monitor className="h-3.5 w-3.5" />
            <span>Open Bug Lab</span>
          </button>
        </div>
      </div>

      <div className="p-5">
        {recordingError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
          >
            {recordingError}
          </div>
        )}

        {videoUrl && videoFile ? (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-950">
              <video
                ref={videoElRef}
                src={videoUrl}
                controls
                playsInline
                onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                className="aspect-video w-full object-contain"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <div className="flex items-center gap-2 min-w-0">
                <Film className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="truncate font-medium text-slate-700">
                  {videoFile.name}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {formatBytes(videoFile.size)}
                </span>
              </div>
              <div className="font-mono tabular-nums text-slate-600">
                {formatTime(currentTime)} / {formatTime(duration)}
              </div>
            </div>
          </div>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFilesSelected(e.dataTransfer.files);
            }}
            className={`flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-10 text-center transition-colors ${
              isDragging
                ? 'border-blue-600 bg-blue-50/50'
                : 'border-slate-300 bg-slate-50/70'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
              onChange={(e) => handleFilesSelected(e.target.files)}
              className="sr-only"
            />

            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700">
              <Video className="h-5 w-5" />
            </div>

            <p className="text-sm font-medium text-slate-900">
              Drop a screen recording here, or choose a capture source
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Supports .mp4, .webm, and .mov up to 25 MB · Audio narration supported
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Video</span>
              </button>

              {isRecordingScreen ? (
                <button
                  type="button"
                  onClick={handleStopScreenCapture}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-red-700 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Stop Recording</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStartScreenCapture}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Monitor className="h-3.5 w-3.5" />
                  <span>Record Tab</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleGenerateSampleVideo}
                disabled={generatingSamplePct !== null}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-100 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Film className="h-3.5 w-3.5" />
                <span>
                  {generatingSamplePct !== null
                    ? `Capturing Demo (${generatingSamplePct}%)`
                    : 'Record 5s Demo Bug'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
