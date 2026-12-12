"use client"

import Image from "@/shared/ui/image"
import { Link } from "@tanstack/react-router"

interface AuthPageShellProps {
  logo?: string
  logoDimensions?: { width: number; height: number }
  logoAlt: string
  hero?: string
  heroDimensions?: { width: number; height: number }
  heroAlt: string
  heroTitle: string
  heroDescription: string

  children: React.ReactNode
}

export function AuthPageShell({
  logo = "/svg/logo.svg",
  logoAlt,
  logoDimensions,
  hero = "/svg/auth.svg",
  heroAlt,
  heroDimensions,
  heroTitle,
  heroDescription,
  children,
}: AuthPageShellProps) {
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-6 md:p-10">
        <div className="flex justify-center gap-2 md:justify-start">
          <Link to="/" className="flex items-center gap-2 font-medium">
            <Image
              src={logo}
              alt={logoAlt}
              width={logoDimensions?.width ?? (logo === "/svg/logo.svg" ? 192 : undefined)}
              height={logoDimensions?.height ?? (logo === "/svg/logo.svg" ? 192 : undefined)}
              className="h-auto w-10"
              containerClassName="w-10"
            />
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </div>

      <div className="relative hidden bg-[#f5f7f9] lg:block">
        <div className="flex h-full w-auto flex-col items-center justify-center">
          <Image
            src={hero}
            alt={heroAlt}
            width={heroDimensions?.width ?? (hero === "/svg/auth.svg" ? 500 : undefined)}
            height={heroDimensions?.height ?? (hero === "/svg/auth.svg" ? 500 : undefined)}
            className="mx-auto h-auto w-xl"
            containerClassName="mx-auto w-xl"
          />
          <span className="mt-8 text-xl font-semibold">{heroTitle}</span>
          <span className="mt-3 max-w-2xl text-sm text-muted-foreground italic">
            {heroDescription}
          </span>
        </div>
      </div>
    </div>
  )
}
