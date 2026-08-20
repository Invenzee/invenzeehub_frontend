"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { bootstrapUser } from "@/lib/api/users";
import { ApiError } from "@/lib/api";
import { AuthLayout } from "@/components/auth/auth-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";

export function BootstrapForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [secret, setSecret] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      await bootstrapUser({ name, email, secret });
      setDone(true);
      toast.success("Super admin created");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Bootstrap failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="First-time setup"
      description="Create the first super admin when the database is empty"
      footer={
        <Link href="/login" className="underline underline-offset-4 hover:text-foreground">
          Back to sign in
        </Link>
      }
    >
      <Card className="border-0 bg-transparent shadow-none ring-0">
        <CardContent className="pt-5">
          {done ? (
            <div className="space-y-4 text-sm">
              <p>
                Account created. Sign in with the email verification code, then set your password.
              </p>
              <Button render={<Link href="/login/otp" />} className="w-full">
                Continue to code login
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Your name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="secret">Bootstrap secret</Label>
                <PasswordInput
                  id="secret"
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Must match BOOTSTRAP_SECRET in backend .env.local
                </p>
              </div>
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Creating..." : "Create super admin"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
