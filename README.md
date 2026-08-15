# Stereo

Compare two AI models on the same prompt. Stereo sends one prompt to two of Gemini, Groq
and Mistral at the same time, then streams both answers side by side.

The interesting question about two models is how they _differ_: which one is terse, which
one hedges, which one actually answers. Asking that today means three tabs and three
logins. This asks it in one view.

**[Live demo](https://stereo-chat.vercel.app)** · sign in with GitHub

<!--
  Screenshots go here. Capture them as described in docs/README.md, drop the two
  files into docs/, then uncomment the two lines below.

![Comparing two models on one prompt](docs/compare.png)

![A single-model conversation](docs/chat.png)
-->

---

## What it does

- **Compare mode.** One prompt, two providers, two columns, both streaming in parallel.
  Off by default, so you land in an ordinary chat and add a second model when you want one.
- **Three providers behind one interface.** Google Gemini, Groq and Mistral, all on free
  tiers. Switch model mid-conversation; each answer records which model produced it.
- **Token-by-token streaming**, with markdown and syntax-highlighted code.
- **Everything persists.** Conversations are titled from your first message, listed in the
  sidebar, and can be renamed or deleted. Refresh mid-answer and it picks up where it was.
- **Per-message attribution.** Provider, model and approximate token count under every
  answer, so a comparison is measurable rather than vibes.
- **A system prompt library.** Save instructions you reuse and attach one to a
  conversation. Both models in a comparison get the same instructions, so what you're
  measuring stays the model rather than the prompt.
- **Bring your own key.** Optionally paste your own provider key to use instead of the
  demo credentials. Useful when the shared free tier is rate limited. Keys are held in
  your browser and sent with the request that needs them; they are never written to the
  database and never logged.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 + shadcn/ui · Vercel AI SDK ·
Prisma 7 + PostgreSQL (Neon) · Auth.js v5 (GitHub OAuth) · Vitest · deployed on Vercel

## Running it locally

```bash
git clone https://github.com/<you>/stereo.git
cd stereo
npm install
cp .env.example .env      # then fill it in, see below
npm run db:migrate        # creates the schema
npm run dev
```

Open http://localhost:3000.

### Environment

| Variable                                | Where to get it                                                                                                             |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                          | A Postgres connection string. [Neon](https://neon.tech) has a free tier                                                     |
| `AUTH_SECRET`                           | `openssl rand -base64 33`                                                                                                   |
| `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` | A [GitHub OAuth app](https://github.com/settings/developers) with callback `http://localhost:3000/api/auth/callback/github` |
| `GOOGLE_GENERATIVE_AI_API_KEY`          | [Google AI Studio](https://aistudio.google.com/apikey), free tier                                                           |
| `GROQ_API_KEY`                          | [Groq Console](https://console.groq.com/keys), free tier                                                                    |
| `MISTRAL_API_KEY`                       | [Mistral La Plateforme](https://console.mistral.ai/), free tier                                                             |

All three providers have free tiers, so running this costs nothing.

### Other commands

```bash
npm test          # unit tests
npm run typecheck # tsc --noEmit
npm run lint
npm run db:studio # browse the database
```

---

## An architecture decision I'm proud of

Compare mode looks like a UI feature. Almost all of its difficulty is in the data model.

One prompt produces **two answers from two different providers, streaming concurrently**.
They finish at different times, they're written by two independent requests, and after a
refresh the page has to reassemble them into the same two columns the user was looking at.

**Grouping.** Rather than model a "comparison" as its own table, an assistant message
carries a nullable `comparisonGroupId`. Two answers sharing one is a comparison; a null one
is an ordinary reply. No join table, no second entity, and the common case of single-model
chat pays nothing for a feature it doesn't use. Rebuilding the view is then a fold over the
message list, pairing adjacent answers that share a group.

**One prompt, not two.** Both halves are separate HTTP requests, but they must not produce
two copies of the user's message. Both send the _same_ client-generated message id, so the
write collapses to one row.

That last part is where I got it wrong first, and the bug is the reason I like this design
now. I wrote the insert as an `upsert`, reasoning it was idempotent. It is, but only for a
_retry_. It isn't for two _concurrent_ writers: an upsert reads before it writes, so both
requests saw no row, both inserted, and whichever lost the race died on the primary key,
silently taking one column's answer with it. It only showed up intermittently, and only in compare
mode, because single-model chat never has two writers.

The fix is one atomic statement, `INSERT ... ON CONFLICT DO NOTHING`, which is correct
regardless of ordering:

```ts
await db.message.createMany({
  data: [{ id, conversationId, role: "user", content }],
  skipDuplicates: true,
});
```

**Column order is deterministic, not chronological.** Because the two answers race to be
written, ordering columns by arrival would let them swap places between the live view and a
reload. They're ordered by their position in the model registry instead, so a column stays
where the reader last saw it.

The lesson I took from it: "idempotent" and "safe under concurrency" are different
properties, and adding a second writer is exactly the change that turns one into the other.

## Notes

- Dark-only by design, on a warm near-black palette with a single teal accent. Contrast is
  measured rather than eyeballed: text meets WCAG AA (4.5:1), non-text UI meets 3:1.
- Keyboard focus is always visible, `prefers-reduced-motion` is respected, and the layout
  works down to 360px, where the sidebar becomes a drawer and compare columns stack.
- Gemini's reasoning tokens are disabled. They're billed as output, so a one-word answer
  reported ~40 tokens against Groq's 2, which reads as a difference in verbosity when the
  two sit side by side rather than an artefact of how the model works.
