import { AuthGuard } from "@/components/auth/auth-guard";
import { SetPasswordForm } from "@/components/auth/set-password-form";

export default function SetPasswordPage() {
  return (
    <AuthGuard>
      <SetPasswordForm />
    </AuthGuard>
  );
}
