"use client";

import NextLink from "next/link";
import { forwardRef, type ComponentProps } from "react";
import { useLocalizeHref } from "./client";

/**
 * next/link that keeps visitors in their language: site paths such as
 * "/donate" become "/ar/donate" on Arabic pages. External links, anchors,
 * admin and API paths pass through unchanged. Use it for every public link.
 */
export const Link = forwardRef<HTMLAnchorElement, ComponentProps<typeof NextLink>>(function Link({ href, ...props }, ref) {
  const localize = useLocalizeHref();
  return <NextLink ref={ref} href={typeof href === "string" ? localize(href) : href} {...props} />;
});

export default Link;
