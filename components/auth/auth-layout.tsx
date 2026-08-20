import Image from "next/image";
import Link from "next/link";

function BrandMark({ compact }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      className={
        compact
          ? "mb-4 inline-flex items-center gap-2.5 text-lg font-semibold tracking-tight text-foreground lg:hidden"
          : "flex items-center gap-3 text-lg font-semibold tracking-tight text-white"
      }
    >
      <Image
        src="/brand/invenzee-logo.png"
        alt="Invenzee"
        width={compact ? 32 : 36}
        height={compact ? 32 : 36}
        className={compact ? "size-8 rounded-md object-contain" : "size-9 rounded-lg object-contain"}
        priority
      />
      <span>
        Invenzee<span className="text-[#62C6DE]">Hub</span>
      </span>
    </Link>
  );
}

export function AuthLayout({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="bg-auth-panel relative hidden flex-col justify-between overflow-hidden p-10 text-white lg:flex">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(ellipse 70% 50% at 80% 20%, rgba(98,198,222,0.35), transparent 55%)",
          }}
        />
        <div className="relative z-10">
          <BrandMark />
        </div>

        <div className="relative z-10 space-y-4">
          <p className="max-w-md text-3xl font-semibold leading-tight tracking-tight">
            The simplest way to manage your team&apos;s work.
          </p>
          <p className="max-w-sm text-sm text-white/65">
            Boards, workspaces, and chat in one place — built for Invenzee.
          </p>
          <div className="mt-6 flex items-center gap-2">
            <span className="size-2 rounded-sm bg-[#62C6DE]" />
            <span className="text-xs tracking-wide text-white/50 uppercase">
              Internal platform
            </span>
          </div>
        </div>

        <p className="relative z-10 text-xs text-white/40">© Invenzee</p>
      </div>

      <div className="bg-mesh flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-2 text-center lg:text-left">
            <BrandMark compact />
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {title}
            </h1>
            {description ? (
              <p className="text-sm text-muted-foreground">{description}</p>
            ) : null}
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-1 shadow-sm shadow-[#141D38]/5">
            {children}
          </div>

          {footer ? (
            <div className="text-center text-sm text-muted-foreground lg:text-left">
              {footer}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
