"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Create moved to dialog on /workspaces — redirect legacy URL. */
export function WorkspaceCreateForm() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/workspaces");
  }, [router]);

  return <p className="text-sm text-muted-foreground">Redirecting…</p>;
}
