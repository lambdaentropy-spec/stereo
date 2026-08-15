/**
 * Shared between the server layout that reads it and the client component that
 * writes it.
 *
 * It lives here rather than in the sidebar component because that file is
 * `"use client"`: a server component importing from it receives client
 * references for its exports, not the plain string, so the cookie lookup
 * silently missed.
 */
export const SIDEBAR_COOKIE = "sidebar_collapsed";
