import { GuestGuard } from "@/components/auth/guest-guard";
import { OtpLoginForm } from "@/components/auth/otp-login-form";

export default function OtpLoginPage() {
  return (
    <GuestGuard>
      <OtpLoginForm />
    </GuestGuard>
  );
}
