"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";
import { applyCreator, joinCommunityAction, savePixKey, type CommunityState } from "@/actions/community";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import { PIX_KEY_TYPES } from "@/lib/community/constants";
import { Button, Field, Input, Select, Textarea, buttonClass } from "@/components/ui";
import { cn } from "@/lib/format";

export function CopyButton({ text, label, className }: { text: string; label?: string; className?: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          // navegadores sem permissão de área de transferência: seleciona via prompt
          window.prompt(label ?? t.common.copy, text);
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      className={cn(buttonClass("primary", "md"), className)}
    >
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      {copied ? t.common.copied : (label ?? t.common.copy)}
    </button>
  );
}

export function WhatsAppButton({ url, className }: { url: string; className?: string }) {
  const { t } = useI18n();
  const href = `https://wa.me/?text=${encodeURIComponent(fmt(t.community.panel.whatsappText, { url }))}`;
  return (
    <a href={href} target="_blank" rel="noreferrer" className={cn(buttonClass("outline", "md"), className)}>
      <MessageCircle className="h-4 w-4" /> {t.community.panel.whatsapp}
    </a>
  );
}

type Target = { label: string; path: string };

/** Escolhe a página a indicar e monta o link exclusivo. */
export function LinkBuilder({ base, code, targets }: { base: string; code: string; targets: { group: string; items: Target[] }[] }) {
  const { t } = useI18n();
  const [path, setPath] = useState("/");
  const url = useMemo(() => `${base}/c/${code}${path !== "/" ? `?para=${encodeURIComponent(path)}` : ""}`, [base, code, path]);
  const waUrl = `${base}/c/${code}?${new URLSearchParams({ ...(path !== "/" ? { para: path } : {}), o: "wa" }).toString()}`;
  return (
    <div className="space-y-3">
      <Select value={path} onChange={(e) => setPath(e.target.value)} aria-label={t.community.panel.eligible}>
        <option value="/">Nature Explore · {base.replace(/^https?:\/\//, "")}</option>
        {targets.map((g) => (
          <optgroup key={g.group} label={g.group}>
            {g.items.map((i) => (
              <option key={i.path} value={i.path}>
                {i.label}
              </option>
            ))}
          </optgroup>
        ))}
      </Select>
      <p className="break-all rounded-xl bg-sand-50 px-4 py-3 font-mono text-sm text-ink/85 ring-1 ring-line">{url}</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <CopyButton text={url} label={t.community.panel.copyLink} className="w-full sm:w-auto" />
        <WhatsAppButton url={waUrl} className="w-full sm:w-auto" />
      </div>
    </div>
  );
}

export function JoinForm({ loggedIn, days }: { loggedIn: boolean; days: number }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<CommunityState, FormData>(joinCommunityAction, undefined);
  if (!loggedIn) {
    return (
      <Link href="/entrar?next=/comunidade" className={buttonClass("accent", "lg")}>
        {t.community.landing.loginToJoin}
      </Link>
    );
  }
  return (
    <form action={action} className="space-y-3" data-days={days}>
      <label className="flex cursor-pointer items-start gap-3 text-sm">
        <input type="checkbox" name="accept" value="1" required className="mt-0.5 h-4 w-4 accent-forest-700" />
        <span>
          {t.community.landing.accept} ·{" "}
          <Link href="/comunidade/regulamento" className="font-semibold underline" target="_blank">
            {t.community.landing.terms}
          </Link>
        </span>
      </label>
      {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <Button type="submit" variant="accent" size="lg" disabled={pending} className="w-full sm:w-auto">
        {pending ? t.community.landing.joining : t.community.landing.join}
      </Button>
    </form>
  );
}

export function PixForm({ type, pixKey }: { type: string | null; pixKey: string | null }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<CommunityState, FormData>(savePixKey, undefined);
  return (
    <form action={action} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
        <Field label={t.community.wallet.pixType}>
          <Select name="type" defaultValue={type ?? "CPF"}>
            {PIX_KEY_TYPES.map((k) => (
              <option key={k} value={k}>
                {t.community.wallet.pixTypes[k]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t.community.wallet.pix} hint={t.community.wallet.pixHint}>
          <Input name="key" defaultValue={pixKey ?? ""} required autoComplete="off" />
        </Field>
      </div>
      {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state?.ok && <p className="rounded-lg bg-forest-50 px-3 py-2 text-sm text-forest-800">{t.community.wallet.pixSaved}</p>}
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? t.common.saving : t.community.wallet.pixSave}
      </Button>
    </form>
  );
}

export function CreatorForm() {
  const { t } = useI18n();
  const p = t.community.panel;
  const [state, action, pending] = useActionState<CommunityState, FormData>(applyCreator, undefined);
  if (state?.ok) return <p className="rounded-xl bg-forest-50 px-4 py-3 text-sm text-forest-800">{p.creatorSent}</p>;
  return (
    <form action={action} className="space-y-3">
      <Field label={p.creatorLinks}>
        <Textarea name="links" required minLength={5} className="min-h-20" placeholder="https://instagram.com/…" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={p.creatorAudience}>
          <Input name="audience" placeholder="10 mil" />
        </Field>
        <Field label={p.creatorNiche}>
          <Input name="niche" />
        </Field>
      </div>
      <Field label={p.creatorAbout}>
        <Textarea name="about" className="min-h-20" />
      </Field>
      {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? t.common.wait : p.creatorApply}
      </Button>
    </form>
  );
}

/** Abas simples do histórico (sem recarregar a página). */
export function Tabs({ tabs }: { tabs: { key: string; label: string; content: React.ReactNode }[] }) {
  const [active, setActive] = useState(tabs[0]?.key);
  return (
    <div>
      <div role="tablist" className="scrollbar-none -mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active === tab.key}
            onClick={() => setActive(tab.key)}
            className={cn(
              "shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors",
              active === tab.key ? "bg-ink text-white" : "border border-line hover:border-ink",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="mt-4">
        {tabs.find((tab) => tab.key === active)?.content}
      </div>
    </div>
  );
}
