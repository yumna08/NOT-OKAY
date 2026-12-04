import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../types/database";

export type TableName = keyof Database["public"]["Tables"];
export type GenericRow = Record<string, unknown>;

/**
 * In-memory Supabase mock that models Phase 1 SELECT-only player RLS,
 * `service_role` RPC execution, and unique constraints (`23505`) so backend
 * services can be tested deterministically without a live Postgres instance.
 * Note: Real database RLS enforcement must still be verified against live Supabase.
 */
export interface MockSupabaseOptions {
  isServiceRole?: boolean;
  failRpc?: string;
  failSelectTable?: TableName;
  failInsertTable?: TableName;
}

export function createSeededStore(): Map<TableName, GenericRow[]> {
  const store = new Map<TableName, GenericRow[]>();
  store.set("player_profiles", [
    { id: "user-a", display_name: "Player A", role: "player", is_guest: false, total_score: 0 },
    { id: "user-b", display_name: "Player B", role: "player", is_guest: false, total_score: 0 },
  ]);
  store.set("player_mission_progress", [
    { id: "mp-a1", user_id: "user-a", mission_id: "mission-01", status: "unlocked", score: 0, completion_rewarded: false },
    { id: "mp-b1", user_id: "user-b", mission_id: "mission-01", status: "unlocked", score: 0, completion_rewarded: false },
  ]);
  return store;
}

export function createRlsMockSupabase(
  store: Map<TableName, GenericRow[]>,
  actingUserId: string | null,
  options: MockSupabaseOptions = {}
): SupabaseClient<Database> {
  const isServiceRole = Boolean(options.isServiceRole);
  const getTableRows = (table: TableName): GenericRow[] => {
    if (!store.has(table)) store.set(table, []);
    return store.get(table)!;
  };

  const uniqueKeys: Record<TableName, string[]> = {
    player_profiles: ["id"],
    player_mission_progress: ["user_id", "mission_id"],
    discovered_clues: ["user_id", "mission_id", "clue_id"],
    puzzle_attempts: [],
    puzzle_completions: ["user_id", "puzzle_id"],
    puzzle_hint_usages: ["user_id", "puzzle_id", "hint_index"],
    player_achievements: ["user_id", "achievement_code"],
  };

  function filterByRls(table: TableName, rows: GenericRow[]): GenericRow[] {
    if (isServiceRole) return rows;
    if (!actingUserId) return [];
    const ownerField = table === "player_profiles" ? "id" : "user_id";
    return rows.filter((r) => r[ownerField] === actingUserId);
  }

  function assertTrustedPlayer(
    userId: string
  ): { ok: true; profile: GenericRow } | { ok: false; message: string } {
    if (!isServiceRole) {
      return { ok: false, message: "UNAUTHORIZED_MUTATION" };
    }
    const profiles = getTableRows("player_profiles");
    const profile = profiles.find((p) => p.id === userId);
    if (!profile) {
      return { ok: false, message: "PLAYER_PROFILE_NOT_FOUND" };
    }
    if (profile.is_guest) {
      return { ok: false, message: "GUEST_PERSISTENCE_FORBIDDEN" };
    }
    return { ok: true, profile };
  }

  function recalculateScores(
    userId: string,
    missionId: string,
    totalMissionClues: number,
    cluePoints = 25,
    completionBonus = 100
  ): { missionScore: number; totalScore: number } {
    const clues = getTableRows("discovered_clues").filter(
      (r) => r.user_id === userId && r.mission_id === missionId
    );
    const completions = getTableRows("puzzle_completions").filter(
      (r) => r.user_id === userId && r.mission_id === missionId
    );
    const missionRows = getTableRows("player_mission_progress").filter(
      (r) => r.user_id === userId
    );
    let current = missionRows.find((r) => r.mission_id === missionId);
    const puzzlePoints = completions.reduce(
      (sum, r) => sum + Number(r.points_awarded ?? 0),
      0
    );
    const completionRewarded = Boolean(current?.completion_rewarded);
    const missionScore =
      clues.length * cluePoints +
      puzzlePoints +
      (completionRewarded ? completionBonus : 0);

    if (current) {
      current.score = missionScore;
    } else {
      current = {
        id: `mock-mp-${missionRows.length + 1}`,
        user_id: userId,
        mission_id: missionId,
        status: "in_progress",
        started_at: new Date().toISOString(),
        score: missionScore,
        completion_rewarded: false,
      };
      getTableRows("player_mission_progress").push(current);
    }

    const achievements = getTableRows("player_achievements");
    const addAchievement = (code: string, mId: string | null) => {
      if (
        !achievements.some(
          (a) => a.user_id === userId && a.achievement_code === code
        )
      ) {
        achievements.push({
          id: `mock-ach-${achievements.length + 1}`,
          user_id: userId,
          achievement_code: code,
          mission_id: mId,
          unlocked_at: new Date().toISOString(),
        });
      }
    };

    if (clues.length >= 1) addAchievement("first_clue_found", missionId);
    if (totalMissionClues > 0 && clues.length >= totalMissionClues) {
      addAchievement(`all_clues_${missionId}`, missionId);
    }
    if (current.status === "completed") {
      addAchievement(`completed_${missionId}`, missionId);
    }
    const completedCount = getTableRows("player_mission_progress").filter(
      (r) => r.user_id === userId && r.status === "completed"
    ).length;
    if (completedCount >= 3) {
      addAchievement("ctrl_her_graduate", null);
    }

    const totalScore = getTableRows("player_mission_progress")
      .filter((r) => r.user_id === userId)
      .reduce((sum, r) => sum + Number(r.score ?? 0), 0);

    const profile = getTableRows("player_profiles").find(
      (p) => p.id === userId
    );
    if (profile) profile.total_score = totalScore;

    return { missionScore, totalScore };
  }

  function makeBuilder(table: TableName) {
    let filters: Array<{ col: string; op: "eq" | "in"; val: unknown }> = [];
    let pendingAction: "select" | "insert" | "upsert" | "update" | "delete" =
      "select";
    let payload: GenericRow | GenericRow[] | null = null;

    const matchesFilters = (row: GenericRow) =>
      filters.every((f) => {
        if (f.op === "eq") return row[f.col] === f.val;
        if (f.op === "in" && Array.isArray(f.val)) {
          return f.val.includes(row[f.col]);
        }
        return false;
      });

    const execute = async (): Promise<{
      data: GenericRow[] | GenericRow | null;
      error: { code?: string; message: string } | null;
    }> => {
      const tableRows = getTableRows(table);

      if (pendingAction === "select") {
        if (options.failSelectTable === table) {
          return {
            data: null,
            error: { code: "XX000", message: "Simulated select failure" },
          };
        }
        const matched = filterByRls(table, tableRows).filter(matchesFilters);
        return { data: matched.map((r) => ({ ...r })), error: null };
      }

      if (!isServiceRole) {
        return {
          data: null,
          error: {
            code: "42501",
            message: `permission denied for table ${table} (SELECT-only RLS)`,
          },
        };
      }

      if (pendingAction === "insert" && payload) {
        if (options.failInsertTable === table) {
          return {
            data: null,
            error: { code: "XX000", message: "Simulated insert failure" },
          };
        }
        const items = Array.isArray(payload) ? payload : [payload];
        const uq = uniqueKeys[table];
        const insertedRows: GenericRow[] = [];
        for (const item of items) {
          if (uq.length > 0) {
            const conflict = tableRows.some((existing) =>
              uq.every((col) => existing[col] === item[col])
            );
            if (conflict) {
              return {
                data: null,
                error: { code: "23505", message: "duplicate key value" },
              };
            }
          }
          const newRow: GenericRow = {
            id: item.id ?? `mock-${tableRows.length + 1}`,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            ...(table === "player_profiles"
              ? { total_score: 0, role: "player", is_guest: false }
              : {
                  discovered_at: new Date().toISOString(),
                  completed_at: null,
                  completion_rewarded: false,
                  score: 0,
                  status: "unlocked",
                }),
            ...item,
          };
          tableRows.push(newRow);
          insertedRows.push({ ...newRow });
        }
        return { data: insertedRows, error: null };
      }

      if (pendingAction === "upsert" && payload) {
        const items = Array.isArray(payload) ? payload : [payload];
        const uq = uniqueKeys[table];
        for (const item of items) {
          const idx =
            uq.length > 0
              ? tableRows.findIndex((existing) =>
                  uq.every((col) => existing[col] === item[col])
                )
              : -1;
          if (idx >= 0) {
            tableRows[idx] = { ...tableRows[idx], ...item };
          } else {
            tableRows.push({
              id: item.id ?? `mock-${tableRows.length + 1}`,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              unlocked_at: new Date().toISOString(),
              completion_rewarded: false,
              score: 0,
              ...item,
            });
          }
        }
        return { data: items, error: null };
      }

      if (pendingAction === "update" && payload && !Array.isArray(payload)) {
        for (let i = 0; i < tableRows.length; i++) {
          const row = tableRows[i];
          if (matchesFilters(row)) {
            tableRows[i] = { ...row, ...payload };
          }
        }
        return { data: null, error: null };
      }

      return { data: null, error: null };
    };

    const builder = {
      select: () => builder,
      insert: (rows: GenericRow | GenericRow[]) => {
        pendingAction = "insert";
        payload = rows;
        return builder;
      },
      upsert: (rows: GenericRow | GenericRow[]) => {
        pendingAction = "upsert";
        payload = rows;
        return builder;
      },
      update: (row: GenericRow) => {
        pendingAction = "update";
        payload = row;
        return builder;
      },
      delete: () => {
        pendingAction = "delete";
        return builder;
      },
      eq: (col: string, val: unknown) => {
        filters = [...filters, { col, op: "eq", val }];
        return builder;
      },
      in: (col: string, val: unknown[]) => {
        filters = [...filters, { col, op: "in", val }];
        return builder;
      },
      maybeSingle: async () => {
        const res = await execute();
        const rows = Array.isArray(res.data) ? res.data : [];
        return { data: rows[0] ?? null, error: res.error };
      },
      then: <TResult1 = unknown, TResult2 = never>(
        onfulfilled?: ((value: unknown) => TResult1 | PromiseLike<TResult1>) | null,
        onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
      ) => execute().then(onfulfilled, onrejected),
    };

    return builder;
  }

  async function executeRpc(
    fnName: string,
    args: Record<string, unknown>
  ): Promise<{ data: unknown; error: { code?: string; message: string } | null }> {
    if (options.failRpc === fnName || options.failRpc === "*") {
      return {
        data: null,
        error: { code: "XX000", message: "Simulated RPC write failure" },
      };
    }

    const userId = String(args.p_user_id ?? "");
    const authCheck = assertTrustedPlayer(userId);
    if (!authCheck.ok) {
      return { data: null, error: { code: "42501", message: authCheck.message } };
    }

    const assertMissionAvailable = (
      missionId: string
    ): { ok: true; row: GenericRow } | { ok: false; message: string } => {
      const row = getTableRows("player_mission_progress").find(
        (r) => r.user_id === userId && r.mission_id === missionId
      );
      if (!row) {
        return { ok: false, message: "MISSION_NOT_AVAILABLE" };
      }
      if (row.status === "locked") {
        return { ok: false, message: "MISSION_LOCKED" };
      }
      return { ok: true, row };
    };

    if (fnName === "rpc_unlock_mission") {
      if (
        typeof args.p_mission_id !== "string" ||
        args.p_mission_id.trim().length === 0
      ) {
        return {
          data: null,
          error: { code: "22023", message: "INVALID_MISSION_ID" },
        };
      }
      const missionId = args.p_mission_id;
      const prereqRaw = args.p_prereq_mission_id;
      if (
        prereqRaw !== undefined &&
        prereqRaw !== null &&
        (typeof prereqRaw !== "string" ||
          prereqRaw.trim().length === 0 ||
          prereqRaw.trim() === missionId.trim())
      ) {
        return {
          data: null,
          error: { code: "22023", message: "INVALID_PREREQUISITE_MISSION_ID" },
        };
      }
      const prereqId = prereqRaw ? String(prereqRaw) : null;
      const rows = getTableRows("player_mission_progress");
      const existing = rows.find(
        (r) => r.user_id === userId && r.mission_id === missionId
      );
      if (existing && existing.status !== "locked") {
        return {
          data: [
            {
              mission_id: missionId,
              status: existing.status,
              already_unlocked: true,
            },
          ],
          error: null,
        };
      }
      if (prereqId) {
        const prereq = rows.find(
          (r) => r.user_id === userId && r.mission_id === prereqId
        );
        if (prereq?.status !== "completed") {
          return {
            data: null,
            error: { code: "42501", message: "PREREQUISITE_NOT_MET" },
          };
        }
      }
      if (existing) {
        existing.status = "unlocked";
      } else {
        rows.push({
          id: `mock-mp-${rows.length + 1}`,
          user_id: userId,
          mission_id: missionId,
          status: "unlocked",
          score: 0,
          completion_rewarded: false,
        });
      }
      return {
        data: [
          {
            mission_id: missionId,
            status: "unlocked",
            already_unlocked: false,
          },
        ],
        error: null,
      };
    }

    if (fnName === "rpc_record_clue_discovery") {
      const missionId = args.p_mission_id;
      const clueId = args.p_clue_id;
      const sourceType = args.p_source_type;
      const sourceId = args.p_source_id;
      const totalClues = args.p_total_mission_clues;
      const cluePoints = args.p_clue_points === undefined ? 25 : args.p_clue_points;
      const completionBonus =
        args.p_completion_bonus === undefined ? 100 : args.p_completion_bonus;

      if (
        typeof missionId !== "string" ||
        missionId.trim().length === 0 ||
        typeof clueId !== "string" ||
        clueId.trim().length === 0 ||
        typeof sourceId !== "string" ||
        sourceId.trim().length === 0 ||
        typeof sourceType !== "string" ||
        !["profile", "post", "message"].includes(sourceType) ||
        typeof totalClues !== "number" ||
        !Number.isInteger(totalClues) ||
        totalClues <= 0 ||
        typeof cluePoints !== "number" ||
        !Number.isInteger(cluePoints) ||
        cluePoints < 0 ||
        typeof completionBonus !== "number" ||
        !Number.isInteger(completionBonus) ||
        completionBonus < 0
      ) {
        return {
          data: null,
          error: { code: "22023", message: "INVALID_CLUE_DISCOVERY_INPUT" },
        };
      }

      const avail = assertMissionAvailable(missionId);
      if (!avail.ok) {
        return {
          data: null,
          error: { code: "42501", message: avail.message },
        };
      }
      const clues = getTableRows("discovered_clues");
      const existing = clues.find(
        (r) =>
          r.user_id === userId &&
          r.mission_id === missionId &&
          r.clue_id === clueId
      );
      if (existing) {
        const mRow = getTableRows("player_mission_progress").find(
          (r) => r.user_id === userId && r.mission_id === missionId
        );
        return {
          data: [
            {
              status: "already_discovered",
              discovered_at: existing.discovered_at,
              mission_score: Number(mRow?.score ?? 0),
              total_score: Number(authCheck.profile.total_score ?? 0),
            },
          ],
          error: null,
        };
      }
      const nowIso = new Date().toISOString();
      clues.push({
        id: `mock-clue-${clues.length + 1}`,
        user_id: userId,
        mission_id: missionId,
        clue_id: clueId,
        source_type: sourceType,
        source_id: sourceId,
        discovered_at: nowIso,
      });
      const mRow = avail.row;
      if (mRow.status === "unlocked") {
        mRow.status = "in_progress";
        mRow.started_at = mRow.started_at ?? nowIso;
      }
      const scores = recalculateScores(
        userId,
        missionId,
        totalClues,
        cluePoints,
        completionBonus
      );
      return {
        data: [
          {
            status: "newly_collected",
            discovered_at: nowIso,
            mission_score: scores.missionScore,
            total_score: scores.totalScore,
          },
        ],
        error: null,
      };
    }

    if (fnName === "rpc_record_puzzle_hint") {
      const missionId = args.p_mission_id;
      const puzzleId = args.p_puzzle_id;
      const hintIndex = args.p_hint_index;
      if (
        typeof missionId !== "string" ||
        missionId.trim().length === 0 ||
        typeof puzzleId !== "string" ||
        puzzleId.trim().length === 0 ||
        typeof hintIndex !== "number" ||
        !Number.isInteger(hintIndex) ||
        hintIndex < 0
      ) {
        return {
          data: null,
          error: { code: "22023", message: "INVALID_HINT_INPUT" },
        };
      }
      const avail = assertMissionAvailable(missionId);
      if (!avail.ok) {
        return {
          data: null,
          error: { code: "42501", message: avail.message },
        };
      }
      const hints = getTableRows("puzzle_hint_usages");
      const existing = hints.find(
        (r) =>
          r.user_id === userId &&
          r.puzzle_id === puzzleId &&
          r.hint_index === hintIndex
      );
      if (!existing) {
        hints.push({
          id: `mock-hint-${hints.length + 1}`,
          user_id: userId,
          mission_id: missionId,
          puzzle_id: puzzleId,
          hint_index: hintIndex,
          created_at: new Date().toISOString(),
        });
      }
      const usedCount = hints.filter(
        (r) => r.user_id === userId && r.puzzle_id === puzzleId
      ).length;
      return {
        data: [{ already_used: Boolean(existing), used_count: usedCount }],
        error: null,
      };
    }

    if (fnName === "rpc_record_puzzle_submission") {
      const missionId = args.p_mission_id;
      const puzzleId = args.p_puzzle_id;
      const submittedAnswer = args.p_submitted_answer;
      const isCorrect = args.p_is_correct;
      const maxPoints = args.p_max_points;
      const hintPenalty = args.p_hint_penalty;
      const minPoints = args.p_min_solve_points;
      const totalClues = args.p_total_mission_clues;
      const cluePoints = args.p_clue_points === undefined ? 25 : args.p_clue_points;
      const completionBonus =
        args.p_completion_bonus === undefined ? 100 : args.p_completion_bonus;

      if (
        typeof missionId !== "string" ||
        missionId.trim().length === 0 ||
        typeof puzzleId !== "string" ||
        puzzleId.trim().length === 0 ||
        submittedAnswer === null ||
        submittedAnswer === undefined ||
        typeof isCorrect !== "boolean" ||
        typeof maxPoints !== "number" ||
        !Number.isInteger(maxPoints) ||
        maxPoints < 0 ||
        typeof hintPenalty !== "number" ||
        !Number.isInteger(hintPenalty) ||
        hintPenalty < 0 ||
        typeof minPoints !== "number" ||
        !Number.isInteger(minPoints) ||
        minPoints < 0 ||
        typeof totalClues !== "number" ||
        !Number.isInteger(totalClues) ||
        totalClues < 0 ||
        typeof cluePoints !== "number" ||
        !Number.isInteger(cluePoints) ||
        cluePoints < 0 ||
        typeof completionBonus !== "number" ||
        !Number.isInteger(completionBonus) ||
        completionBonus < 0
      ) {
        return {
          data: null,
          error: { code: "22023", message: "INVALID_PUZZLE_SUBMISSION_INPUT" },
        };
      }

      const avail = assertMissionAvailable(missionId);
      if (!avail.ok) {
        return {
          data: null,
          error: { code: "42501", message: avail.message },
        };
      }

      const completions = getTableRows("puzzle_completions");
      const attempts = getTableRows("puzzle_attempts");
      const existingCompletion = completions.find(
        (r) => r.user_id === userId && r.puzzle_id === puzzleId
      );
      if (existingCompletion) {
        const attemptCount = attempts.filter(
          (r) => r.user_id === userId && r.puzzle_id === puzzleId
        ).length;
        return {
          data: [
            {
              already_solved: true,
              points_awarded: 0,
              total_score: Number(authCheck.profile.total_score ?? 0),
              attempt_count: attemptCount,
            },
          ],
          error: null,
        };
      }

      let pointsAwarded = 0;
      if (isCorrect) {
        const hintsCount = getTableRows("puzzle_hint_usages").filter(
          (r) => r.user_id === userId && r.puzzle_id === puzzleId
        ).length;
        pointsAwarded = Math.max(
          minPoints,
          maxPoints - hintsCount * hintPenalty
        );
        completions.push({
          id: `mock-pc-${completions.length + 1}`,
          user_id: userId,
          mission_id: missionId,
          puzzle_id: puzzleId,
          points_awarded: pointsAwarded,
          completed_at: new Date().toISOString(),
        });
      }

      attempts.push({
        id: `mock-pa-${attempts.length + 1}`,
        user_id: userId,
        mission_id: missionId,
        puzzle_id: puzzleId,
        submitted_answer: args.p_submitted_answer,
        is_correct: isCorrect,
        points_awarded: pointsAwarded,
        created_at: new Date().toISOString(),
      });

      const attemptCount = attempts.filter(
        (r) => r.user_id === userId && r.puzzle_id === puzzleId
      ).length;
      const scores = recalculateScores(
        userId,
        missionId,
        totalClues,
        cluePoints,
        completionBonus
      );
      return {
        data: [
          {
            already_solved: false,
            points_awarded: pointsAwarded,
            total_score: scores.totalScore,
            attempt_count: attemptCount,
          },
        ],
        error: null,
      };
    }

    if (fnName === "rpc_complete_mission") {
      const missionId = args.p_mission_id;
      const reqClues = args.p_required_clue_count;
      const reqPuzzlesRaw = args.p_required_puzzle_ids;
      const nextRaw = args.p_next_mission_id;
      const cluePoints = args.p_clue_points === undefined ? 25 : args.p_clue_points;
      const completionBonus =
        args.p_completion_bonus === undefined ? 100 : args.p_completion_bonus;

      if (
        typeof missionId !== "string" ||
        missionId.trim().length === 0 ||
        typeof reqClues !== "number" ||
        !Number.isInteger(reqClues) ||
        reqClues < 0 ||
        !Array.isArray(reqPuzzlesRaw) ||
        reqPuzzlesRaw.some((id) => typeof id !== "string" || id.trim().length === 0) ||
        typeof cluePoints !== "number" ||
        !Number.isInteger(cluePoints) ||
        cluePoints < 0 ||
        typeof completionBonus !== "number" ||
        !Number.isInteger(completionBonus) ||
        completionBonus < 0 ||
        (nextRaw !== undefined &&
          nextRaw !== null &&
          (typeof nextRaw !== "string" ||
            nextRaw.trim().length === 0 ||
            nextRaw.trim() === missionId.trim()))
      ) {
        return {
          data: null,
          error: { code: "22023", message: "INVALID_MISSION_COMPLETE_INPUT" },
        };
      }

      const reqPuzzles = [...new Set(reqPuzzlesRaw)];
      const nextMissionId = nextRaw ? String(nextRaw) : null;

      const mRows = getTableRows("player_mission_progress");
      const avail = assertMissionAvailable(missionId);
      if (!avail.ok) {
        return {
          data: null,
          error: { code: "42501", message: avail.message },
        };
      }
      const existing = avail.row;
      if (existing?.status === "completed" && existing.completion_rewarded) {
        return {
          data: [
            {
              already_completed: true,
              bonus_awarded: 0,
              mission_score: Number(existing.score ?? 0),
              total_score: Number(authCheck.profile.total_score ?? 0),
              unlocked_next_mission_id: null,
            },
          ],
          error: null,
        };
      }

      const clueCount = getTableRows("discovered_clues").filter(
        (r) => r.user_id === userId && r.mission_id === missionId
      ).length;
      if (clueCount < reqClues) {
        return {
          data: null,
          error: { code: "P0001", message: "INVESTIGATION_INCOMPLETE" },
        };
      }

      const solvedSet = new Set(
        getTableRows("puzzle_completions")
          .filter((r) => r.user_id === userId && r.mission_id === missionId)
          .map((r) => String(r.puzzle_id))
      );
      if (reqPuzzles.some((pid) => !solvedSet.has(pid))) {
        return {
          data: null,
          error: { code: "P0001", message: "PUZZLES_INCOMPLETE" },
        };
      }

      const nowIso = new Date().toISOString();
      if (existing) {
        existing.status = "completed";
        existing.completed_at = existing.completed_at ?? nowIso;
        existing.completion_rewarded = true;
      } else {
        mRows.push({
          id: `mock-mp-${mRows.length + 1}`,
          user_id: userId,
          mission_id: missionId,
          status: "completed",
          completed_at: nowIso,
          completion_rewarded: true,
          score: 0,
        });
      }

      let unlockedNext: string | null = null;
      if (nextMissionId) {
        const nextRow = mRows.find(
          (r) => r.user_id === userId && r.mission_id === nextMissionId
        );
        if (!nextRow) {
          mRows.push({
            id: `mock-mp-${mRows.length + 1}`,
            user_id: userId,
            mission_id: nextMissionId,
            status: "unlocked",
            score: 0,
            completion_rewarded: false,
          });
          unlockedNext = nextMissionId;
        } else if (nextRow.status === "locked") {
          nextRow.status = "unlocked";
          unlockedNext = nextMissionId;
        }
      }

      const scores = recalculateScores(
        userId,
        missionId,
        reqClues,
        cluePoints,
        completionBonus
      );
      return {
        data: [
          {
            already_completed: false,
            bonus_awarded: completionBonus,
            mission_score: scores.missionScore,
            total_score: scores.totalScore,
            unlocked_next_mission_id: unlockedNext,
          },
        ],
        error: null,
      };
    }

    return {
      data: null,
      error: { code: "42883", message: `Unknown RPC ${fnName}` },
    };
  }

  return {
    from: (table: TableName) => makeBuilder(table),
    rpc: (fnName: string, args: Record<string, unknown>) =>
      executeRpc(fnName, args),
  } as unknown as SupabaseClient<Database>;
}
