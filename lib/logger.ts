import { prisma } from "@/lib/db/prisma";

export type LogLevel = "debug" | "info" | "error";

export type LogEntry = {
  ts: string;
  level: LogLevel;
  msg: string;
  step?: string;
  status?: "started" | "success" | "failed" | "skipped";
  jobId?: string;
  userId?: string;
  data?: unknown;
};

type BaseCtx = {
  requestId: string;
  route: string;
  userId?: string;
  jobId?: string;
  automationRunId?: string;
};

function nowIso() {
  return new Date().toISOString();
}

function safeSerialize(value: unknown) {
  try {
    return value;
  } catch {
    return String(value);
  }
}

async function persist(ctx: BaseCtx, entry: LogEntry) {
  if (!ctx.automationRunId) return;
  try {
    const existing = await prisma.automationRun.findUnique({
      where: { id: ctx.automationRunId },
      select: { logs: true },
    });
    const current = Array.isArray(existing?.logs) ? existing?.logs : [];
    await prisma.automationRun.update({
      where: { id: ctx.automationRunId },
      data: {
        logs: [...current, safeSerialize(entry)] as never,
      },
    });
  } catch {
    // Never crash API due to logging persistence.
  }
}

export function createLogger(ctx: BaseCtx) {
  const emit = async (
    level: LogLevel,
    msg: string,
    data?: unknown,
    meta?: Pick<LogEntry, "step" | "status">,
  ) => {
    const entry: LogEntry = {
      ts: nowIso(),
      level,
      msg,
      step: meta?.step,
      status: meta?.status,
      jobId: ctx.jobId,
      userId: ctx.userId,
      data: safeSerialize(data),
    };
    const prefix = `[${level.toUpperCase()}] [${ctx.route}] [${ctx.requestId}]`;
    if (level === "error") console.error(prefix, msg, data ?? "");
    else if (level === "debug") console.debug(prefix, msg, data ?? "");
    else console.info(prefix, msg, data ?? "");
    await persist(ctx, entry);
  };

  return {
    debug: (msg: string, data?: unknown, meta?: Pick<LogEntry, "step" | "status">) =>
      emit("debug", msg, data, meta),
    info: (msg: string, data?: unknown, meta?: Pick<LogEntry, "step" | "status">) =>
      emit("info", msg, data, meta),
    error: (msg: string, error?: unknown, meta?: Pick<LogEntry, "step" | "status">) =>
      emit("error", msg, error, meta),
  };
}

export async function startAutomationRun(input: {
  jobId: string;
  status?: "queued" | "running";
  initialLog?: Omit<LogEntry, "ts">;
}) {
  const created = await prisma.automationRun.create({
    data: {
      jobId: input.jobId,
      status: input.status ?? "running",
      logs: input.initialLog ? [{ ts: nowIso(), ...input.initialLog }] : [],
    },
    select: { id: true },
  });
  return created.id;
}

export async function finishAutomationRun(input: {
  automationRunId: string;
  status: "completed" | "failed" | "stopped";
}) {
  await prisma.automationRun.update({
    where: { id: input.automationRunId },
    data: { status: input.status },
  });
}

export function requestId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

