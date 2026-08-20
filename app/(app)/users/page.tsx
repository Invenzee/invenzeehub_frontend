"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/providers/auth-provider";
import { ADMIN_ROLES } from "@/lib/constants";
import { UserManagement } from "@/components/users/user-management";

export default function UsersPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && user && !ADMIN_ROLES.includes(user.role)) {
      router.replace("/dashboard");
    }
  }, [isLoading, user, router]);

  if (isLoading || !user || !ADMIN_ROLES.includes(user.role)) {
    return <p className="text-sm text-muted-foreground">Loading...</p>;
  }

  return <UserManagement />;
}
