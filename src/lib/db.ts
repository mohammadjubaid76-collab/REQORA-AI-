import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import type {
  AnalysisResult,
  ChecklistItem,
  PlanTier,
  ProjectBrief,
  PublicUser,
  ReadinessLabel,
  SavedAnalysisRecord,
  SavedAnalysisSummary,
  SubscriptionStatus,
  UsageSummary,
} from '../types/reqora.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_MIGRATIONS_DIR = path.resolve(__dirname, '../../migrations');

export const FREE_MONTHLY_ANALYSIS_LIMIT = 3;

export interface InternalUserRecord extends PublicUser {
  passwordHash: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
}

export class DatabaseConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseConflictError';
  }
}

export class PlanLimitError extends Error {
  readonly limit: number;
  readonly used: number;

  constructor(limit: number, used: number) {
    super(
      `Free plan monthly limit reached (${used}/${limit} live analyses used this month). Upgrade to Pro for unlimited analyses, or use Demo Mode.`
    );
    this.name = 'PlanLimitError';
    this.limit = limit;
    this.used = used;
  }
}

export function getBillingMonth(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function isUserProActive(user: Pick<PublicUser, 'plan' | 'subscriptionStatus'>): boolean {
  return (
    user.plan === 'pro' &&
    (user.subscriptionStatus === 'active' || user.subscriptionStatus === 'trialing')
  );
}

export function buildUsageSummary(
  user: Pick<PublicUser, 'plan' | 'subscriptionStatus'>,
  used: number,
  billingMonth: string,
  freeLimit: number
): UsageSummary {
  const proActive = isUserProActive(user);
  return {
    plan: proActive ? 'pro' : 'free',
    billingMonth,
    used,
    limit: proActive ? null : freeLimit,
    remaining: proActive ? null : Math.max(0, freeLimit - used),
    isUnlimited: proActive,
  };
}

interface RawUserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  plan: PlanTier;
  subscription_status: SubscriptionStatus;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  current_period_end: string | null;
  created_at: string;
  updated_at: string;
}

interface RawAnalysisRow {
  id: string;
  user_id: string;
  request_text: string;
  project_title: string;
  readiness_score: number;
  readiness_label: ReadinessLabel;
  analysis_json: string;
  edited_brief_json: string;
  checklist_json: string;
  created_at: string;
  updated_at: string;
}

function toInternalUser(row: RawUserRow): InternalUserRecord {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    passwordHash: row.password_hash,
    plan: row.plan,
    subscriptionStatus: row.subscription_status,
    stripeCustomerId: row.stripe_customer_id,
    stripeSubscriptionId: row.stripe_subscription_id,
    currentPeriodEnd: row.current_period_end,
    hasStripeCustomer: Boolean(row.stripe_customer_id),
    createdAt: row.created_at,
  };
}

export function toPublicUser(user: InternalUserRecord): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    plan: user.plan,
    subscriptionStatus: user.subscriptionStatus,
    currentPeriodEnd: user.currentPeriodEnd,
    hasStripeCustomer: user.hasStripeCustomer,
    createdAt: user.createdAt,
  };
}

function toSavedAnalysisRecord(row: RawAnalysisRow): SavedAnalysisRecord {
  return {
    id: row.id,
    userId: row.user_id,
    requestText: row.request_text,
    projectTitle: row.project_title,
    readinessScore: row.readiness_score,
    readinessLabel: row.readiness_label,
    analysis: JSON.parse(row.analysis_json) as AnalysisResult,
    editedBrief: JSON.parse(row.edited_brief_json) as ProjectBrief,
    checklist: JSON.parse(row.checklist_json) as ChecklistItem[],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class ReqoraDatabase {
  private readonly db: DatabaseSync;

  constructor(
    dbPath: string = path.resolve(process.cwd(), 'data/reqora.db'),
    migrationsDir: string = DEFAULT_MIGRATIONS_DIR
  ) {
    if (dbPath !== ':memory:') {
      const parentDir = path.dirname(path.resolve(dbPath));
      fs.mkdirSync(parentDir, { recursive: true });
    }

    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA foreign_keys = ON;');
    if (dbPath !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL;');
    }

    this.runMigrations(migrationsDir);
  }

  private runMigrations(migrationsDir: string) {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename TEXT PRIMARY KEY,
        applied_at TEXT NOT NULL
      );
    `);

    if (!fs.existsSync(migrationsDir)) {
      throw new Error(`Migrations directory not found: ${migrationsDir}`);
    }

    const files = fs
      .readdirSync(migrationsDir)
      .filter((name) => name.endsWith('.sql'))
      .sort();

    const checkStmt = this.db.prepare(
      'SELECT 1 FROM schema_migrations WHERE filename = ?'
    );
    const insertMigrationStmt = this.db.prepare(
      'INSERT INTO schema_migrations (filename, applied_at) VALUES (?, ?)'
    );

    for (const filename of files) {
      const alreadyApplied = checkStmt.get(filename);
      if (alreadyApplied) continue;

      const sql = fs.readFileSync(path.join(migrationsDir, filename), 'utf-8');
      this.db.exec('BEGIN');
      try {
        this.db.exec(sql);
        insertMigrationStmt.run(filename, new Date().toISOString());
        this.db.exec('COMMIT');
      } catch (err) {
        this.db.exec('ROLLBACK');
        throw err;
      }
    }
  }

  close() {
    this.db.close();
  }

  createUser(params: {
    email: string;
    name: string;
    passwordHash: string;
  }): PublicUser {
    const normalizedEmail = params.email.trim().toLowerCase();
    const now = new Date().toISOString();
    const id = crypto.randomUUID();

    try {
      this.db
        .prepare(
          `INSERT INTO users (
            id, email, name, password_hash, plan, subscription_status,
            stripe_customer_id, stripe_subscription_id, current_period_end,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, 'free', 'inactive', NULL, NULL, NULL, ?, ?)`
        )
        .run(id, normalizedEmail, params.name.trim(), params.passwordHash, now, now);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('unique')) {
        throw new DatabaseConflictError('An account with that email already exists.');
      }
      throw err;
    }

    const created = this.getUserById(id);
    if (!created) {
      throw new Error('Failed to load created user.');
    }
    return toPublicUser(created);
  }

  getUserByEmail(email: string): InternalUserRecord | null {
    const row = this.db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email.trim().toLowerCase()) as RawUserRow | undefined;
    return row ? toInternalUser(row) : null;
  }

  getUserById(id: string): InternalUserRecord | null {
    const row = this.db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(id) as RawUserRow | undefined;
    return row ? toInternalUser(row) : null;
  }

  getUserByStripeCustomerId(customerId: string): InternalUserRecord | null {
    const row = this.db
      .prepare('SELECT * FROM users WHERE stripe_customer_id = ?')
      .get(customerId) as RawUserRow | undefined;
    return row ? toInternalUser(row) : null;
  }

  getUserByStripeSubscriptionId(subscriptionId: string): InternalUserRecord | null {
    const row = this.db
      .prepare('SELECT * FROM users WHERE stripe_subscription_id = ?')
      .get(subscriptionId) as RawUserRow | undefined;
    return row ? toInternalUser(row) : null;
  }

  createSession(userId: string, tokenHash: string, expiresAt: string): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(crypto.randomUUID(), userId, tokenHash, expiresAt, now);
  }

  getSessionUser(tokenHash: string): InternalUserRecord | null {
    const now = new Date().toISOString();
    const row = this.db
      .prepare(
        `SELECT u.*
         FROM sessions s
         INNER JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > ?`
      )
      .get(tokenHash, now) as RawUserRow | undefined;

    return row ? toInternalUser(row) : null;
  }

  deleteSession(tokenHash: string): void {
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
  }

  deleteExpiredSessions(): void {
    this.db
      .prepare('DELETE FROM sessions WHERE expires_at <= ?')
      .run(new Date().toISOString());
  }

  getMonthlyUsageCount(userId: string, billingMonth: string = getBillingMonth()): number {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM usage_events
         WHERE user_id = ? AND billing_month = ?`
      )
      .get(userId, billingMonth) as { count: number } | undefined;
    return row ? Number(row.count) : 0;
  }

  getUsageSummaryForUser(
    user: Pick<PublicUser, 'plan' | 'subscriptionStatus'>,
    userId: string,
    freeLimit: number = FREE_MONTHLY_ANALYSIS_LIMIT,
    billingMonth: string = getBillingMonth()
  ): UsageSummary {
    const used = this.getMonthlyUsageCount(userId, billingMonth);
    return buildUsageSummary(user, used, billingMonth, freeLimit);
  }

  createAnalysisWithUsage(params: {
    userId: string;
    requestText: string;
    analysis: AnalysisResult;
    freeLimit: number;
    billingMonth?: string;
  }): { savedAnalysis: SavedAnalysisRecord; usage: UsageSummary } {
    const billingMonth = params.billingMonth ?? getBillingMonth();
    const now = new Date().toISOString();
    const analysisId = crypto.randomUUID();
    const usageId = crypto.randomUUID();

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const user = this.getUserById(params.userId);
      if (!user) {
        throw new Error('Authenticated user no longer exists.');
      }

      const currentUsed = this.getMonthlyUsageCount(params.userId, billingMonth);
      if (!isUserProActive(user) && currentUsed >= params.freeLimit) {
        throw new PlanLimitError(params.freeLimit, currentUsed);
      }

      this.db
        .prepare(
          `INSERT INTO analyses (
            id, user_id, request_text, project_title, readiness_score,
            readiness_label, analysis_json, edited_brief_json, checklist_json,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          analysisId,
          params.userId,
          params.requestText,
          params.analysis.projectTitle,
          params.analysis.readiness.score,
          params.analysis.readiness.label,
          JSON.stringify(params.analysis),
          JSON.stringify(params.analysis.brief),
          JSON.stringify(params.analysis.checklist),
          now,
          now
        );

      this.db
        .prepare(
          `INSERT INTO usage_events (id, user_id, analysis_id, billing_month, source, created_at)
           VALUES (?, ?, ?, ?, 'gemini', ?)`
        )
        .run(usageId, params.userId, analysisId, billingMonth, now);

      this.db.exec('COMMIT');

      const saved = this.getAnalysisByIdForUser(analysisId, params.userId);
      if (!saved) {
        throw new Error('Failed to load newly saved analysis.');
      }

      return {
        savedAnalysis: saved,
        usage: buildUsageSummary(user, currentUsed + 1, billingMonth, params.freeLimit),
      };
    } catch (err) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        // ignore rollback error if transaction was already closed
      }
      throw err;
    }
  }

  listAnalysesForUser(userId: string, limit: number = 50): SavedAnalysisSummary[] {
    const rows = this.db
      .prepare(
        `SELECT id, project_title, readiness_score, readiness_label,
                request_text, created_at, updated_at
         FROM analyses
         WHERE user_id = ?
         ORDER BY updated_at DESC
         LIMIT ?`
      )
      .all(userId, limit) as Array<{
      id: string;
      project_title: string;
      readiness_score: number;
      readiness_label: ReadinessLabel;
      request_text: string;
      created_at: string;
      updated_at: string;
    }>;

    return rows.map((row) => {
      const normalized = row.request_text.replace(/\s+/g, ' ').trim();
      const requestExcerpt =
        normalized.length > 110 ? `${normalized.slice(0, 107)}...` : normalized;
      return {
        id: row.id,
        projectTitle: row.project_title,
        readinessScore: row.readiness_score,
        readinessLabel: row.readiness_label,
        requestExcerpt,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    });
  }

  getAnalysisByIdForUser(analysisId: string, userId: string): SavedAnalysisRecord | null {
    const row = this.db
      .prepare('SELECT * FROM analyses WHERE id = ? AND user_id = ?')
      .get(analysisId, userId) as RawAnalysisRow | undefined;
    return row ? toSavedAnalysisRecord(row) : null;
  }

  updateAnalysisForUser(
    analysisId: string,
    userId: string,
    params: { brief: ProjectBrief; checklist: ChecklistItem[] }
  ): SavedAnalysisRecord | null {
    const now = new Date().toISOString();
    const result = this.db
      .prepare(
        `UPDATE analyses
         SET edited_brief_json = ?, checklist_json = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`
      )
      .run(
        JSON.stringify(params.brief),
        JSON.stringify(params.checklist),
        now,
        analysisId,
        userId
      );

    if (result.changes === 0) {
      return null;
    }
    return this.getAnalysisByIdForUser(analysisId, userId);
  }

  deleteAnalysisForUser(analysisId: string, userId: string): boolean {
    const result = this.db
      .prepare('DELETE FROM analyses WHERE id = ? AND user_id = ?')
      .run(analysisId, userId);
    return Number(result.changes) > 0;
  }

  setStripeCustomerId(userId: string, stripeCustomerId: string): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE users
         SET stripe_customer_id = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(stripeCustomerId, now, userId);
  }

  updateUserSubscription(params: {
    userId?: string;
    stripeCustomerId?: string | null;
    stripeSubscriptionId?: string | null;
    plan: PlanTier;
    subscriptionStatus: SubscriptionStatus;
    currentPeriodEnd: string | null;
  }): InternalUserRecord | null {
    let target: InternalUserRecord | null = null;
    if (params.userId) {
      target = this.getUserById(params.userId);
    }
    if (!target && params.stripeCustomerId) {
      target = this.getUserByStripeCustomerId(params.stripeCustomerId);
    }
    if (!target && params.stripeSubscriptionId) {
      target = this.getUserByStripeSubscriptionId(params.stripeSubscriptionId);
    }
    if (!target) {
      return null;
    }

    const now = new Date().toISOString();
    const nextCustomerId =
      params.stripeCustomerId !== undefined
        ? params.stripeCustomerId
        : target.stripeCustomerId;
    const nextSubscriptionId =
      params.stripeSubscriptionId !== undefined
        ? params.stripeSubscriptionId
        : target.stripeSubscriptionId;

    this.db
      .prepare(
        `UPDATE users
         SET plan = ?,
             subscription_status = ?,
             stripe_customer_id = ?,
             stripe_subscription_id = ?,
             current_period_end = ?,
             updated_at = ?
         WHERE id = ?`
      )
      .run(
        params.plan,
        params.subscriptionStatus,
        nextCustomerId,
        nextSubscriptionId,
        params.currentPeriodEnd,
        now,
        target.id
      );

    return this.getUserById(target.id);
  }

  recordWebhookEventIfNew(eventId: string, eventType: string): boolean {
    try {
      this.db
        .prepare(
          `INSERT INTO stripe_webhook_events (event_id, event_type, processed_at)
           VALUES (?, ?, ?)`
        )
        .run(eventId, eventType, new Date().toISOString());
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('unique')) {
        return false;
      }
      throw err;
    }
  }
}

export function resolveDatabasePath(env: NodeJS.ProcessEnv = process.env): string {
  const configured = env.DATABASE_PATH?.trim();
  if (configured) {
    return configured === ':memory:' ? ':memory:' : path.resolve(process.cwd(), configured);
  }
  return path.resolve(process.cwd(), 'data/reqora.db');
}
