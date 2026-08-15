"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth, signOut } from "@/auth";
import { findModel } from "@/lib/ai/providers";
import { prisma } from "@/lib/prisma";
import { deriveTitle } from "@/lib/title";

export async function signOutAction() {
  await signOut({ redirectTo: "/signin" });
}

/**
 * Create a conversation from its first prompt and hand off to it.
 *
 * The first user message is persisted here rather than by the chat route, so
 * the conversation page can load with the prompt already on screen and start
 * streaming the answer on mount.
 */
export async function startConversation(formData: FormData) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/signin");

  const prompt = String(formData.get("prompt") ?? "").trim();
  if (prompt.length === 0) return;

  // Only attach a preset that belongs to this user.
  const requestedPromptId = String(formData.get("systemPromptId") ?? "");
  const systemPromptId = requestedPromptId
    ? (
        await prisma.systemPrompt.findFirst({
          where: { id: requestedPromptId, userId },
          select: { id: true },
        })
      )?.id ?? null
    : null;

  const conversation = await prisma.conversation.create({
    data: {
      userId,
      title: deriveTitle(prompt),
      systemPromptId,
      messages: { create: { role: "user", content: prompt } },
    },
    select: { id: true },
  });

  // The model chosen on the new-chat screen has to survive the redirect so the
  // conversation page answers with it. It's transient intent, not conversation
  // state, so it rides in the URL rather than a column.
  const model = findModel(
    String(formData.get("providerId") ?? ""),
    String(formData.get("modelId") ?? ""),
  );
  const compareModel = findModel(
    String(formData.get("compareProviderId") ?? ""),
    String(formData.get("compareModelId") ?? ""),
  );

  const query = new URLSearchParams();
  if (model) query.set("m", `${model.providerId}/${model.modelId}`);
  if (compareModel) {
    query.set("c", `${compareModel.providerId}/${compareModel.modelId}`);
  }

  // The sidebar lives in the shared layout, which would otherwise be reused
  // across this navigation and not show the new conversation.
  revalidatePath("/", "layout");
  const search = query.toString();
  redirect(`/c/${conversation.id}${search ? `?${search}` : ""}`);
}

/**
 * Rename a conversation.
 *
 * `updateMany` with the owner in the filter is the ownership check: a row
 * belonging to someone else simply doesn't match, so there's no separate read
 * that could race with a delete.
 */
export async function renameConversation(id: string, title: string) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/signin");

  const trimmed = title.replace(/\s+/g, " ").trim().slice(0, 120);
  if (trimmed.length === 0) return;

  await prisma.conversation.updateMany({
    where: { id, userId },
    data: { title: trimmed },
  });

  revalidatePath("/", "layout");
}

/** Delete a conversation and, by cascade, its messages. */
export async function deleteConversation(id: string) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/signin");

  await prisma.conversation.deleteMany({ where: { id, userId } });

  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------------------
// System prompt presets
// ---------------------------------------------------------------------------

const MAX_PROMPT_NAME = 80;
const MAX_PROMPT_BODY = 8000;

async function requireUserId() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/signin");
  return userId;
}

function cleanPrompt(formData: FormData) {
  const name = String(formData.get("name") ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_PROMPT_NAME);
  const body = String(formData.get("body") ?? "").trim().slice(0, MAX_PROMPT_BODY);
  return { name, body };
}

export async function createSystemPrompt(formData: FormData) {
  const userId = await requireUserId();
  const { name, body } = cleanPrompt(formData);
  if (name.length === 0 || body.length === 0) return;

  await prisma.systemPrompt.create({ data: { userId, name, body } });
  revalidatePath("/settings", "page");
}

export async function updateSystemPrompt(id: string, formData: FormData) {
  const userId = await requireUserId();
  const { name, body } = cleanPrompt(formData);
  if (name.length === 0 || body.length === 0) return;

  // The owner is part of the filter, so another account's row simply doesn't
  // match and there is no separate read to race against.
  await prisma.systemPrompt.updateMany({
    where: { id, userId },
    data: { name, body },
  });
  revalidatePath("/settings", "page");
  revalidatePath("/", "layout");
}

/**
 * Delete a preset. Conversations using it keep their messages and fall back to
 * no instructions, because the relation is ON DELETE SET NULL.
 */
export async function deleteSystemPrompt(id: string) {
  const userId = await requireUserId();
  await prisma.systemPrompt.deleteMany({ where: { id, userId } });
  revalidatePath("/settings", "page");
  revalidatePath("/", "layout");
}

/** Attach a preset to a conversation, or clear it with null. */
export async function setConversationSystemPrompt(
  conversationId: string,
  systemPromptId: string | null,
) {
  const userId = await requireUserId();

  // Verify the preset is this user's before pointing a conversation at it.
  if (systemPromptId) {
    const owned = await prisma.systemPrompt.findFirst({
      where: { id: systemPromptId, userId },
      select: { id: true },
    });
    if (!owned) return;
  }

  await prisma.conversation.updateMany({
    where: { id: conversationId, userId },
    data: { systemPromptId },
  });
  revalidatePath(`/c/${conversationId}`, "page");
}
