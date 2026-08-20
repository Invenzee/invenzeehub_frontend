import { GuestGuard } from "@/components/auth/guest-guard";
import { BootstrapForm } from "@/components/auth/bootstrap-form";

export default function BootstrapPage() {
  return (
    <GuestGuard>
      <BootstrapForm />
    </GuestGuard>
  );
}
