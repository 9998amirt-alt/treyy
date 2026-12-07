"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCoverImage } from "@/hooks/useCoverImage";
import { SingleImageDropzone } from "@/components/single-image-dropzone";
import { useCallback, useEffect, useState } from "react";
import { setDocumentCover } from "@/lib/db/storage-actions";
import { updateDocumentCoverImage } from "@/lib/db/browser-write";
import { notifyDbChange } from "@/lib/db/events";
import { deleteFile } from "@/lib/storage";
import { db } from "@/lib/db/client";
import { useParams } from "next/navigation";
import { Id } from "@/lib/db/types";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const COVER_COLORS = [
  "#f87171",
  "#fb923c",
  "#fbbf24",
  "#a3e635",
  "#34d399",
  "#22d3ee",
  "#60a5fa",
  "#a78bfa",
  "#f472b6",
  "#94a3b8",
  "#1e293b",
  "#ffffff",
  "linear-gradient(135deg, #f87171, #fb923c)",
  "linear-gradient(135deg, #fbbf24, #a3e635)",
  "linear-gradient(135deg, #34d399, #22d3ee)",
  "linear-gradient(135deg, #60a5fa, #a78bfa)",
  "linear-gradient(135deg, #f472b6, #fb923c)",
  "linear-gradient(135deg, #a78bfa, #60a5fa)",
  "linear-gradient(135deg, #1e293b, #475569)",
  "linear-gradient(135deg, #f87171, #a78bfa)",
];

export const CoverImageModal = () => {
  const params = useParams();

  const [file, setFile] = useState<File>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const update = db.documents.update;
  const coverImage = useCoverImage();

  const [isDragging, setIsDragging] = useState(false);

  const onClose = useCallback(() => {
    setFile(undefined);
    setIsSubmitting(false);
    coverImage.onClose();
  }, [coverImage]);

  const onChange = useCallback(async (file?: File) => {
    if (!file) return;

    setIsSubmitting(true);
    setFile(file);

    const previousUrl = coverImage.url?.startsWith("http")
      ? coverImage.url
      : undefined;

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("documentId", String(params.documentId));
      if (previousUrl) formData.append("previousUrl", previousUrl);

      const { url } = await setDocumentCover(formData);
      await updateDocumentCoverImage(String(params.documentId), url);
      notifyDbChange();
      onClose();
    } catch (error) {
      // Never leave the dialog spinning: report it and let them try again.
      console.error("Cover upload failed:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not upload the cover image.",
      );
      setFile(undefined);
      setIsSubmitting(false);
    }
  }, [coverImage.url, onClose, params.documentId]);

  useEffect(() => {
    if (!coverImage.isOpen) return;

    const handleDragOver = (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(true);
    };

    const handleDragLeave = (e: DragEvent) => {
      if (e.clientX === 0 && e.clientY === 0) {
        setIsDragging(false);
      }
    };

    const handleDrop = async (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);

      const files = e.dataTransfer?.files;
      if (files?.[0]) {
        if (!files[0].type.startsWith("image/")) {
          toast.error("Only image files are allowed.");
          return;
        }
        await onChange(files[0]);
      }
    };

    window.addEventListener("dragover", handleDragOver);
    window.addEventListener("dragleave", handleDragLeave);
    window.addEventListener("drop", handleDrop);

    return () => {
      window.removeEventListener("dragover", handleDragOver);
      window.removeEventListener("dragleave", handleDragLeave);
      window.removeEventListener("drop", handleDrop);
    };
  }, [coverImage.isOpen, onChange]);

  const onSelectColor = async (color: string) => {
    if (coverImage.url?.startsWith("http")) {
      await deleteFile(coverImage.url);
    }
    await update({
      id: params.documentId as Id<"documents">,
      coverImage: color,
    });
    onClose();
  };

  // Nothing is rendered while it is closed: the modal is mounted on every
  // page, and its markup ("Change Cover Image") should not sit in every DOM.
  if (!coverImage.isOpen) return null;

  return (
    <Dialog open onOpenChange={coverImage.onClose}>
      <DialogTitle>
        <span className="sr-only">Change Cover Image</span>
      </DialogTitle>
      <DialogContent className="dark:bg-dark">
        <DialogHeader>
          <h2 className="text-center text-lg font-semibold">Cover Image</h2>
        </DialogHeader>
        <DialogDescription className="sr-only">
          Upload a cover image or choose a color for your document.
        </DialogDescription>
        <Tabs defaultValue="upload">
          <TabsList className="w-full">
            <TabsTrigger value="upload" className="flex-1">
              Upload
            </TabsTrigger>
            <TabsTrigger value="colors" className="flex-1">
              Colors
            </TabsTrigger>
          </TabsList>
          <TabsContent value="upload">
            <SingleImageDropzone
              className="w-full outline-hidden"
              disabled={isSubmitting}
              value={file}
              onChange={onChange}
              isDragging={isDragging}
            />
          </TabsContent>
          <TabsContent value="colors">
            <div className="grid grid-cols-4 gap-2 p-2">
              {COVER_COLORS.map((color) => (
                <button
                  key={color}
                  onClick={() => onSelectColor(color)}
                  className={cn(
                    "border-border h-14 w-full rounded-md border transition-transform hover:scale-105 hover:shadow-md",
                    coverImage.url === color &&
                      "ring-primary ring-2 ring-offset-2",
                  )}
                  style={{ background: color }}
                />
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
