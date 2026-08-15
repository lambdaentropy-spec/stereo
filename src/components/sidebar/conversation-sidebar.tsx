"use client";

import {
  MessagesSquare,
  PanelLeft,
  PanelLeftClose,
  Plus,
  Settings,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { signOutAction } from "@/app/actions";
import {
  ConversationItem,
  type ConversationSummary,
} from "@/components/sidebar/conversation-item";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { SIDEBAR_COOKIE } from "@/lib/sidebar";

type SidebarProps = {
  conversations: ConversationSummary[];
  userLabel: string;
};

export function ConversationSidebar({
  conversations,
  userLabel,
  defaultCollapsed,
}: SidebarProps & { defaultCollapsed: boolean }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    // A cookie rather than localStorage so the server renders the same layout
    // on the next request and there is nothing to correct after hydration.
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
  }

  const panel = (
    <SidebarPanel
      conversations={conversations}
      userLabel={userLabel}
      pathname={pathname}
      onNavigate={() => setDrawerOpen(false)}
      onCollapse={toggleCollapsed}
    />
  );

  return (
    <>
      <aside
        // Width animates; the panel inside keeps its own width so the content
        // slides out of view rather than reflowing as it goes.
        className={[
          "hidden shrink-0 overflow-hidden border-r border-border bg-sidebar transition-[width] duration-200 motion-reduce:transition-none md:block",
          collapsed ? "w-0 border-r-0" : "w-64",
        ].join(" ")}
      >
        {/*
          The panel stays mounted so the width can animate, but a zero-width
          overflow-hidden container is still focusable, and `inert` keeps a
          keyboard user from tabbing into a sidebar they can't see.
        */}
        <div className="h-full w-64" inert={collapsed}>
          {panel}
        </div>
      </aside>

      {/* Collapsed on desktop, or any width below md: one control reopens it. */}
      {collapsed ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={toggleCollapsed}
          aria-label="Show conversations"
          aria-expanded={false}
          className="fixed left-3 top-3 z-40 hidden size-9 p-0 text-muted-foreground md:flex"
        >
          <PanelLeft className="size-4" aria-hidden />
        </Button>
      ) : null}

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            aria-label="Open conversations"
            className="fixed left-3 top-3 z-40 size-9 p-0 text-muted-foreground md:hidden"
          >
            <PanelLeft className="size-4" aria-hidden />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-72 bg-sidebar p-0">
          <SheetTitle className="sr-only">Conversations</SheetTitle>
          <SheetDescription className="sr-only">
            Switch between your conversations or start a new one.
          </SheetDescription>
          <SidebarPanel
            conversations={conversations}
            userLabel={userLabel}
            pathname={pathname}
            onNavigate={() => setDrawerOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </>
  );
}

function SidebarPanel({
  conversations,
  userLabel,
  pathname,
  onNavigate,
  onCollapse,
}: SidebarProps & {
  pathname: string;
  onNavigate: () => void;
  /** Only the docked desktop sidebar collapses; the drawer just closes. */
  onCollapse?: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 py-4 pl-4 pr-3">
        <Link
          href="/"
          onClick={onNavigate}
          className="truncate rounded font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:text-foreground"
        >
          Stereo
        </Link>
        {onCollapse ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={onCollapse}
            aria-label="Hide conversations"
            aria-expanded
            className="size-7 shrink-0 p-0 text-muted-foreground hover:text-foreground"
          >
            <PanelLeftClose className="size-4" aria-hidden />
          </Button>
        ) : null}
      </div>

      <div className="px-3 pb-3">
        <Button
          asChild
          variant="secondary"
          size="sm"
          className="w-full justify-start"
        >
          <Link href="/" onClick={onNavigate}>
            <Plus className="size-3.5" aria-hidden />
            New chat
          </Link>
        </Button>
      </div>

      <nav
        aria-label="Conversations"
        className="min-h-0 flex-1 overflow-y-auto px-3"
      >
        {conversations.length === 0 ? (
          <EmptySidebar />
        ) : (
          <ul className="space-y-0.5 pb-3">
            {conversations.map((conversation) => (
              <ConversationItem
                key={conversation.id}
                conversation={conversation}
                active={pathname === `/c/${conversation.id}`}
                onNavigate={onNavigate}
              />
            ))}
          </ul>
        )}
      </nav>

      <div className="shrink-0 border-t border-border px-3 py-3">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className={[
            "mb-1 w-full justify-start",
            pathname === "/settings"
              ? "bg-surface-raised text-foreground"
              : "text-muted-foreground",
          ].join(" ")}
        >
          <Link
            href="/settings"
            onClick={onNavigate}
            aria-current={pathname === "/settings" ? "page" : undefined}
          >
            <Settings className="size-3.5" aria-hidden />
            Settings
          </Link>
        </Button>
        <p className="truncate px-2 pb-2 pt-1 font-mono text-[11px] text-muted-foreground">
          {userLabel}
        </p>
        <form action={signOutAction}>
          <Button
            type="submit"
            variant="ghost"
            size="sm"
            className="w-full justify-start text-muted-foreground"
          >
            Sign out
          </Button>
        </form>
      </div>
    </div>
  );
}

/** An invitation rather than a blank void, per the UI spec. */
function EmptySidebar() {
  return (
    <div className="px-2 py-6 text-center">
      <MessagesSquare
        className="mx-auto size-5 text-rail"
        aria-hidden
        strokeWidth={1.5}
      />
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        Conversations you start will collect here.
      </p>
    </div>
  );
}
