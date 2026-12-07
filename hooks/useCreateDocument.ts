"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { db } from "@/lib/db/client";

type CreateNoteMessages = {
  loading?: string;
  success?: string;
  error?: string;
};

/**
 * Creates an empty note and opens it. The sidebar, the collapsed drawer and
 * the empty documents page each had their own copy of this flow.
 */
export function useCreateDocument({
  loading = "Creating a new note....",
  success = "New note created.",
  error = "Failed to create a note.",
}: CreateNoteMessages = {}) {
  const router = useRouter();
  const create = db.documents.create;

  return () => {
    const promise = create({ title: "Untitled" }).then((documentId) =>
      router.push(`/documents/${documentId}`),
    );

    toast.promise(promise, { loading, success, error });
  };
}
