import { notFound } from "next/navigation";

import { readOwnedDocument } from "@/lib/db/reads";

import DocumentView from "./document-view";

interface DocumentIdPageProps {
  params: Promise<{
    documentId: string;
  }>;
}

/**
 * Server component: the row is read here, before the editor renders.
 *
 * A page that no longer exists (deleted, emptied from the trash, or never
 * owned by this account) is a 404 from the server. It used to be a 200 that
 * mounted an empty editor shell and only then said "Not found" in the corner,
 * so a stale bookmark or a shared link looked like a blank note.
 *
 * The row is also handed to the client as its starting value, so this check
 * costs no extra round trip: it replaces the client-side read the editor was
 * doing anyway.
 */
const DocumentIdPage = async ({ params }: DocumentIdPageProps) => {
  const { documentId } = await params;

  const found = await readOwnedDocument(documentId);

  if (!found) notFound();

  return (
    <DocumentView documentId={documentId} initialDocument={found.document} />
  );
};

export default DocumentIdPage;
