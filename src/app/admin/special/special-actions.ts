"use server";

import { revalidatePath } from "next/cache";
import { revalidatePublicSurfaces } from "@/lib/revalidate";
import { atomicWrite, ensureDir } from "@/lib/admin/atomic";
import { appendAudit } from "@/lib/admin/audit";
import {
  getAdminSession,
  getRequestIp,
  isAuthenticated,
  touchSession,
} from "@/lib/admin/session";
import { prisma } from "@/lib/db";
import { specialFindSchema, type SpecialFind } from "@/lib/specialFinds";
import {
  getSpecialFinds,
  SPECIAL_FINDS_DIR,
  SPECIAL_FINDS_PATH,
} from "@/lib/specialFinds.server";

type Result = { ok: true } | { ok: false; error: string };

async function persist(list: SpecialFind[]): Promise<void> {
  const sorted = [...list].sort((a, b) => a.findId - b.findId);
  await ensureDir(SPECIAL_FINDS_DIR);
  await atomicWrite(SPECIAL_FINDS_PATH, `${JSON.stringify(sorted, null, 2)}\n`);
}

function refresh() {
  // The record effect feeds /statistiky (jubilee section) and the home
  // panels, both behind the "stats" data cache — revalidatePath alone left
  // them up to 10 minutes stale.
  revalidatePublicSurfaces();
  // The find detail reads the config as well. It currently renders
  // dynamically (build route table: ƒ), so this is a cheap no-op today —
  // kept so an effect change stays visible at once should the page ever
  // become ISR (it declares `revalidate = 86400`), the same form the other
  // admin actions use. Every detail page on purpose: we don't know which
  // find lost its effect (e.g. the previous record).
  revalidatePath("/[locale]/sbirka/[id]", "page");
  revalidatePath("/admin/special");
}

/** Assign (or re-assign) a special effect to a find id. */
export async function addSpecialFind(
  findIdRaw: number,
  effectRaw: string,
): Promise<Result> {
  const session = await getAdminSession();
  if (!isAuthenticated(session)) return { ok: false, error: "Nepřihlášeno." };
  await touchSession();

  const parsed = specialFindSchema.safeParse({
    findId: findIdRaw,
    effect: effectRaw,
  });
  if (!parsed.success) {
    return { ok: false, error: "Neplatné číslo nálezu nebo efekt." };
  }
  const { findId, effect } = parsed.data;

  const exists = await prisma.find.findUnique({
    where: { id: findId },
    select: { id: true },
  });
  if (!exists) return { ok: false, error: `Nález #${findId} neexistuje.` };

  const list = await getSpecialFinds();
  // Drop any prior entry for this find id. The "record" effect is the
  // single Czech-record marker — there can only ever be ONE record find
  // across the whole app (map highlight, /statistiky card, /sbirka badge,
  // detail overlay), so assigning it here also strips "record" from any
  // other find. Changing the record is then just typing a new id in.
  let base = list.filter((s) => s.findId !== findId);
  if (effect === "record") {
    base = base.filter((s) => s.effect !== "record");
  }
  const next: SpecialFind[] = [...base, { findId, effect }];
  await persist(next);

  await appendAudit({
    action: "settings.update",
    ip: await getRequestIp(),
    credentialLabel: session.credentialLabel,
    details: { file: "special-finds.json", op: "add", findId, effect },
  });
  refresh();
  return { ok: true };
}

/** Remove the special effect from a find id. */
export async function removeSpecialFind(findId: number): Promise<Result> {
  const session = await getAdminSession();
  if (!isAuthenticated(session)) return { ok: false, error: "Nepřihlášeno." };
  await touchSession();

  const list = await getSpecialFinds();
  const next = list.filter((s) => s.findId !== findId);
  await persist(next);

  await appendAudit({
    action: "settings.update",
    ip: await getRequestIp(),
    credentialLabel: session.credentialLabel,
    details: { file: "special-finds.json", op: "remove", findId },
  });
  refresh();
  return { ok: true };
}
