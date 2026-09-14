import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
} from "react"
import { ImageOffIcon } from "lucide-react"

import { Skeleton } from "#components/ui/skeleton"
import { cn } from "#lib/cn"

export type ImageProps = ComponentProps<"img"> & {
  placeholder?: ReactNode
  fallback?: ReactNode
  containerClassName?: string
}

// A new source gets its own element and state; late events cannot affect its successor.
export function Image(props: ImageProps) {
  return (
    <ImageSource key={JSON.stringify([props.src, props.srcSet])} {...props} />
  )
}

function ImageSource({
  alt = "",
  src,
  srcSet,
  ref,
  onLoad,
  onError,
  style,
  width,
  height,
  containerClassName,
  placeholder = <Skeleton className="size-full motion-reduce:animate-none" />,
  fallback = (
    <ImageOffIcon aria-hidden="true" className="size-5 text-muted-foreground" />
  ),
  ...props
}: ImageProps) {
  const imageRef = useRef<HTMLImageElement>(null)
  const hasSource = Boolean(src?.trim() || srcSet?.trim())
  const [status, setStatus] = useState<
    "initial" | "loading" | "loaded" | "error"
  >(hasSource ? "initial" : "error")
  useImperativeHandle(ref, () => imageRef.current!, [])

  useEffect(() => {
    const image = imageRef.current
    if (!hasSource || !image) return
    setStatus(
      image.complete ? (image.naturalWidth > 0 ? "loaded" : "error") : "loading"
    )
  }, [hasSource])

  return (
    <span
      className={cn(
        "relative inline-grid max-w-full align-middle",
        width && "w-[var(--image-width)]",
        width && height && "aspect-[var(--image-ratio)]",
        containerClassName
      )}
      style={
        {
          "--image-width":
            typeof width === "number" || /^\d+$/.test(String(width))
              ? `${width}px`
              : width,
          "--image-ratio": width && height ? `${width} / ${height}` : undefined,
        } as CSSProperties
      }
      data-image-state={status}
    >
      <img
        {...props}
        ref={imageRef}
        src={src?.trim() ? src : undefined}
        srcSet={srcSet}
        alt={alt}
        width={width}
        height={height}
        style={status === "error" ? { ...style, visibility: "hidden" } : style}
        onLoad={(event) => {
          setStatus("loaded")
          onLoad?.(event)
        }}
        onError={(event) => {
          setStatus("error")
          onError?.(event)
        }}
      />
      {status === "loading" ? (
        <span
          className="pointer-events-none absolute inset-0"
          aria-hidden="true"
        >
          {placeholder}
        </span>
      ) : null}
      {status === "error" ? (
        <span
          className="absolute inset-0 flex items-center justify-center"
          role={alt ? "img" : undefined}
          aria-label={alt || undefined}
          aria-hidden={alt ? undefined : true}
        >
          {fallback}
        </span>
      ) : null}
    </span>
  )
}
