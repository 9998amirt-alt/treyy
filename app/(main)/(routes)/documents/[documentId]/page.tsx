import type { Id } from "@/lib/db/types";

import DocumentView from "./document-view";

interface DocumentIdPageProps {
  params: Promise<{
    documentId: Id<"documents">;
  }>;
}

/**
 * Server component: the route param is awaited here so the client view never
 * suspends on it. A client component that reads params with `use()` remounts
 * while the promise resolves, which threw away every in-flight query.
 */
const DocumentIdPage = async ({ params }: DocumentIdPageProps) => {
  const { documentId } = await params;

  return <DocumentView documentId={documentId} />;
};

export default DocumentIdPage;
