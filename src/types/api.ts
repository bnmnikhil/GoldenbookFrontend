/**
 * API types — mirror the backend contract exactly (Spring Boot, same origin, /api).
 * Do not add fields the backend does not send.
 */

export interface Me {
  email: string;
  name: string;
  picture: string;
}

export type BrokerCapability = "POSITIONS" | "HOLDINGS" | "MARGINS" | "INSTRUMENTS";
export type BrokerAvailability = "HIDDEN" | "INTERNAL" | "STAGING" | "AVAILABLE";
export type BrokerAuthType = "REDIRECT_CALLBACK" | "ACCESS_TOKEN";

export interface CredentialField {
  key: string;
  label: string;
  secret: boolean;
  required: boolean;
}

/** How to get one broker's key and secret (N14). The redirect URL is never inside the steps. */
export interface SetupGuide {
  /** Costs, waits and prerequisites, shown before the steps. May be empty. */
  notes: string[];
  steps: string[];
}

/** Backend-owned product metadata; contains no user credentials or sessions. */
export interface BrokerDefinition {
  id: string;
  displayName: string;
  developerConsoleUrl: string;
  authType: BrokerAuthType;
  credentialFields: CredentialField[];
  capabilities: BrokerCapability[];
  availability: BrokerAvailability;
  /**
   * Optional only so a frontend served against an older backend shows no guide
   * instead of crashing; the backend always sends both.
   */
  setup?: SetupGuide;
  /** The URL to register at the broker, for this deployment's host. */
  redirectUrl?: string;
}

/** One linked broker account. Keyed by connectionId, like every other contract. */
export interface BrokerConnection {
  connectionId: string;
  brokerId: string;
  /**
   * What to call this account: the broker's own client code where it gives one
   * ("ZR4821"), otherwise the connectionId's label segment ("default").
   * Never blank — the backend normalises it on BrokerSession.
   */
  accountLabel: string;
  /**
   * Which of the user's registrations at this broker authorised this login —
   * matches `BrokerCredential.label`, and is the join between the two. A
   * different axis from `accountLabel`: one registration (a developer app) can
   * authorise several accounts. Never blank; "default" where the user never
   * named one.
   */
  credentialLabel: string;
  connected: boolean;
}

/**
 * Two arrays, answering two questions.
 *
 * `connections` is what this user has linked, one row per account — so two
 * accounts at the same broker are two rows, which the old broker-keyed
 * `{id, connected}` shape could not express.
 *
 * `brokers` is what the Connect buttons are built from: a broker with no
 * connection has no row in the first array.
 *
 * As of 3d it means "brokers this user has stored credentials for", not "every
 * broker in the build". An empty array is the new-user state and means send them
 * to Settings — a Connect button for a broker whose API key they have not
 * supplied could only ever fail.
 */
export interface SessionStatus {
  brokers: string[];
  connections: BrokerConnection[];
}

/** Whether a result covers the company alone or with its subsidiaries. */
export type Basis = "consolidated" | "standalone";

/**
 * One quarter and basis of a company's results (GET /api/research/stocks/{symbol}).
 * Amounts are whole rupees, per-share figures rupees per share. **A null is "the filing did not
 * state it", never zero.**
 */
export interface QuarterResult {
  basis: Basis;
  periodStart: string;
  periodEnd: string;
  audited: boolean;
  approvedOn: string | null;
  /** The filing's own unit: "lakhs", "crores", "actual". */
  reportedIn?: string | null;
  revenue: number;
  otherIncome: number | null;
  totalIncome: number | null;
  financeCosts: number | null;
  depreciation: number | null;
  totalExpenses: number | null;
  /** One-offs before tax, as filed. */
  exceptionalItems?: number | null;
  profitBeforeTax: number | null;
  tax: number | null;
  /** Net profit from discontinued operations, already inside `netProfit`. */
  profitDiscontinued?: number | null;
  netProfit: number;
  /** Consolidated only: the parent's share, which EPS is based on. */
  netProfitOwners?: number | null;
  paidUpEquity: number | null;
  faceValue: number | null;
  epsBasic: number | null;
  epsDiluted: number | null;
  /** The NSE address of the filing these figures were read from. */
  filing: string | null;
  /**
   * An NBFC quarter's Division III lines. Null for a general company, and for an NBFC quarter filed
   * on the general schema (PFC's Jun 2023 and Mar 2024): its lines were not stated.
   */
  nbfc?: NbfcLines | null;
}

/**
 * Which statement a company files (`company.statement_format`): what decides which lines and ratios
 * mean anything. For an NBFC interest is its cost of sales, so it has no operating margin.
 */
export type StatementFormat = "general" | "nbfc";

/** Rupees; null = not in the filing. `impairment` is credit losses, negative for a write-back. */
export interface NbfcLines {
  interestIncome: number | null;
  dividendIncome: number | null;
  feesAndCommissionIncome: number | null;
  fairValueGain: number | null;
  feesAndCommissionExpense: number | null;
  fairValueLoss: number | null;
  impairment: number | null;
}

/** One filing's fate in an import (owner only, POST /api/admin/fundamentals/import or /upload). */
export interface FilingImportResult {
  source: string;
  outcome: "PARSED" | "OLDER_THAN_STORED" | "ALREADY_STORED" | "FAILED";
  periodEnd: string | null;
  basis: "CONSOLIDATED" | "STANDALONE" | null;
  /** Why it failed; null otherwise. */
  detail: string | null;
}

export interface FilingImportReport {
  symbol: string;
  filings: FilingImportResult[];
  withoutFile: number;
  ignored: number;
}

/** One daily price file's fate in a price load (owner only, POST /api/admin/prices/load). */
export interface PriceDayResult {
  fileDate: string;
  outcome: "LOADED" | "ALREADY_LOADED" | "NOT_PUBLISHED" | "FAILED";
  /** The trading date printed inside the file; a holiday's file carries the previous day. */
  tradeDate: string | null;
  rows: number | null;
  detail: string | null;
}

/** What the daily price job last did (owner only, GET /api/admin/prices/status). */
export interface PriceDailyRun {
  at: string;
  from: string | null;
  to: string | null;
  loaded: number;
  notPublished: number;
  failed: number;
  note: string | null;
  error: string | null;
}

/** One basis of a company in the gap report. Dates are quarter ends, oldest first. */
export interface BasisGaps {
  basis: "consolidated" | "standalone";
  first: string;
  last: string;
  stored: number;
  /** Quarters between the first and last stored with no result. */
  missing: string[];
  /** Quarters after the last stored whose results deadline has passed. */
  overdue: string[];
  complete: boolean;
}

export interface CompanyGaps {
  symbol: string;
  name: string;
  first: string;
  last: string;
  /** History begins after NSE's archive does (renamed, newly listed, or a changed financial year). */
  startsLate: boolean;
  bases: BasisGaps[];
  complete: boolean;
}

/** GET /api/admin/research/gaps. Owner only: anyone else gets a 404. Incomplete companies first. */
export interface GapReport {
  asOf: string;
  /** The newest quarter every company should have by `asOf`. */
  latestDue: string;
  complete: number;
  incomplete: number;
  companies: CompanyGaps[];
}

export interface PriceStatus {
  /** The newest daily file stored (the date in its name); null before the first load. */
  lastFileDate: string | null;
  dailyJob: "on" | "off";
  /** Null until the job has run since the server last started. */
  lastRun: PriceDailyRun | null;
}

export interface PriceLoadReport {
  from: string;
  to: string;
  days: PriceDayResult[];
}

/**
 * The latest stored daily close and the range over the 365 days up to it, from NSE's daily price
 * files (AN-22). Raw prices: not adjusted for splits or bonuses.
 */
export interface PriceSummary {
  lastDate: string;
  lastClose: number;
  high52w: number;
  low52w: number;
  /** The earliest loaded trading day inside the window. */
  since: string;
  /** Trading days loaded inside the window; about 250 when it is complete. */
  days: number;
}

/**
 * A stock's stored results. 404 `{error: "STOCK_NOT_LOADED"}` when nothing is loaded for it; a
 * bare 404 when the caller is outside the page's audience (GB_RESEARCH_AUDIENCE).
 */
export interface StockFundamentals {
  symbol: string;
  name: string | null;
  isin: string | null;
  /** Absent from a backend older than V16: read as general. */
  statementFormat?: StatementFormat;
  source: string;
  /** When the newest of these figures was imported. */
  generatedAt: string | null;
  quarters: QuarterResult[];
  /** Null when no daily prices are loaded for the stock. */
  price?: PriceSummary | null;
}

/** One trading day from NSE's daily file (GET /api/research/stocks/{symbol}/prices). Rupees; shares. */
export interface DailyPrice {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  prevClose: number | null;
  volume: number | null;
  /** Shares taken as delivery; null when the file printed none. */
  deliveryQty: number | null;
  deliveryPct: number | null;
}

/** A year of daily prices up to the latest stored day, oldest first. */
export interface StockPrices {
  symbol: string;
  /** False: prices are as traded, not adjusted for splits or bonuses (until AN-23). */
  adjusted: boolean;
  days: DailyPrice[];
}

/**
 * One loaded company on the Research search page (GET /api/research/stocks). Figures are the
 * backend's `stock_metric` on the basis of the latest quarter; null when the inputs were
 * incomplete (fewer than four or eight consecutive quarters), never zero. Amounts are rupees.
 */
export interface StockListing {
  symbol: string;
  name: string;
  /** Absent from a backend older than V16: read as general. */
  statementFormat?: StatementFormat;
  basis: Basis;
  /** Period end of the latest quarter loaded. */
  latestQuarter: string;
  quarters: number;
  ttmRevenue: number | null;
  ttmNetProfit: number | null;
  ttmEps: number | null;
  ttmRevenueGrowthPct: number | null;
  ttmProfitGrowthPct: number | null;
  /** Latest quarter. Always null for an NBFC: interest is its main cost, so the figure would mislead. */
  operatingMarginPct: number | null;
  /** The latest stored daily close; all three null when no prices are loaded. */
  priceDate: string | null;
  close: number | null;
  prevClose: number | null;
}

/**
 * One underlying's spot for the header ticker (GET /api/market-data/spot).
 *
 * `price` is null when none of the user's brokers could quote it. `change` and
 * `changePercent` are today's move and are null when the source does not report
 * one (Alice Blue's chain spot), which is not the same as a flat day.
 * `source` is a broker id, or "shared" for the shared feed.
 */
export interface SpotQuote {
  underlying: string;
  price: number | null;
  change: number | null;
  changePercent: number | null;
  source: string | null;
}

/**
 * One broker's credential state on the settings screen.
 *
 * There is deliberately no secret field, in any form. The backend never returns
 * one — not even masked, since a masked value would imply the real one is
 * retrievable, and it is not. `configured` is what the UI renders instead.
 */
export interface BrokerCredential {
  brokerId: string;
  /**
   * The user's name for this registration at this broker — *not* an account
   * label. A credential is a developer app; a connection is a login that app
   * authorised, and one registration can produce several connections.
   */
  label: string;
  /** The key itself, so the user can confirm they pasted the right one. Null when unconfigured. */
  apiKey: string | null;
  /**
   * The optional second identifier some brokers need before login (Dhan's client id).
   * An identifier like the key, shown back in the clear; never a secret. Null or absent
   * for brokers that do not take one.
   */
  clientId?: string | null;
  configured: boolean;
}

/** Write-only: the secret goes up and is never read back. */
export interface BrokerCredentialInput {
  apiKey: string;
  apiSecret: string;
  /** Only for a broker whose catalogue declares a `clientId` field; omitted otherwise. */
  clientId?: string;
}
export interface LoginUrl {
  url: string;
}

/**
 * One broker failed while others succeeded.
 *
 * SESSION_EXPIRED -> that broker's token is dead, the user must reconnect it.
 * CALL_FAILED     -> transient (network, 5xx, rate limit). Do NOT tell the user
 *                    to reconnect; a retry may simply work.
 */
export type BrokerWarningCode =
  | "SESSION_EXPIRED"
  | "CALL_FAILED"
  | "UNSUPPORTED_CAPABILITY";

export interface BrokerWarning {
  brokerId: string;
  connectionId: string;
  code: BrokerWarningCode;
  message: string;
}

export type Freshness = "LIVE" | "SNAPSHOT" | "STALE" | "NONE";

/**
 * Envelope returned by every multi-broker read endpoint.
 *
 * Partial success is the normal case and arrives as HTTP 200: if Kite responds
 * and Alice Blue's token is dead, `items` holds Kite's rows and `warnings` has
 * one entry for Alice Blue. A non-2xx means the whole request failed.
 */
export interface BrokerAggregate<T> {
  items: T[];
  warnings: BrokerWarning[];
  asOf?: string | null;
  freshness?: Freshness;
  refreshing?: boolean;
}

/** Fields the backend fan-out stamps onto every aggregated row. */
export interface BrokerSourced {
  broker: string;
  connectionId: string;
}

export interface Position extends BrokerSourced {
  symbol: string;
  /**
   * Canonical code — BANKNIFTY, ITC, MM. Resolved server-side from the broker's
   * contract master.
   *
   * Null for equity positions, and for any symbol the contract master doesn't
   * know. The UI groups on this, so it must tolerate null rather than assume it.
   *
   * **Group on this; never render it.** It is punctuation-stripped so that three
   * brokers' spellings collapse to one key, which means Mahindra reads `MM`.
   * Render `underlyingLabel`.
   */
  underlying: string | null;
  /**
   * The same underlying spelled for a human — `M&M`, `BANKNIFTY`.
   *
   * Null exactly when `underlying` is null; otherwise always present, falling
   * back to the canonical code, so the UI never has to choose between them.
   */
  underlyingLabel: string | null;
  /**
   * The option right — CE, PE, FUT or EQ — resolved server-side from the same
   * contract master as `underlying`, and null exactly when that lookup missed.
   *
   * Deriving it here would mean regex-parsing `HDFCBANK25AUG26P730` in the
   * browser, which is what the note on `underlying` above rules out. Null means
   * "we could not tell", never "not an option": a null must fall into its own
   * bucket rather than being folded in with the calls.
   */
  instrumentType: InstrumentType | null;
  /**
   * Strike, expiry and lot size, from the same contract master lookup as
   * `underlying` and `instrumentType` — null exactly when that lookup missed.
   *
   * Here because anything reasoning about a position as a **structure** rather
   * than as a mark needs them: splitting a premium into intrinsic and extrinsic
   * needs the strike, and locating a group on its own payoff curve needs the
   * strike of every leg. The alternative was parsing the vendor symbol in the
   * browser, which the note on `underlying` above rules out.
   *
   * One nullable object rather than three nullable fields, so the question
   * "did the contract master resolve this row?" is asked once.
   */
  contract: PositionContract | null;
  /**
   * The row's live-price identity, e.g. `NIFTY|2026-11-25|23000|CE`: what a price
   * stream subscribes by and what a tick is matched to a row by. The same
   * contract at two brokers has the same key. Null for equity and for a row the
   * contract master did not resolve; those keep their polled price. Opaque here:
   * compare it, never parse it.
   */
  quoteKey: string | null;
  product: string;
  qty: number;
  avgPrice: number;
  ltp: number;
  /**
   * False when nothing could quote this row — **not** the same as it being
   * worth zero.
   *
   * Paytm prices its positions from a separate market-data call that can come
   * back empty, leaving `ltp` at 0. Any figure derived from the mark — market
   * value, premium left — must render a dash rather than ₹0 when this is false,
   * on the same rule as an unavailable margin basis: a zero is a claim, and
   * printing one nobody measured is worse than printing nothing.
   */
  priceKnown: boolean;
  /** Lifetime, since entry, in rupees. */
  pnl: number;
  /**
   * The realised half of `pnl`, booked on quantity no longer open — and already
   * included in it.
   *
   * `qty × (ltp − avgPrice)` is the *unrealised* half only, so anything pairing
   * a mark against an entry basis — premium left beside premium at entry —
   * differs from `pnl` by exactly this. It is 0 across every live book captured
   * so far, which is why treating the pair as the lifetime P&L has held.
   */
  realisedPnl: number;
  /** Today's movement, in rupees — not a per-unit price delta. */
  dayChange: number;
}

/** What the broker's contract master knows about an instrument beyond its name. */
export interface PositionContract {
  /** 0 for futures and equity, matching the server's InstrumentKey. */
  strike: number;
  /** ISO date. Null for equity. */
  expiry: string | null;
  lotSize: number;
}

export interface Holding extends BrokerSourced {
  symbol: string;
  /** The whole holding, pledged shares included. currentValue and pnl use this. */
  qty: number;
  /** How much of `qty` is pledged as collateral. A breakdown, never an addition. */
  pledgedQty: number;
  avgCost: number;
  ltp: number;
  currentValue: number;
  pnl: number;
  pnlPct: number;
  /** Canonical underlying, the same code the builder and payoff use (MM for M&M). */
  underlying: string;
}

/** One row per connected broker. The frontend sums these for headline figures. */
export interface Margins extends BrokerSourced {
  available: number;
  used: number;
  total: number;
  cash: number;
  collateral: number;
}

/**
 * Error body when the whole request failed, from ApiExceptionHandler.
 *
 * Only the single-connection endpoints (payoff) can produce this — the
 * aggregate endpoints report per-broker failures as 200 + warnings.
 *
 * BROKER_SESSION_EXPIRED      -> 409, reconnect this broker
 * BROKER_NOT_CONNECTED        -> 409, connect it for the first time
 * BROKER_CALL_FAILED          -> 502, upstream problem, retry may work
 * BROKER_NOT_CONFIGURED       -> 409, no credentials stored: go to Settings
 * BROKER_CREDENTIAL_UNREADABLE-> 409, stored secret will not decrypt, re-enter it
 * BROKER_CAPABILITY_UNSUPPORTED-> 422, the connected broker does not expose this read
 *
 * The last two arrived with 3d. Both are 409 rather than 404 for the same reason
 * as the first two: the request cannot proceed in the current state, and the fix
 * is an action the user takes — the difference is only which screen it happens on.
 */
export type BrokerErrorCode =
  | "BROKER_SESSION_EXPIRED"
  | "BROKER_NOT_CONNECTED"
  | "BROKER_CALL_FAILED"
  | "BROKER_NOT_CONFIGURED"
  | "BROKER_CREDENTIAL_UNREADABLE"
  | "BROKER_CAPABILITY_UNSUPPORTED";

export interface BrokerErrorBody {
  error: BrokerErrorCode;
  /** Null when the failure happened before a broker was resolved. */
  brokerId: string | null;
  message: string;
}

export interface PayoffLeg {
  legId: string;
  symbol: string;
  underlying: string;
  exchange: string;
  strike: number;
  /** Backend InstrumentType includes FUT, so a futures position is representable. */
  type: "CE" | "PE" | "FUT" | "EQ";
  qty: number;
  avgPrice: number;
  expiry: string | null;
  lotSize: number | null;
  origin: "EXISTING_POSITION" | "EXISTING_HOLDING";
  currentMark: number | null;
  currentMarkKnown: boolean;
}

export interface PayoffPoint {
  spot: number;
  pnl: number;
}

export interface Payoff {
  points: PayoffPoint[];
  breakevens: number[];
  maxProfit: number;
  maxLoss: number;
  unboundedProfit: boolean;
  unboundedLoss: boolean;
}

/**
 * One selectable curve.
 *
 * Curves are per (connection, underlying) and are deliberately not merged
 * across brokers — a spread only earns margin benefit inside one account, so a
 * combined curve would describe no real position. The same underlying held at
 * two brokers therefore appears twice, distinguished by broker.
 */
export interface CurveRef {
  connectionId: string;
  brokerId: string;
  /** Human-readable account/client label for account-specific imports. */
  accountLabel: string;
  /** Canonical code. This is what `/api/payoff/{underlying}` expects. */
  underlying: string;
  /** Display spelling. Show this on the selector button; never send it. */
  underlyingLabel: string;
}

export interface PayoffResponse {
  isIndex: boolean;
  holding: { availableQty: number; avgCost: number; includedQty: number; warning: string | null };
  underlying: string;
  brokerId: string;
  connectionId: string;
  spot: number;
  /**
   * Broker id of the caller's own connection that quoted `spot` ("paytm",
   * "aliceblue"), "shared" when GoldenBook's shared feed answered, or null when
   * nothing could (then `spot` is 0). Never another user's session (L18).
   */
  spotSource: string | null;
  legs: PayoffLeg[];
  payoff: Payoff;
  expiries: string[];
  /** With several expiries, the first: the date the payoff is valued at. Null for one expiry, or when it cannot be valued there. */
  valuedAt?: string | null;
  retrievedAt: string;
  complete: boolean;
  warnings: string[];
}

export interface UnderlyingSearchItem {
  code: string;
  symbol: string;
  name: string;
  exchange: string;
  isIndex: boolean;
  hasOptions: boolean | null;
  aliases: string[];
}

export interface UnderlyingSearchResponse {
  items: UnderlyingSearchItem[];
  nextCursor: string | null;
  version: string;
  asOf: string | null;
  warnings: string[];
}

export interface OptionSource {
  connectionId: string;
  brokerId: string;
  accountLabel: string;
  available: boolean;
  policyRestricted: boolean;
  message: string | null;
}

export interface OptionSourcesResponse {
  underlying: string;
  exchange: string;
  sources: OptionSource[];
}

export interface OptionExpiriesResponse {
  underlying: string;
  exchange: string;
  sourceConnectionId: string;
  expiries: string[];
  status: "AVAILABLE" | "UNAVAILABLE";
}

export interface OptionContract {
  key: InstrumentKey;
  exchange: string;
  lotSize: number;
  tickSize: number | null;
  sourceSymbol: string;
}

export interface OptionContractsResponse {
  underlying: string;
  expiry: string;
  sourceConnectionId: string;
  contracts: OptionContract[];
  status: "AVAILABLE" | "UNAVAILABLE";
}

export interface PriceObservation {
  value: number | null;
  priceKnown: boolean;
  fetchedAt: string;
  quotedAt: string | null;
  sourceConnectionId: string;
  status: "AVAILABLE" | "STALE" | "UNAVAILABLE";
  openInterest?: number | null;
}

export interface OptionChainRow {
  strike: number;
  lotSize: number | null;
  tickSize: number | null;
  metadataConflict: boolean;
  call: PriceObservation;
  put: PriceObservation;
  callSymbol: string | null;
  putSymbol: string | null;
}

export interface OptionChainResponse {
  underlying: string;
  expiry: string;
  exchange: string;
  sourceConnectionId: string;
  sourceBrokerId: string;
  sourceLabel: string;
  spot: number | null;
  fetchedAt: string;
  quotedAt: string | null;
  availability: "AVAILABLE" | "STALE";
  rows: OptionChainRow[];
  warnings: string[];
}

/** One live future, priced by the same source as the option chain. */
export interface FutureRow {
  expiry: string;
  tradingSymbol: string;
  lotSize: number;
  price: PriceObservation;
}

export interface FuturesResponse {
  underlying: string;
  exchange: string;
  sourceConnectionId: string;
  spot: number | null;
  rows: FutureRow[];
  warnings: string[];
}

export type ScenarioPriceBasis = "POSITION_AVERAGE" | "QUOTE_SNAPSHOT" | "MANUAL";
export type ScenarioOrigin = "EXISTING_POSITION" | "EXISTING_HOLDING" | "DRAFT_TRADE";

export interface ScenarioLeg {
  id: string;
  contract: InstrumentKey;
  exchange: string;
  lotSize: number | null;
  qty: number;
  entryPrice: number | null;
  priceBasis: ScenarioPriceBasis;
  entryQuote: PriceObservation | null;
  currentMark: PriceObservation | null;
  origin: ScenarioOrigin;
  enabled: boolean;
  closesLegId?: string | null;
}

export interface PayoffComparisonRequest {
  revision: number;
  context: {
    underlying: string;
    exchange: string;
    positionConnectionId: string | null;
    baselineImportedAt: string | null;
    baselineComplete: boolean;
  };
  spot: number | null;
  baselineLegs: ScenarioLeg[];
  draftTradeLegs: ScenarioLeg[];
}

export interface PayoffComparisonResponse {
  revision: number;
  spot: number | null;
  expiries: string[];
  /** With several expiries, the first: the date both curves are valued at. Null otherwise. */
  valuedAt?: string | null;
  assumptions: string[];
  baseline: Payoff;
  combined: Payoff;
  adjustmentCashflow: number;
  margin: {
    status: "AVAILABLE" | "UNAVAILABLE_SPOT" | "UNAVAILABLE_MARKS" | "UNSUPPORTED_HOLDINGS";
    baseline: { initialMargin: number; withBenefitMargin: number; hedgeBenefit: number } | null;
    combined: { initialMargin: number; withBenefitMargin: number; hedgeBenefit: number } | null;
  };
  warnings: string[];
}

export interface SimulatedLeg {
  underlying: string;
  expiry: string;
  strike: number;
  type: "CE" | "PE" | "FUT" | "EQ";
  qty: number;
  price: number;
}

export interface StrategySimulationRequest {
  underlying?: string;
  spot?: number;
  legs: SimulatedLeg[];
}

export interface LegBreakdown {
  underlying: string;
  expiry: string;
  strike: number;
  type: "CE" | "PE" | "FUT" | "EQ";
  qty: number;
  price: number;
  standaloneMargin: number;
  hedgedMargin: number;
  hedgeBenefit: number;
  span: number;
  exposure: number;
  premium: number;
}

export interface StrategyMetrics {
  netPremium: number;
  riskRewardRatio: string;
  minStrike: number;
  maxStrike: number;
  totalLots: number;
  totalFundsRequired: number;
}

export interface StrategySimulationResponse {
  isIndex: boolean;
  underlying: string;
  spot: number;
  payoff: Payoff;
  margin: {
    initialMargin: number;
    withBenefitMargin: number;
    hedgeBenefit: number;
    legs: LegBreakdown[];
  };
  metrics: StrategyMetrics;
  legs: LegBreakdown[];
}

export interface UnderlyingConfig {
  code: string;
  label: string;
  isIndex: boolean;
  lotSize: number;
  strikeStep: number;
  defaultSpot: number;
}

export interface TemplateSummary {
  id: string;
  label: string;
  sentiment: string;
  description: string;
  legs: Array<{ strikeOffset: number; type: "CE" | "PE"; quantityLots: number }>;
}

export interface StrategyMetadata {
  underlyings: UnderlyingConfig[];
  templates: TemplateSummary[];
  expiries: string[];
}

/**
 * One slice of the book.
 *
 * An array rather than a `Record<string, number>`, mirroring the backend. A map
 * lost `label`, so a punctuation-stripped "MM" was all the UI could print for
 * M&M; and a map has no order, so the bars reshuffled between polls. These
 * arrive sorted by `percent`, descending — render them in the order given.
 */
export interface Concentration {
  /** Canonical grouping key, or "UNKNOWN". Never print this. */
  code: string;
  /** Vendor spelling. Print this. */
  label: string;
  marketValue: number;
  /** Share of gross market value, 0-100. */
  percent: number;
}

/**
 * Portfolio size and where it is concentrated.
 *
 * `marketValue`, NOT "exposure". These are `qty x ltp` summed, which for an
 * option is the premium value — what closing would cost or yield — and is not
 * the risk. A short call and a long put with the same market value differ
 * enormously: the put's is exactly its max loss, the call's is unbounded.
 */
export interface ExposureReport {
  /** Signed. Longs and shorts cancel. */
  netMarketValue: number;
  /** Sum of absolute values. The size of the book. */
  grossMarketValue: number;
  concentrationByUnderlying: Concentration[];
  /** Keyed on the option right (CE/PE/FUT/EQ), not on product (NRML/MIS). */
  concentrationByInstrumentType: Concentration[];
}

export type InstrumentType = 'CE' | 'PE' | 'FUT' | 'EQ';

/**
 * Structural identity of a contract.
 *
 * The backend record also serialises five `isXxx()` helpers (`call`, `equity`,
 * `future`, `option`, `put`) that are deliberately not declared here — see
 * RiskSummaryJsonTest, which pins the full wire shape. Derive from `type`.
 */
export interface InstrumentKey {
  underlying: string;
  /** null for cash and equity. */
  expiry: string | null;
  /** 0 for futures and cash. */
  strike: number;
  type: InstrumentType;
}

/**
 * How bad the worst case is — and whether we can say.
 *
 * UNBOUNDED and UNKNOWN are different facts and must render differently.
 * "This can lose without limit" is a finding; "we could not work out what this
 * can lose" is a gap. Collapsing both into a blank cell lets an unresolved
 * Alice Blue row read as safe.
 */
export type LossBound = 'BOUNDED' | 'UNBOUNDED' | 'UNKNOWN';

/**
 * Where a per-contract margin figure came from — and it always has to be shown,
 * because margin is non-additive. A hedged book consumes far less than its legs
 * separately, so there is no single true per-contract number, and a figure with
 * no stated method is a figure that cannot be checked.
 *
 * BROKER_MODEL — the broker's own margin calculator answered.
 * ESTIMATED    — our bottom-up engine: exchange SPAN scanned across the expiry
 *                group and divided among its legs, plus exposure per leg. Does
 *                not total to the account's bill; measured 8.6% over on a real
 *                Zerodha account, 15 Aug 2026.
 * UNAVAILABLE  — nothing to compute from. Not a zero charge.
 */
export type MarginBasis = 'BROKER_MODEL' | 'ESTIMATED' | 'UNAVAILABLE';

/** One product bucket within an account — Kite holds NRML and MIS separately. */
export interface ProductLeg {
  product: string;
  qty: number;
  avgPrice: number;
}

/**
 * Everything held in one contract, in one account.
 *
 * Netted across the broker's own product buckets, never across connections: a
 * spread only earns margin benefit inside one account, and a figure spanning
 * two brokers is one neither could confirm. Rows arrive sorted by absolute
 * market value, descending.
 */
export interface InstrumentRiskRow {
  connectionId: string;
  brokerId: string;
  symbol: string;
  /** null when the contract master could not resolve the symbol. */
  key: InstrumentKey | null;
  underlying: string | null;
  underlyingLabel: string | null;
  /** Signed. Negative is short. */
  netQty: number;
  /** Sum of absolute quantities. Exceeds |netQty| only when held both ways. */
  grossQty: number;
  avgEntry: number;
  ltp: number;
  marketValue: number;
  lossBound: LossBound;
  /** Positive magnitude. Null unless `lossBound === 'BOUNDED'`. */
  maxLoss: number | null;
  pnl: number;
  dayChange: number;
  /** Capital this contract ties up. Null when `marginBasis` is UNAVAILABLE. */
  marginUsed: number | null;
  marginBasis: MarginBasis;
  legs: ProductLeg[];
}

/**
 * What put a marker where it is.
 *
 * PERCENT rungs need only a spot and are always present when one is known.
 * SIGMA rungs need an implied volatility, solved from the book's own
 * nearest-the-money leg, and are absent when no leg could answer.
 */
export type ScenarioKind = 'PERCENT' | 'SIGMA';

export interface ScenarioMarker {
  kind: ScenarioKind;
  /** Signed magnitude: -10 for -10%, -2 for -2 sigma, 0 for spot itself. */
  scale: number;
  spot: number;
  /** Terminal P&L of the whole group at this spot. Exact, not sampled. */
  pnl: number;
}

/**
 * What one expiry of one underlying, in one account, does if the underlying
 * moves — the honest substitute for greeks while there is no volatility feed.
 *
 * Grouped by expiry as well as underlying: the P&L is the *terminal* payoff, so
 * legs expiring on different dates cannot share a curve.
 */
export interface ScenarioGroup {
  connectionId: string;
  brokerId: string;
  underlying: string;
  underlyingLabel: string;
  expiry: string;
  /** 0 when no spot was available — then `markers` is empty. */
  spot: number;
  /** Annualised, as a fraction. 0 when it could not be solved. */
  iv: number;
  /**
   * Which strike the volatility came from, e.g. "24000 CE". Null when unsolved.
   *
   * Show this. The volatility surface is a smile, so a vol taken from an
   * out-of-the-money leg is a real number about the wrong strike — usually
   * higher, which widens the band and overstates the plausible move. The reader
   * cannot judge the band without knowing which leg produced it.
   */
  ivSource: string | null;
  markers: ScenarioMarker[];
  rows: InstrumentRiskRow[];
}

/** One connection's funding. Keyed on connectionId — two Kite accounts are two rows. */
export interface AccountMargin {
  connectionId: string;
  brokerId: string;
  available: number;
  used: number;
  /** available + used. A GoldenBook convention; no vendor supplies it. */
  total: number;
  /**
   * Per account only, and never summed. Alice Blue's is `openingCashLimit`, a
   * start-of-day figure, while Kite's and Paytm's are live and both
   * legitimately negative when a book is funded against collateral.
   */
  cash: number;
  collateral: number;
  utilisationPct: number;
}

/**
 * How much of the book's capital is committed — D9's margin & capital
 * utilisation, absent from the risk report until margin_snapshot got a writer.
 *
 * Note there is deliberately no top-level `cash`: see AccountMargin.cash.
 */
export interface MarginUtilisationReport {
  available: number;
  used: number;
  total: number;
  collateral: number;
  /** used / total, 0-100. Same formula as aggregate.ts, so the two agree. */
  utilisationPct: number;
  accounts: AccountMargin[];
  /**
   * Margins carry their OWN asOf, distinct from the report's. They are migrated
   * from different archive rows than positions and can be materially older —
   * show this one next to the margin card, not the page-level stamp.
   */
  asOf: string | null;
  freshness: Freshness;
}

/**
 * Nearest-first, which is also increasing order of risk-of-surprise.
 *
 * EXPIRED is its own tier: the backend used to compare a *signed* day count
 * against `days <= 7`, so already-expired contracts landed in THIS_WEEK and read
 * as live near-term positions.
 */
export type ExpiryTier =
  | 'EXPIRED'
  | 'THIS_WEEK'
  | 'NEXT_WEEK'
  | 'THIS_MONTH'
  | 'FAR'
  | 'NO_EXPIRY';

/**
 * A tier and a date, not a pre-composed label — the frontend composes the
 * string, same rule as `CurveRef`. Buckets arrive sorted nearest-first.
 */
export interface ExpiryBucket {
  tier: ExpiryTier;
  /** null for cash, equity, and anything the contract master could not resolve. */
  expiry: string | null;
  /** null when `expiry` is; negative when already expired. */
  daysToExpiry: number | null;
  netMarketValue: number;
  grossMarketValue: number;
  positionCount: number;
}

export interface DecayPoint {
  tradingDay: string;
  totalOptionValue: number;
  dayPnl: number;
  status: 'CAPTURED' | 'NO_SESSION' | 'FAILED';
}

export interface RiskSummaryReport {
  exposure: ExposureReport;
  /** One row per contract per account, biggest absolute market value first. */
  instruments: InstrumentRiskRow[];
  /** Per (account, underlying, expiry), nearest expiry first. */
  scenarios: ScenarioGroup[];
  expiryBuckets: ExpiryBucket[];
  /** Capital committed, per account and in total. Carries its own asOf. */
  margin: MarginUtilisationReport;
  /** Always empty for now: decay needs a snapshot series that has no writer yet. */
  decaySeries: DecayPoint[];
  /**
   * Per-broker failures. Non-empty means these numbers describe a *partial*
   * book — a concentration percentage over two of three brokers is not merely
   * inaccurate, it is unanswerable, so say so rather than rendering it plain.
   */
  warnings: BrokerWarning[];
  asOf: string | null;
  freshness: Freshness;
}

/** GET /api/admin/status. Owner only: anyone else gets a 404. Aggregates only, no user data. */
export interface AdminStatus {
  takenAt: string;
  app: { environment: string; version: string | null; buildTime: string | null; startedAt: string; uptimeSeconds: number; java: string };
  host: {
    cpu: { cores: number; loadPercent: number | null; load1: number | null; load5: number | null; load15: number | null; load15PerCore: number | null };
    memory: { totalMb: number | null; availableMb: number | null; usedPercent: number | null; swapTotalMb: number | null; swapUsedMb: number | null };
    disks: { path: string; totalMb: number | null; freeMb: number | null; freePercent: number | null }[];
  };
  jvm: { heapUsedMb: number; heapMaxMb: number; threads: number };
  database: { up: boolean; sizeMb: number | null; activeConnections: number | null; idleConnections: number | null };
  brokers: { rollout: Record<string, string>; liveSessions: Record<string, number> };
  users: { total: number; active24h: number; new24h: number; new7d: number; disabled: number } | null;
  errors: {
    last24h: number;
    lastHour: number;
    recent: { at: string; logger: string | null; exception: string | null; message: string | null }[];
  };
}
