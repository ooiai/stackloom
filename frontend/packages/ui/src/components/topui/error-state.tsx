"use client"

import { Button } from "#components/ui/button"
import { Image } from "#components/topui/image"
import type { ReactElement } from "react"

type ErrorStateProps = {
  src: string
  alt: string
  title: string
  description: string
  buttonText?: string
  href?: string
  action?: ReactElement
}

export default function ErrorState({
  src,
  alt,
  title,
  description,
  buttonText,
  href,
  action,
}: ErrorStateProps) {
  return (
    <div className="flex h-screen flex-col items-center justify-center">
      <Image
        src={src}
        alt={alt}
        width={1200}
        height={800}
        containerClassName="mb-24 w-3xl"
        className="h-auto w-3xl"
      />
      <h2 className="mt-4 text-2xl font-semibold text-gray-900 dark:text-gray-50">
        {title}
      </h2>
      <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
        {description}
      </p>
      {buttonText && (href || action) ? (
        <Button
          className="group mt-8"
          nativeButton={false}
          render={action ?? <a href={href} />}
        >
          {buttonText}
        </Button>
      ) : null}
    </div>
  )
}
