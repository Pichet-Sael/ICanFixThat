import { Pool, PoolClient } from 'pg';
import { pool } from '../config.js';

export type ActionType = 
  | 'CREATED' 
  | 'ASSIGN' 
  | 'SUBMIT' 
  | 'REWORK' 
  | 'APPROVE' 
  | 'MERGE' 
  | 'SPLIT' 
  | 'CANCEL'
  | 'RATING';

export interface LogActivityParams {
  reqId: string;
  actionType: ActionType;
  fromStatusId?: number | null;
  toStatusId?: number | null;
  assignedTo?: number | null;
  actorId?: number | null;
  note?: string | null;
}

// Log Activity
export async function logActivity(
  db: Pool | PoolClient = pool,
  params: LogActivityParams
): Promise<void> {
  try {
    await db.query(
      `INSERT INTO request_logs (
        req_id, action_type, from_st_id, to_st_id, assigned_to, actor_id, note
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        params.reqId,
        params.actionType,
        params.fromStatusId ?? null,
        params.toStatusId ?? null,
        params.assignedTo ?? null,
        params.actorId ?? null,
        params.note ?? null
      ]
    );
  } catch (err) {
    console.error(`❌ Failed to write activity log for ${params.reqId}:`, err);
  }
}
