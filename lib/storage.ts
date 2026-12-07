"use client";

import { deleteDocumentFile, uploadDocumentFile } from "@/lib/db/storage-actions";

export async function uploadFile(file: File): Promise<{ url: string; path: string }> {
  const formData = new FormData();
  formData.append("file", file);
  return uploadDocumentFile(formData);
}

export async function deleteFile(url: string): Promise<boolean> {
  return deleteDocumentFile(url);
}

export async function deleteFiles(urls: string[]): Promise<void> {
  await Promise.allSettled(urls.map((url) => deleteFile(url)));
}

const MEDIA_BLOCK_TYPES = new Set(["image", "video", "audio", "file", "pdf"]);

/** Every media URL a document holds: its cover plus any media block. */
export const getDocumentUrls = (document: {
  coverImage?: string | null;
  content?: string | null;
}): string[] => {
  const urls: string[] = [];

  if (document.coverImage && document.coverImage.startsWith("http")) {
    urls.push(document.coverImage);
  }

  if (document.content) {
    try {
      const blocks = JSON.parse(document.content);
      const traverse = (list: unknown[]) => {
        for (const item of list) {
          const block = item as {
            type?: string;
            props?: { url?: string };
            children?: unknown[];
          };
          if (
            block.type &&
            MEDIA_BLOCK_TYPES.has(block.type) &&
            block.props?.url
          ) {
            urls.push(block.props.url);
          }
          if (block.children?.length) traverse(block.children);
        }
      };
      traverse(blocks);
    } catch {
      // content is not JSON (or is mid-edit); nothing to collect
    }
  }

  return urls;
};
