import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { ConversationSidebar } from "@/components/sidebar/conversation-sidebar";
import { listConversations } from "@/lib/conversations";
import { SIDEBAR_COOKIE } from "@/lib/sidebar";

export default async function ChatLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const user = session?.user;
  if (!user?.id) redirect("/signin");

  const [conversations, cookieStore] = await Promise.all([
    listConversations(user.id),
    cookies(),
  ]);

  // Read on the server so the first paint already has the right layout;
  // reading localStorage in an effect would flash the wrong one.
  const collapsed = cookieStore.get(SIDEBAR_COOKIE)?.value === "1";

  return (
    <div className="flex h-full min-h-0 flex-1">
      <ConversationSidebar
        conversations={conversations.map(({ id, title }) => ({ id, title }))}
        userLabel={user.email ?? user.name ?? "Signed in"}
        defaultCollapsed={collapsed}
      />
      <div id="main" className="flex min-h-0 min-w-0 flex-1 flex-col">
        {children}
      </div>
    </div>
  );
}
