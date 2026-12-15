"use client";

import type { WireExpressionLevel } from "./expression-ladder";

/**
 * Mormi 학습 백엔드(Spring) 클라이언트.
 *
 * 진행도·보상·해금은 서버가 확정한다. 이 파일은 전송과 토큰 보관만 담당하고
 * 정오 판정이나 보상 계산을 다시 하지 않는다.
 *
 * 브라우저는 기본적으로 같은 출처의 /api/be 를 호출한다. Next 서버가 비공개
 * BACKEND_ORIGIN으로 배포된 Spring BE에 프록시한다.
 */

// 일반 학습 화면은 항상 같은 출처의 서버 프록시만 사용한다. 공개 환경변수로
// 직접 BE 주소를 덮어쓰게 두지 않아, 배포 설정에 남은 localhost가 되살아나는
// 문제와 브라우저 혼합 콘텐츠/CORS 문제를 함께 막는다.
const BASE_URL = "/api/be";
const TOKEN_KEY = "mormi-access-token";
const LEARNER_KEY = "mormi-learner";
const EDUCATOR_TOKEN_KEY = "mormi-educator-token";
const EDUCATOR_KEY = "mormi-educator";
const REQUEST_TIMEOUT_MS = 20_000;

export const apiEnabled = true;

export type LearnerProfile = {
  id: number;
  name: string;
  researchCode?: string;
  analyticsId?: string;
};

/** 학생 가입 응답. 통합 로그인에서는 learner 안에 이 프로필이 들어온다. */
export type AuthResponse = {
  id: number;
  display_name: string;
  research_code: string;
  analytics_id: string;
  access_token: string;
};

export type EducatorProfile = {
  id: number;
  displayName: string;
  position: "교사" | "연구자";
  organizationId: number;
  organizationName: string;
  // 같은 기관 교사에게 공유하는 코드. 이전에 저장된 세션에는 없을 수 있다.
  organizationInviteCode?: string;
};

export type EducatorAuthResponse = {
  id: number;
  display_name: string;
  position: "교사" | "연구자";
  organization_id: number;
  organization_name: string;
  organization_invite_code?: string;
  access_token: string;
};

type LoginLearner = Omit<AuthResponse, "access_token"> & { access_token?: string | null };
type LoginEducator = Omit<EducatorAuthResponse, "access_token"> & { access_token?: string | null };

export type LoginResponse =
  | { role: "learner"; access_token: string; learner: LoginLearner; educator?: null }
  | { role: "educator"; access_token: string; learner?: null; educator: LoginEducator };

export type Cohort = {
  id: number;
  name: string;
  class_code: string;
  organization_id: number;
  created_at: string;
};

export type CohortLearner = {
  id: number;
  display_name: string;
  research_code: string;
  enrolled_at: string;
};

export type CohortTaskReport = {
  learning_session_id: string;
  curriculum_session_id: string;
  task_key: string;
  activity: string;
  attempt_count: number;
  wrong_attempt_count: number;
  first_try_success: boolean | null;
  retry_success: boolean | null;
  success_after_help: boolean | null;
  expression_start: string | null;
  expression_end: string | null;
  expression_lowest: string | null;
  hint_start: string | null;
  hint_end: string | null;
  hint_max: string | null;
  completion_outcome: string | null;
  system_failure: boolean | null;
  bottleneck_candidate: string | null;
  bottleneck_evidence_count: number | null;
};

export type CohortLearnerReport = {
  learner_id: number;
  session_count: number;
  tasks: CohortTaskReport[];
};

export type CohortReport = {
  snapshot_id: number;
  cohort_id: number;
  period_start: string;
  period_end: string;
  body: { disclaimer?: string; learners?: CohortLearnerReport[] };
  aggregation_rule_version: string;
  created_at: string;
};

export type ProgressSnapshot = {
  learner_id: number;
  display_name: string;
  analytics_id: string;
  onboarding_complete: boolean;
  completed_session_ids: string[];
  wallet_balance: number;
  level: number;
  stars: number;
  cafe_unlocked: boolean;
  cafe_required_session_ids: string[];
  // 값이 없으면 서버가 키를 아예 빼고 준다. null 이 아니라 undefined 가 들어온다.
  active_learning_session_id?: string | null;
  active_cafe_visit_id?: string | null;
};

export type AttemptResult = {
  attempt_id: number;
  duplicate: boolean;
  reward_granted: number;
  session_reward_subtotal: number;
  correct_count: number;
  mastery_target: number;
  drill_completed: boolean;
};

export type CompleteResult = {
  learning_session_id: string;
  practice_result_id: string;
  completed_at: string;
  drill_reward: number;
  teach_reward: number;
  total_reward: number;
  wallet_balance: number;
  teach_reward_eligible: boolean;
  completed_session_ids: string[];
  cafe_unlocked: boolean;
};

export type StageResult = {
  cafe_visit_id: string;
  stage: string;
  is_correct: boolean;
  next_stage: string;
  next_stage_unlocked: boolean;
  attempts: number;
  expected_amount: number | null;
  submitted_amount: number | null;
  difference: number | null;
  feedback_code: string;
};

export type CafeVisitState = {
  cafe_visit_id: string;
  stage: string;
  target_amount: number;
  order_total: number | null;
  paid_amount: number | null;
  change_amount: number | null;
  change_target: number | null;
};

/**
 * GET /v1/reports/summary · /history 의 한 건.
 *
 * 서버는 자기가 가진 값만 돌려준다. sessionTitle·unit·misconception·learnedLine 처럼
 * 커리큘럼 본문에 있는 값은 없으므로, 화면이 session_id 로 정적 커리큘럼에서 채운다.
 */
export type ReportSummaryDto = {
  date: string | null;
  learning_session_id: string;
  session_id: string;
  mastery_target: number;
  repetitions: number;
  mastery_seconds: number;
  /** 오개념에 한 번이라도 동조했는지. BE 가 @JsonProperty 로 이 이름을 고정한다. */
  synchronized: boolean;
  transfer: boolean;
  ladder: number;
  timed_out: boolean;
  learner_id: number | null;
  learner_name: string | null;
  earned_coins: number;
  drill_coins: number;
  teach_coins: number;
  wallet_balance: number;
  wrong_attempt_count: number;
  first_try_correct_count: number;
};

export type DiagnosticMode = "HOME" | "LIFE";
export type DiagnosticStatus = "STABLE" | "DEVELOPING" | "SUPPORT_NEEDED" | "OBSERVING";
export type DiagnosticDirection = "IMPROVING" | "DECLINING" | "MAINTAINING" | "INSUFFICIENT_HISTORY";

export type DiagnosticLearnerDto = {
  learner_id: number;
  display_name: string;
};

export type DiagnosticDataRangeDto = {
  first_at?: string;
  last_at?: string;
  total_home_sessions: number;
  total_life_visits: number;
};

export type DiagnosticEvidenceTextDto = {
  text: string;
  evidence_refs: string[];
};

export type DiagnosticCurrentSummaryDto = {
  concept_performance: DiagnosticEvidenceTextDto;
  explanation_change: DiagnosticEvidenceTextDto;
  life_transfer: DiagnosticEvidenceTextDto;
};

export type DiagnosticHighlightDto = DiagnosticEvidenceTextDto;

export type DiagnosticEvidenceCountsDto = {
  home_sessions: number;
  drill_attempts: number;
  teach_conversations: number;
  life_visits: number;
  speech_samples: number;
};

export type DiagnosticTrendPointDto = {
  evidence_id: string;
  label: string;
  occurred_at: string;
  independent_score: number;
  supported_score: number;
  attempt_count?: number;
  question_count?: number;
  /** L1은 과거 기록 호환용이며 화면·통계에서는 L2로 합산한다. */
  expression_level?: WireExpressionLevel | string;
  recent: boolean;
};

export type DiagnosticDomainTrendDto = {
  domain_id: string;
  label: string;
  points: DiagnosticTrendPointDto[];
  total_count: number;
  recent_count: number;
};

export type DiagnosticHomeModeReportDto = {
  mode: "HOME";
  domains: DiagnosticDomainTrendDto[];
};

export type DiagnosticLifeModeReportDto = {
  mode: "LIFE";
  domains: DiagnosticDomainTrendDto[];
};

export type DiagnosticModeReportDto = DiagnosticHomeModeReportDto | DiagnosticLifeModeReportDto;

type DiagnosticDomainStatusBase = {
  domain_id: string;
  label: string;
  direction: DiagnosticDirection;
  total_count: number;
  recent_count: number;
};

export type DiagnosticDomainStatusDto =
  | (DiagnosticDomainStatusBase & { status: "STABLE" })
  | (DiagnosticDomainStatusBase & { status: "DEVELOPING" })
  | (DiagnosticDomainStatusBase & { status: "SUPPORT_NEEDED" })
  | (DiagnosticDomainStatusBase & { status: "OBSERVING" });

export type DiagnosticReportPeriodDto = {
  week_start: string;
  week_end: string;
  timezone: "Asia/Seoul";
  earliest_week_start: string;
  latest_week_start: string;
  available_week_starts?: string[];
};

export type LadderRecommendationAction = "UPGRADE" | "MAINTAIN" | "ADJUST_DOWN" | "INSUFFICIENT_EVIDENCE";

export type LadderPredictionDto = {
  level: "L2" | "L3" | "L4";
  confidence: number;
};

export type LadderRecommendationDto = {
  analysis_id: string;
  learner_id: number;
  skill_id: string;
  trigger_session_id: string;
  session_ids: string[];
  current_level: "L0" | "L2" | "L3" | "L4";
  recommended_level: "L0" | "L2" | "L3" | "L4";
  action: LadderRecommendationAction;
  current_accuracy: number | null;
  evidence_count: number;
  reason_code: string;
  recent_predictions: LadderPredictionDto[];
  model_version: string;
  recommendation_version: number;
  approved: boolean;
  analyzed_at: string;
};

export type LadderApprovalResponseDto = {
  analysis_id: string;
  status: string;
};

export type DiagnosticReportDto = {
  learner: DiagnosticLearnerDto;
  period: DiagnosticReportPeriodDto;
  data_range: DiagnosticDataRangeDto;
  current_summary: DiagnosticCurrentSummaryDto;
  modes: DiagnosticModeReportDto[];
  domains: DiagnosticDomainStatusDto[];
  improved_point: DiagnosticHighlightDto;
  observe_point: DiagnosticHighlightDto;
  evidence_counts: DiagnosticEvidenceCountsDto;
  narrative_fallback: boolean;
  ladder_recommendations?: LadderRecommendationDto[];
};

export type SpeechSampleDto = {
  evidence_id: string;
  utterance: string;
  hint_level?: string;
  expression_level?: string;
  occurred_at: string;
};

type SpeechEvidenceBaseDto = {
  domain_id: string;
  verified_elements: string[];
};

export type AvailableSpeechEvidenceDto = SpeechEvidenceBaseDto & {
  available: true;
  /** Spring constructs null and omits this field through its NON_NULL policy. */
  message?: never;
  past?: SpeechSampleDto;
  recent: SpeechSampleDto;
  change_summary: string;
};

export type UnavailableSpeechEvidenceDto = SpeechEvidenceBaseDto & {
  available: false;
  message: string;
  past?: never;
  recent?: never;
  change_summary?: never;
};

export type SpeechEvidenceDto = AvailableSpeechEvidenceDto | UnavailableSpeechEvidenceDto;

export type AttemptView = {
  attempt_id: number;
  activity: string;
  attempt_no: number;
  item_id: string;
  question_index: number | null;
  is_correct: boolean;
  elapsed_ms: number | null;
  reward_granted: number;
  answer_meta: Record<string, unknown>;
  created_at: string;
};

/** GET /v1/learning-sessions/{id}. 새로고침 뒤 어디까지 풀었는지 복원하는 데 쓴다. */
export type SessionView = {
  learning_session_id: string;
  curriculum_session_id: string;
  variant_seed: number;
  started_at: string;
  completed_at: string | null;
  timed_out: boolean;
  transfer_solved: boolean;
  scaffold_level: number | null;
  conversation_id: string | null;
  correct_count: number;
  mastery_target: number;
  drill_reward_subtotal: number;
  attempts: AttemptView[];
};

export type StageAttemptView = {
  stage: string;
  attempt_no: number;
  is_correct: boolean;
  elapsed_ms: number | null;
  payload: Record<string, unknown>;
  created_at: string;
};

/** GET /v1/cafe-visits/{id}. CafeVisitState 에 시도 이력과 메뉴 가격이 더 붙은 형태다. */
export type CafeVisitView = CafeVisitState & {
  started_at: string;
  completed_at: string | null;
  menu_prices: Record<string, number>;
  attempts: StageAttemptView[];
};

export type AmusementStageId = "ticket" | "snack_split" | "pass_break_even";
export type AmusementStageProgress = "locked" | "available" | "completed";

export type AmusementStageView = {
  stage_id: AmusementStageId;
  scenario_id: string;
  title: string;
  mission: string;
  skill: "multiply" | "divide" | "compare";
};

export type AmusementStageAttemptView = {
  stage: AmusementStageId;
  attempt_no: number;
  is_correct: boolean;
  elapsed_ms: number | null;
  payload: Record<string, unknown>;
  created_at: string;
};

export type AmusementParkVisitView = {
  theme_id: "amusement_park";
  visit_id: string;
  stage_order: AmusementStageId[];
  stage_progress: Record<AmusementStageId, AmusementStageProgress>;
  stages: AmusementStageView[];
  started_at: string;
  completed_at: string | null;
  attempts: AmusementStageAttemptView[];
};

/**
 * GET /v1/themes. 외출 장소 하나의 상태다.
 *
 * 해금 판정은 서버가 확정한다. 프런트도 journey-config 로 같은 규칙을 갖고 있지만,
 * 두 목록이 어긋나면 화면은 열려 보이는데 POST /v1/cafe-visits 가 403 을 준다.
 * 그래서 서버 값이 있으면 그쪽을 쓰고, 로컬 규칙은 오프라인 폴백으로만 남긴다.
 */
export type ThemeView = {
  theme_id: string;
  title: string;
  unlocked: boolean;
  required_session_ids: string[];
  remaining_session_ids: string[];
};

export type DictionaryEquation = {
  operator: "add" | "subtract" | "multiply" | "divide";
  operands: [number, number];
  result: number;
  expression: string;
  operand_fact_refs: [string, string];
  result_fact_ref: string;
};

export type DictionaryCardPayload = {
  card_id: string;
  curriculum_session_id: string;
  schema_version: number;
  content_version: number;
  locale: "ko-KR";
  title: string;
  learning_goal: string;
  concept: { lines: string[] };
  example: {
    lines: string[];
    facts: Record<string, unknown>;
    equation: DictionaryEquation | null;
  };
  visual: {
    type: string;
    data: Record<string, unknown>;
    fact_refs: string[];
    alt_text: string;
  };
};

/** AI가 고정한 카드 스냅샷. reference와 card 버전이 같을 때만 화면에 표시한다. */
export type DictionaryCardEnvelope = {
  catalog_version: number;
  reference: {
    card_id: string;
    curriculum_session_id: string;
    schema_version: number;
    content_version: number;
    content_hash: string;
  };
  card: DictionaryCardPayload;
};

/** GET /v1/learners/{learner_id}/star-notes 의 서버 저장 별노트 한 건. */
export type StarNoteListItem = {
  note_id: string;
  skill_id: string;
  text: string;
  attribution: string;
  attribution_label: string;
  evidence: string;
  scene: string;
  scenario_id: string;
  task_id: string;
  created_at: string;
};

export type StarNoteListResponse = {
  star_notes: StarNoteListItem[];
  next_cursor?: string;
};

export type RetentionPolicy = "no_raw" | "30_days" | "90_days" | "permanent";

export type LearnerConsent = {
  id: number;
  display_name: string;
  research_code: string;
  analytics_id: string;
  conversation_storage_consent: boolean;
  retention_policy: RetentionPolicy;
  created_at: string;
};

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    /**
     * validation_failed(422) 일 때 서버가 준 필드별 사유.
     * 요청 본문은 snake_case 인데 여기 키는 camelCase 다(login_id → loginId).
     * 값은 영어 검증 메시지이므로 화면에는 그대로 쓰지 않는다.
     */
    readonly fields?: Record<string, string>,
    /**
     * 서버 오류(500 internal_error)에 BE가 붙이는 조회용 번호. 서버 로그의
     * `error_id=...` 와 같은 값이라 제보받은 번호로 원인을 찾는다. 내부 정보는 담기지 않는다.
     * 아이 화면에는 보여 주지 않는다.
     */
    readonly errorId?: string,
  ) {
    super(message);
  }
}

/** 교사 등 어른이 보는 화면에서 오류 문구 뒤에 붙인다. 번호가 없으면 문구를 그대로 둔다. */
export function withErrorId(message: string, error: unknown): string {
  return error instanceof ApiError && error.errorId ? `${message} (오류 번호: ${error.errorId})` : message;
}

function readToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function readEducatorToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(EDUCATOR_TOKEN_KEY);
}

export function storeSession(token: string, learner: LearnerProfile) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(LEARNER_KEY, JSON.stringify(learner));
}

export function readStoredLearner(): LearnerProfile | null {
  if (typeof window === "undefined") return null;
  try {
    // 새 mormi-* 키를 먼저 읽고, 없으면 기존 mormey-* 값을 한 번만 옮긴다.
    const current = localStorage.getItem(LEARNER_KEY);
    if (current) return JSON.parse(current) as LearnerProfile;
    const legacy = localStorage.getItem("mormey-learner");
    if (legacy) {
      localStorage.setItem(LEARNER_KEY, legacy);
      return JSON.parse(legacy) as LearnerProfile;
    }
  } catch { /* 손상된 값은 무시하고 온보딩부터 다시 */ }
  return null;
}

export function storeEducatorSession(token: string, educator: EducatorProfile) {
  localStorage.setItem(EDUCATOR_TOKEN_KEY, token);
  localStorage.setItem(EDUCATOR_KEY, JSON.stringify(educator));
}

export function readStoredEducator(): EducatorProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const value = localStorage.getItem(EDUCATOR_KEY);
    return value ? JSON.parse(value) as EducatorProfile : null;
  } catch { return null; }
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(LEARNER_KEY);
}

export function clearEducatorSession() {
  localStorage.removeItem(EDUCATOR_TOKEN_KEY);
  localStorage.removeItem(EDUCATOR_KEY);
}

/**
 * 토큰이 만료(30일)되거나 다른 기기에서 전체 로그아웃을 당하면 아무 요청에서나 401 이 난다.
 * 이 파일은 React 밖이라 화면을 직접 못 바꾸므로, 화면 되돌리기는 등록된 처리에 맡긴다.
 */
let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

/**
 * 인증이 필요한 요청에서만 부른다. 로그인·가입 실패의 401 은 입력값을 유지한 채
 * 그 화면에서 안내해야 하므로 여기로 오지 않는다(두 함수는 auth=false 로 호출한다).
 */
function handleUnauthorized(auth: "learner" | "educator") {
  if (auth === "educator") {
    clearEducatorSession();
    return;
  }
  clearSession();
  unauthorizedHandler?.();
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  auth: "learner" | "educator" | boolean = "learner",
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<T> {
  if (!apiEnabled) throw new ApiError(0, "api_disabled", "API base URL is not configured");

  const headers: Record<string, string> = { "content-type": "application/json" };
  const authScope = auth === true ? "learner" : auth;
  if (authScope) {
    const token = authScope === "educator" ? readEducatorToken() : readToken();
    if (!token) {
      // 저장된 토큰이 사라진 상태. 서버에 물어볼 것도 없이 로그인 화면으로 돌린다.
      handleUnauthorized(authScope);
      throw new ApiError(401, "unauthorized", "학습자 토큰이 없습니다.");
    }
    headers.authorization = `Bearer ${token}`;
  }

  const requestController = new AbortController();
  const abortFromCaller = () => requestController.abort(init.signal?.reason);
  if (init.signal?.aborted) abortFromCaller();
  else init.signal?.addEventListener("abort", abortFromCaller, { once: true });
  const timeoutId = window.setTimeout(() => requestController.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers,
      signal: requestController.signal,
    });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    if (requestController.signal.aborted) {
      throw new ApiError(504, "request_timeout", "모르미를 불러오는 데 시간이 걸리고 있어요. 다시 시도해 주세요.");
    }
    throw new ApiError(503, "network_error", "학습 서버에 연결하지 못했어요. 다시 시도해 주세요.");
  } finally {
    window.clearTimeout(timeoutId);
    init.signal?.removeEventListener("abort", abortFromCaller);
  }
  if (!response.ok) {
    let code = "http_error";
    let message = `요청이 실패했습니다 (${response.status})`;
    let fields: Record<string, string> | undefined;
    let errorId: string | undefined;
    try {
      const body = await response.json() as {
        code?: string;
        message?: string;
        fields?: Record<string, string>;
        error_id?: string;
        detail?: string | { code?: string; message?: string; fields?: Record<string, string> };
      };
      const detail = typeof body.detail === "object" && body.detail !== null ? body.detail : null;
      code = detail?.code || body.code || code;
      message = detail?.message || (typeof body.detail === "string" ? body.detail : null) || body.message || message;
      fields = detail?.fields || body.fields;
      errorId = typeof body.error_id === "string" ? body.error_id : undefined;
    } catch { /* 본문이 없을 수 있다 */ }
    if (response.status >= 500 && errorId) {
      // 호출부마다 로그 방식이 달라 번호가 빠지지 않도록 여기서 한 번 남긴다.
      // 쿼리 문자열에는 개인정보가 섞일 수 있어 경로만 쓴다(BE 로그와 같은 기준).
      console.error(`[mormi-api] 서버 오류 ${response.status} ${path.split("?")[0]} error_id=${errorId}`);
    }
    // 세션을 먼저 정리하되 예외는 그대로 올린다. 여기서 삼키면 호출부가 빈 응답을
    // 정상값으로 알고 계속 진행해 더 알기 어려운 오류로 번진다.
    if (authScope && response.status === 401) handleUnauthorized(authScope);
    throw new ApiError(response.status, code, message, fields, errorId);
  }
  if (response.status === 204) return undefined as T;
  return await response.json() as T;
}

export const api = {
  /**
   * 회원가입. research_code 는 연구 식별자로만 저장되고 인증에는 쓰이지 않는다.
   * 아이디 중복은 409 login_id_taken, 연구 코드 중복은 409 research_code_taken 이다.
   */
  signup(displayName: string, researchCode: string, loginId: string, password: string) {
    return apiRequest<AuthResponse>("/v1/auth/signup", {
      method: "POST",
      body: JSON.stringify({
        display_name: displayName,
        research_code: researchCode,
        login_id: loginId,
        password,
      }),
    }, false);
  },

  /**
   * 로그인. 아이디가 없을 때와 비밀번호가 틀릴 때의 401 응답이 완전히 같다.
   * 가입 여부를 떠볼 수 없게 서버가 일부러 구분하지 않으므로 화면도 한 문구로만 안내한다.
   */
  login(loginId: string, password: string) {
    return apiRequest<LoginResponse>("/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ login_id: loginId, password }),
    }, false);
  },

  /** 초대코드가 있으면 그 기관에 합류하고, 없으면 기관 이름으로 새 기관을 만든다. */
  educatorSignup(organization: { name: string } | { inviteCode: string }, displayName: string, position: "교사" | "연구자", loginId: string, password: string) {
    return apiRequest<EducatorAuthResponse>("/v1/auth/educators/signup", {
      method: "POST",
      body: JSON.stringify({
        ...("inviteCode" in organization
          ? { organization_invite_code: organization.inviteCode }
          : { organization_name: organization.name }),
        display_name: displayName,
        position,
        login_id: loginId,
        password,
      }),
    }, false);
  },

  /**
   * 이 기기의 토큰만 폐기한다. 다른 기기의 로그인은 그대로 살아 있다.
   *
   * 만료·폐기된 토큰으로 부르면 401 이 나는데, 호출부는 그걸 실패로 다루지 않고
   * 로컬 세션을 지워야 한다. 사용자가 기대하는 건 이 기기에서 빠져나가는 것이지
   * 서버 정리의 성공 여부가 아니다.
   */
  logout() {
    return apiRequest<void>("/v1/auth/logout", { method: "POST" });
  },

  /** 해당 학습자의 모든 기기 토큰을 폐기한다. */
  logoutAll() {
    return apiRequest<void>("/v1/auth/logout-all", { method: "POST" });
  },

  educatorLogout() {
    return apiRequest<void>("/v1/auth/logout", { method: "POST" }, "educator");
  },

  cohorts() {
    return apiRequest<Cohort[]>("/v1/cohorts", {}, "educator");
  },

  createCohort(name: string) {
    return apiRequest<Cohort>("/v1/cohorts", {
      method: "POST",
      body: JSON.stringify({ name }),
    }, "educator");
  },

  cohortLearners(cohortId: number) {
    return apiRequest<CohortLearner[]>(`/v1/cohorts/${cohortId}/learners`, {}, "educator");
  },

  issueResearchCodes(cohortId: number, codes: string[]) {
    return apiRequest<Array<{ code: string; learner_id?: number }>>(`/v1/cohorts/${cohortId}/research-codes`, {
      method: "POST",
      body: JSON.stringify({ codes }),
    }, "educator");
  },

  cohortReport(cohortId: number, options: { from?: string; to?: string } = {}) {
    const params = new URLSearchParams();
    if (options.from) params.set("from", options.from);
    if (options.to) params.set("to", options.to);
    const query = params.size ? `?${params.toString()}` : "";
    return apiRequest<CohortReport>(`/v1/cohorts/${cohortId}/reports${query}`, {}, "educator");
  },

  progress() {
    return apiRequest<ProgressSnapshot>("/v1/progress");
  },

  themes() {
    return apiRequest<ThemeView[]>("/v1/themes");
  },

  /** 완료된 세션이 하나도 없으면 서버가 404 를 준다. 화면은 이를 오류로 다루지 않는다. */
  reportSummary() {
    return apiRequest<ReportSummaryDto>("/v1/reports/summary");
  },

  reportHistory(limit = 8) {
    return apiRequest<ReportSummaryDto[]>(`/v1/reports/history?limit=${limit}`);
  },

  diagnosticReport(options: { weekStart?: string; signal?: AbortSignal } = {}) {
    const query = options.weekStart ? `?week_start=${encodeURIComponent(options.weekStart)}` : "";
    return apiRequest<DiagnosticReportDto>(`/v1/reports/diagnostic${query}`, { signal: options.signal });
  },

  diagnosticSpeechEvidence(domainId: string, options: { weekStart: string; signal?: AbortSignal }) {
    const params = new URLSearchParams({ domain_id: domainId, week_start: options.weekStart });
    return apiRequest<SpeechEvidenceDto>(
      `/v1/reports/diagnostic/speech-evidence?${params.toString()}`,
      { signal: options.signal },
    );
  },

  /** 새로고침 복구용. 시도 전체가 함께 온다. */
  getSession(sessionId: string) {
    return apiRequest<SessionView>(`/v1/learning-sessions/${sessionId}`);
  },

  dictionaryForLearningSession(sessionId: string, expectedContentVersion?: number) {
    const query = expectedContentVersion === undefined
      ? ""
      : `?expected_content_version=${encodeURIComponent(String(expectedContentVersion))}`;
    return apiRequest<DictionaryCardEnvelope>(`/v1/learning-sessions/${sessionId}/dictionary-card${query}`);
  },

  dictionaryForConversation(conversationId: string) {
    return apiRequest<DictionaryCardEnvelope>(`/v1/dialogue/conversations/${conversationId}/dictionary-card`);
  },

  /**
   * BE가 저장하고 활성 상태로 유지한 본인 별노트만 최신순으로 읽는다.
   * next_cursor는 서버가 준 값을 해석하거나 바꾸지 않고 다음 요청에 그대로 보낸다.
   */
  starNotes(learnerId: number, options: { limit?: number; cursor?: string; signal?: AbortSignal } = {}) {
    const params = new URLSearchParams({ limit: String(options.limit ?? 20) });
    if (options.cursor) params.set("cursor", options.cursor);
    return apiRequest<StarNoteListResponse>(
      `/v1/learners/${learnerId}/star-notes?${params.toString()}`,
      { signal: options.signal },
    );
  },

  getCafeVisit(visitId: string) {
    return apiRequest<CafeVisitView>(`/v1/cafe-visits/${visitId}`);
  },

  /** 본인만 조회할 수 있다. 동의 현황을 읽는 데 쓴다. */
  getLearner(learnerId: number) {
    return apiRequest<LearnerConsent>(`/v1/learners/${learnerId}`);
  },

  updateConversationConsent(consent: boolean, retentionPolicy: RetentionPolicy) {
    return apiRequest<LearnerConsent>("/v1/learners/me/conversation-consent", {
      method: "PATCH",
      body: JSON.stringify({ conversation_storage_consent: consent, retention_policy: retentionPolicy }),
    });
  },

  startSession(curriculumSessionId: string, variantSeed: number) {
    return apiRequest<{ learning_session_id: string; variant_seed: number }>("/v1/learning-sessions", {
      method: "POST",
      body: JSON.stringify({ curriculum_session_id: curriculumSessionId, variant_seed: variantSeed }),
    });
  },

  /**
   * 정답·오답 모두 보낸다. attemptNo 는 세션 안에서 1부터 단조 증가해야 하며,
   * 같은 번호를 다시 보내면 서버가 중복으로 처리해 보상을 두 번 주지 않는다.
   */
  recordAttempt(sessionId: string, body: {
    activity: "drill" | "teach" | "transfer";
    attempt_no: number;
    item_id: string;
    question_index: number;
    is_correct: boolean;
    elapsed_ms?: number;
    answer_meta?: Record<string, unknown>;
  }) {
    return apiRequest<AttemptResult>(`/v1/learning-sessions/${sessionId}/attempts`, {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  completeSession(sessionId: string, body: {
    conversation_id?: string;
    transfer_solved: boolean;
    timed_out: boolean;
    scaffold_level?: number | null;
    elapsed_seconds?: number;
  }) {
    return apiRequest<CompleteResult>(`/v1/learning-sessions/${sessionId}/complete`, {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  /**
   * 진행 중 방문이 있으면 서버가 그것을 그대로 돌려준다(새로 만들지 않는다).
   * 응답은 조회와 같은 CafeVisitView 라 시도 이력까지 함께 온다.
   */
  startCafeVisit() {
    return apiRequest<CafeVisitView>("/v1/cafe-visits", { method: "POST" });
  },

  /**
   * 줄 서기. 좌우 인원이 매번 달라지므로 문제를 함께 보내고 정오는 서버가 판정한다.
   * chosenCount 는 아이가 답한 "더 짧은 줄의 인원수"다.
   */
  cafeQueue(visitId: string, body: {
    left_count: number;
    right_count: number;
    chosen_count: number;
    counting_answer?: string;
    scaffold_used: boolean;
    attempt_no: number;
    elapsed_ms?: number;
  }) {
    return apiRequest<StageResult>(`/v1/cafe-visits/${visitId}/queue`, {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  /** 메뉴 고르기. 예산도 방문마다 달라지므로 함께 보낸다. 초과 주문도 오답으로 기록된다. */
  cafeMenu(visitId: string, menuIds: string[], budget: number, attemptNo: number, elapsedMs?: number) {
    return apiRequest<StageResult>(`/v1/cafe-visits/${visitId}/menu`, {
      method: "POST",
      body: JSON.stringify({ menu_ids: menuIds, budget, attempt_no: attemptNo, elapsed_ms: elapsedMs }),
    });
  },

  /** 메뉴값 계산. 이 단계의 두 메뉴는 메뉴 고르기와 별개로 다시 뽑히므로 함께 보낸다. */
  cafePayment(visitId: string, menuIds: string[], answerAmount: number, attemptNo: number, elapsedMs?: number) {
    return apiRequest<StageResult>(`/v1/cafe-visits/${visitId}/payments`, {
      method: "POST",
      body: JSON.stringify({ menu_ids: menuIds, answer_amount: answerAmount, attempt_no: attemptNo, elapsed_ms: elapsedMs }),
    });
  },

  /** 거스름돈. 기대값은 서버가 10,000원 − menuId 가격으로 계산한다. */
  cafeChange(visitId: string, menuId: string, counts: Record<number, number>, attemptNo: number, elapsedMs?: number) {
    return apiRequest<StageResult>(`/v1/cafe-visits/${visitId}/change`, {
      method: "POST",
      body: JSON.stringify({ menu_id: menuId, counts, attempt_no: attemptNo, elapsed_ms: elapsedMs }),
    });
  },

  cafeComplete(visitId: string) {
    return apiRequest<CafeVisitState>(`/v1/cafe-visits/${visitId}/complete`, { method: "POST" });
  },

  /** 진행 중인 놀이동산 방문을 이어 받고, 없으면 서버에서 새 방문을 시작한다. */
  startAmusementParkVisit() {
    return apiRequest<AmusementParkVisitView>("/v1/amusement-park-visits", { method: "POST" });
  },

  /** 스테이지 제출 뒤 서버가 확정한 최신 잠금·완료 상태를 다시 읽는다. */
  getAmusementParkVisit(visitId: string) {
    return apiRequest<AmusementParkVisitView>(`/v1/amusement-park-visits/${visitId}`);
  },

  completeAmusementParkVisit(visitId: string) {
    return apiRequest<AmusementParkVisitView>(`/v1/amusement-park-visits/${visitId}/complete`, { method: "POST" });
  },
};

/**
 * 화면을 멈추지 않는 전송. 실패해도 아이의 진행은 계속되고 오류만 콘솔에 남는다.
 * 대화 턴처럼 다음 화면이 응답에 의존하는 호출에는 쓰지 않는다.
 */
export function fireAndForget<T>(work: () => Promise<T>, label: string): void {
  if (!apiEnabled) return;
  void work().catch((error: unknown) => {
    console.warn(`[mormi-api] ${label} 실패`, error instanceof Error ? error.message : error);
  });
}
