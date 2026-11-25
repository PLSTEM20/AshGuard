import { Camera, ImagePlus, RotateCcw, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { api, compressImage, errorMessage } from "../api";
import { useToast } from "../context/ToastContext";
import Modal from "./Modal";
import { Spinner } from "./Loading";

export interface UploadedPhoto {
  url: string;
  width?: number | null;
  height?: number | null;
}

interface PhotoCaptureProps {
  photoUrl: string | null;
  onUploaded: (photo: UploadedPhoto) => void;
  onClear: () => void;
  onBusyChange?: (busy: boolean) => void;
  demoPhotoUrl?: string;
  allowDemo?: boolean;
  label?: string;
  hint?: string;
  compact?: boolean;
}

export default function PhotoCapture({
  photoUrl,
  onUploaded,
  onClear,
  onBusyChange,
  demoPhotoUrl = "/seed/eab-holes.jpg",
  allowDemo = true,
  label = "Tree photograph",
  hint = "A clear trunk close-up and a wider canopy shot work best. Avoid faces and house numbers.",
  compact = false,
}: PhotoCaptureProps) {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [uploading, setUploading] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  useEffect(() => {
    onBusyChange?.(uploading);
  }, [uploading, onBusyChange]);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  useEffect(() => () => stopCamera(), []);

  const openCamera = async () => {
    setCameraError(null);
    setCameraOpen(true);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("This browser cannot open the camera. Use Upload a photo instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch (error) {
      setCameraError(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "Camera permission was declined. You can upload a photo from your device instead."
          : "The camera could not be opened. You can upload a photo from your device instead.",
      );
    }
  };

  const closeCamera = () => {
    stopCamera();
    setCameraOpen(false);
    setCameraError(null);
  };

  const processFile = async (file: File, origin: "upload" | "camera" | "sample") => {
    if (!file.type.startsWith("image/")) {
      showToast({ title: "Choose an image", message: "JPEG, PNG, or WebP photographs work best.", tone: "error" });
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      showToast({ title: "That photo is too large", message: "Choose an image smaller than 20 MB.", tone: "error" });
      return;
    }
    setUploading(true);
    try {
      const compressed = await compressImage(file);
      const nextPreview = URL.createObjectURL(compressed);
      setPreviewUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return nextPreview;
      });
      const uploaded = await api.upload(compressed, compressed.name);
      onUploaded({ ...uploaded, url: uploaded.url });
      showToast({
        title: origin === "sample" ? "Pilot sample prepared" : "Photo ready",
        message:
          origin === "sample"
            ? "This sample image will be used only for the demonstration flow."
            : "Your photo is stored privately and attached to this observation.",
        tone: "info",
      });
    } catch (error) {
      showToast({ title: "Photo upload failed", message: errorMessage(error), tone: "error" });
      setPreviewUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return null;
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) void processFile(file, "upload");
  };

  const clearPhoto = () => {
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
    onClear();
  };

  const capturePhoto = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      setCameraError("The camera image is not ready yet. Try again in a moment.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    closeCamera();
    if (!blob) {
      showToast({ title: "Could not capture the photo", message: "Please try again.", tone: "error" });
      return;
    }
    const file = new File([blob], `ashguard-${Date.now()}.jpg`, { type: "image/jpeg" });
    await processFile(file, "camera");
  };

  const useSample = async () => {
    try {
      setUploading(true);
      const response = await fetch(demoPhotoUrl);
      if (!response.ok) throw new Error("The pilot sample photo could not be loaded.");
      const blob = await response.blob();
      const file = new File([blob], "ashguard-pilot-sample.jpg", {
        type: blob.type || "image/jpeg",
      });
      await processFile(file, "sample");
    } catch (error) {
      showToast({ title: "Could not load the sample", message: errorMessage(error), tone: "error" });
      setUploading(false);
    }
  };

  const shownUrl = previewUrl || photoUrl;

  return (
    <div className={`photo-capture ${compact ? "photo-capture-compact" : ""}`}>
      <div className="photo-capture-head">
        <div>
          <span className="field-label">{label}</span>
          <p className="field-hint">{hint}</p>
        </div>
        {shownUrl && !uploading ? (
          <button type="button" className="text-button small" onClick={clearPhoto}>
            <RotateCcw size={14} /> Replace
          </button>
        ) : null}
      </div>

      {shownUrl ? (
        <div className="photo-preview">
          <img src={shownUrl} alt="Selected tree" />
          {uploading ? (
            <div className="photo-overlay">
              <Spinner size={22} />
              <span>Preparing photo…</span>
            </div>
          ) : (
            <div className="photo-ready-badge">
              <span className="photo-ready-dot" /> Photo ready
            </div>
          )}
        </div>
      ) : (
        <div className="photo-dropzone">
          <span className="photo-drop-icon">
            <Camera size={26} />
          </span>
          <div>
            <strong>Add a recent photograph</strong>
            <p>Use your camera or choose an image from this device.</p>
          </div>
          <div className="photo-drop-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void openCamera()} disabled={uploading}>
              <Camera size={16} /> Take photo
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
            >
              <ImagePlus size={16} /> Upload
            </button>
          </div>
          {uploading ? (
            <span className="photo-uploading">
              <Spinner size={16} /> Uploading securely…
            </span>
          ) : null}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileChange}
        hidden
      />

      {!shownUrl && allowDemo ? (
        <button type="button" className="sample-photo-button" onClick={() => void useSample()} disabled={uploading}>
          <Sparkles size={15} />
          <span>
            <strong>Try a pilot sample photo</strong>
            <small>For testing the interface · sample image, not your tree</small>
          </span>
        </button>
      ) : null}

      <Modal
        open={cameraOpen}
        onClose={closeCamera}
        title="Take a tree photo"
        eyebrow="Camera permission"
        description="Your browser will ask for camera access. Photograph the trunk, bark, and canopy — not people or private addresses."
        size="md"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={closeCamera}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={() => void capturePhoto()} disabled={Boolean(cameraError)}>
              <Camera size={16} /> Capture photo
            </button>
          </>
        }
      >
        <div className="camera-frame">
          <video ref={videoRef} autoPlay playsInline muted />
          {cameraError ? (
            <div className="camera-error">
              <X size={20} />
              <p>{cameraError}</p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  closeCamera();
                  fileInputRef.current?.click();
                }}
              >
                <ImagePlus size={15} /> Upload instead
              </button>
            </div>
          ) : (
            <div className="camera-guide" aria-hidden="true">
              <span />
            </div>
          )}
        </div>
        <p className="field-hint">
          Camera access is requested only when you choose Take photo. Uploads are stored privately and visible only to
          you and authorized professionals for the trees you report.
        </p>
      </Modal>
    </div>
  );
}
