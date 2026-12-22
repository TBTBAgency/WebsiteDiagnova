import { db } from "@/lib/db";
import { AuditLogRecord } from "@/types";
import { Prisma } from "@prisma/client";

export interface CreateAuditLogParams {
  userId?: string | null;
  action: string;
  entity: string;
  recordId?: string | null;
  oldValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

/**
 * Menyimpan jejak audit sistem ke database (append-only)
 */
export async function recordAuditLog(params: CreateAuditLogParams): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        userId: params.userId ?? null,
        action: params.action,
        entity: params.entity,
        recordId: params.recordId ?? null,
        oldValue: params.oldValue ? (params.oldValue as Prisma.InputJsonValue) : Prisma.JsonNull,
        newValue: params.newValue ? (params.newValue as Prisma.InputJsonValue) : Prisma.JsonNull,
        ipAddress: params.ipAddress ?? null,
        userAgent: params.userAgent ? params.userAgent.substring(0, 255) : null,
      },
    });
  } catch (error) {
    // Audit log failure must not crash the primary operational flow, but must be logged
    console.error("Failed to record audit log:", error);
  }
}

/** Filter daftar audit log. Tanggal dalam format YYYY-MM-DD, ditafsirkan sebagai hari WIB (UTC+7). */
export interface AuditLogQuery {
  from?: string;
  to?: string;
  action?: string;
  entity?: string;
  userId?: string;
  /** Peran pelaku: ADMIN atau USER. */
  role?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface AuditLogPage {
  items: AuditLogRecord[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AuditLogFacets {
  actions: string[];
  entities: string[];
  actors: { id: string; name: string; email: string }[];
}

export const AUDIT_PAGE_SIZE_MAX = 100;
export const AUDIT_ROLES = ["ADMIN", "USER"] as const;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Awal hari WIB untuk "YYYY-MM-DD"; null bila format salah. */
function wibDayStart(value?: string): Date | null {
  if (!value || !DATE_RE.test(value)) return null;
  const d = new Date(`${value}T00:00:00+07:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

async function buildWhere(q: AuditLogQuery): Promise<Prisma.AuditLogWhereInput> {
  const and: Prisma.AuditLogWhereInput[] = [];

  const from = wibDayStart(q.from);
  const toStart = wibDayStart(q.to);
  if (from || toStart) {
    and.push({
      createdAt: {
        ...(from ? { gte: from } : {}),
        // "sampai" inklusif: sampai sebelum awal hari berikutnya
        ...(toStart ? { lt: new Date(toStart.getTime() + 24 * 60 * 60 * 1000) } : {}),
      },
    });
  }
  if (q.action) and.push({ action: q.action });
  if (q.entity) and.push({ entity: q.entity });
  if (q.userId) and.push({ userId: q.userId });
  if (q.role && (AUDIT_ROLES as readonly string[]).includes(q.role)) {
    // audit_logs tidak punya relasi ke users: ambil dulu id pengguna dengan peran tsb.
    const users = await db.user.findMany({ where: { role: { name: q.role } }, select: { id: true } });
    and.push({ userId: { in: users.map((u) => u.id) } });
  }

  const search = q.search?.trim().slice(0, 100);
  if (search) {
    // Cari juga berdasarkan nama/email pengguna (audit_logs tidak punya relasi ke users).
    const users = await db.user.findMany({
      where: {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
        ],
      },
      select: { id: true },
      take: 200,
    });
    and.push({
      OR: [
        { action: { contains: search, mode: "insensitive" } },
        { entity: { contains: search, mode: "insensitive" } },
        { recordId: { contains: search, mode: "insensitive" } },
        { ipAddress: { contains: search, mode: "insensitive" } },
        ...(users.length ? [{ userId: { in: users.map((u) => u.id) } }] : []),
      ],
    });
  }
  return and.length ? { AND: and } : {};
}

/** Lengkapi userName/userEmail dari tabel users. */
async function toRecords(
  logs: Prisma.AuditLogGetPayload<object>[]
): Promise<AuditLogRecord[]> {
  const ids = Array.from(new Set(logs.map((l) => l.userId).filter((v): v is string => !!v)));
  const users = ids.length
    ? await db.user.findMany({
        where: { id: { in: ids } },
        select: { id: true, name: true, email: true, role: { select: { name: true } } },
      })
    : [];
  const byId = new Map(users.map((u) => [u.id, u]));

  return logs.map((log) => {
    const user = log.userId ? byId.get(log.userId) : undefined;
    return {
      id: log.id,
      userId: log.userId,
      userName: user?.name ?? null,
      userEmail: user?.email ?? null,
      userRole: user?.role?.name ?? null,
      action: log.action,
      entity: log.entity,
      recordId: log.recordId,
      oldValue: (log.oldValue as Record<string, unknown>) ?? null,
      newValue: (log.newValue as Record<string, unknown>) ?? null,
      ipAddress: log.ipAddress,
      userAgent: log.userAgent,
      createdAt: log.createdAt.toISOString(),
    };
  });
}

/**
 * Daftar audit log dengan filter dan halaman (terbaru dulu).
 */
export async function queryAuditLogs(q: AuditLogQuery = {}): Promise<AuditLogPage> {
  const pageSize = Math.min(Math.max(Math.trunc(q.pageSize ?? 25) || 25, 1), AUDIT_PAGE_SIZE_MAX);
  const page = Math.max(Math.trunc(q.page ?? 1) || 1, 1);
  const where = await buildWhere(q);

  const [total, logs] = await Promise.all([
    db.auditLog.count({ where }),
    db.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  return { items: await toRecords(logs), total, page, pageSize };
}

/** Pilihan untuk dropdown filter: aksi, entitas, dan pengguna yang pernah tercatat. */
export async function getAuditLogFacets(): Promise<AuditLogFacets> {
  const [actions, entities, actorIds] = await Promise.all([
    db.auditLog.findMany({ distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } }),
    db.auditLog.findMany({ distinct: ["entity"], select: { entity: true }, orderBy: { entity: "asc" } }),
    db.auditLog.findMany({ distinct: ["userId"], where: { userId: { not: null } }, select: { userId: true } }),
  ]);
  const ids = actorIds.map((a) => a.userId).filter((v): v is string => !!v);
  const actors = ids.length
    ? await db.user.findMany({
        where: { id: { in: ids } },
        select: { id: true, name: true, email: true },
        orderBy: { name: "asc" },
      })
    : [];
  return {
    actions: actions.map((a) => a.action),
    entities: entities.map((e) => e.entity),
    actors,
  };
}

/**
 * Mengambil riwayat audit log terbaru (dipertahankan untuk pemanggil lama).
 */
export async function getAuditLogs(options?: {
  entity?: string;
  recordId?: string;
  userId?: string;
  limit?: number;
}): Promise<AuditLogRecord[]> {
  const logs = await db.auditLog.findMany({
    where: {
      ...(options?.entity ? { entity: options.entity } : {}),
      ...(options?.recordId ? { recordId: options.recordId } : {}),
      ...(options?.userId ? { userId: options.userId } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: options?.limit ?? 50,
  });
  return toRecords(logs);
}
