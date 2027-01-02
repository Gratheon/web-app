import { buildSchema } from 'graphql'

export const schemaSDL = `
type Apiary {
  id: ID!
  name: String
  type: ApiaryType!
  hives(sortBy: HiveSortBy, sortOrder: SortOrder): [Hive]
  location: String
  lat: String
  lng: String
}

enum ApiaryType {
  STATIC
  MOBILE
}

enum HiveSortBy {
  HIVE_NUMBER
  BEE_COUNT
  LAST_TREATMENT
  LAST_INSPECTION
  STATUS
  ADDED
}

enum SortOrder {
  ASC
  DESC
}

input ApiaryInput {
  name: String!
  type: ApiaryType
  lat: String
  lng: String
}

type APIToken {
  id: ID!
  token: String!
}

type Box {
  id: ID
  position: Int
  color: String
  holeCount: Int
  roofStyle: RoofStyle
  type: BoxType!
  frames: [Frame]
}

input BoxInput {
  id: ID
  position: Int!
  color: String
  type: BoxType!

  # ignored, added for frontend ease
  hiveId: Int
  family: FamilyInput
}

enum BoxType {
  DEEP
  SUPER
  ROOF
  LARGE_HORIZONTAL_SECTION
  GATE
  VENTILATION
  QUEEN_EXCLUDER
  HORIZONTAL_FEEDER
  BOTTOM
}

enum RoofStyle {
  FLAT
  ANGULAR
}

type BoxSystem {
  id: ID!
  name: String!
  isDefault: Boolean!
}

union CancelSubscriptionResult = User | Error

scalar DateTime

enum EntranceLiveStreamStatus {
  REQUESTED
  DEVICE_OFFLINE
  STARTING
  ACTIVE
  STOPPING
  STOPPED
  FAILED
}

type EntranceLiveRelayDetails {
  relayProtocol: String!
  placeholder: Boolean
  publisherUrl: URL
  publishToken: String
  signalingToken: String
  playbackUrl: URL
  frameContentType: String
  playbackContentType: String
}

type EntranceLiveStreamSession {
  id: ID!
  boxId: ID!
  status: EntranceLiveStreamStatus!
  playbackUrl: URL
  signalingToken: String
  expiresAt: DateTime!
  qualityProfile: String!
  recordingMode: String!
  relayProtocol: String!
  publisherUrl: URL
  publishToken: String
  clipHandoffEnabled: Boolean!
  handoffStreamId: ID
  lastKeepaliveAt: DateTime
  lastDeviceSeenAt: DateTime
  lastErrorCode: String
  lastErrorMessage: String
  relayDetails: EntranceLiveRelayDetails
}

input DetectionStats {
  beesIn: Int
  beesOut: Int
  wespenCount: Int
  varroaCount: Int
  pollenCount: Int
  coolingCount: Int
  processedFrames: Int
}

type Error {
  code: String
}

type Family {
  id: ID!
  name: String

  #  freeform race of the queen
  race: String

  #  year when queen was added
  added: String
  color: String
  parentId: ID

  #  queen age in years, depends on added date
  age: Int

  #  aggregate info about Treatments
  lastTreatment: DateTime

  # Anti-varroa medical treatments of a hive or a box are linked to a family to track history even if family is moved to another hive or ownership is changed
  treatments: [Treatment]
}

input FamilyInput {
  id: ID
  name: String
  race: String
  added: String
  color: String
  parentId: ID
}

#  File is an abstraction of an uploaded photo of a frame.But we don't want to mix it with various properties in case we will have more uploads.for other purposes than for a frame. For example, hive bottom or hive entrance.
type File {
  id: ID!
  url: URL!
  resizes: [FileResize]
}

type FileResize {
  id: ID!
  file_id: ID!
  max_dimension_px: Int!
  url: URL!
}


#  When user draws on top of a frame photo, we want to store stroke history
input FilesUpdateInput {
  frameSideId: ID!
  fileId: ID!
  strokeHistory: JSON!
}

type Frame {
  id: ID
  position: Int!
  type: FrameType!
  leftSide: FrameSide
  rightSide: FrameSide
}

input FrameInput {
  id: ID!
  position: Int!
  type: FrameType!

  # ignored, added for frontend ease
  boxId: ID!

  # ignored, added for frontend ease
  hiveId: Int
}

type FrameSide {
  id: ID
  file: File
  cells: FrameSideCells
  frameSideFile: FrameSideFile
  inspections: [FrameSideInspection]
}

type FrameSideCells {
  id: ID!
  cells: JSON
  broodPercent: Int
  droneBroodPercent: Int
  cappedBroodPercent: Int
  eggsPercent: Int
  nectarPercent: Int
  pollenPercent: Int
  honeyPercent: Int
}

#  FrameSideCellsInput is used to update percentage composition of a FrameSide.This is useful if automatic detection was not correct and user wants to adjust percentages
input FrameSideCellsInput {
  id: ID!
  broodPercent: Int
  droneBroodPercent: Int
  cappedBroodPercent: Int
  eggsPercent: Int
  nectarPercent: Int
  pollenPercent: Int
  honeyPercent: Int
  cells: JSON
}

#  FrameSideFile is an intermediate (join) entity that connects FrameSide with File
type FrameSideFile {
  frameSideId: ID

  file: File!
  
  hiveId: ID
  strokeHistory: JSON

  #  regions of detected bees
  detectedBees: JSON
  detectedQueenCount: Int
  detectedWorkerBeeCount: Int
  detectedDroneCount: Int
  isBeeDetectionComplete: Boolean

  #  regions of detected cells
  detectedCells: JSON
  isCellsDetectionComplete: Boolean

  #  regions of detected queen cups
  detectedQueenCups: JSON
  isQueenCupsDetectionComplete: Boolean
  queenDetected: Boolean!
  workerCount: Int
  droneCount: Int
  detectedVarroa: JSON
  varroaCount: Int
  isVarroaDetectionComplete: Boolean
}

type FrameSideInspection {
  frameSideId: ID!
  inspectionId: ID!
  file: File
  cells: FrameSideCells
  frameSideFile: FrameSideFile
}

enum FrameType {
  VOID
  FOUNDATION
  EMPTY_COMB
  PARTITION
  FEEDER
}

type Hive {
  id: ID!
  boxSystemId: ID
  hiveType: String
  hiveNumber: Int

  # amount of bees detected on all frames. Includes all types (workers, drones, queens)
  beeCount: Int
  files: [FrameSideFile]
  notes: String
  boxes: [Box]
  family: Family
  families: [Family]
  boxCount: Int!
  inspectionCount: Int!
  status: String
  added: DateTime!

  #  true if added < 1 day
  isNew: Boolean!
  lastInspection: DateTime
}

input HiveInput {
  apiaryId: ID!
  name: String!
  boxCount: Int!
  frameCount: Int!
  colors: [String]
}

input HiveUpdateInput {
  id: ID!
  name: String
  notes: String
  family: FamilyInput
}

type Inspection {
  id: ID!
  hiveId: ID!
  data: JSON!
  added: DateTime!
}

enum CalendarItemKind { HISTORICAL_RECORD GENERATED_REMINDER USER_EVENT }
enum CalendarItemSourceType { INSPECTION HIVE_LOG TREATMENT_REMINDER QUEEN_MILESTONE CUSTOM_EVENT }
enum CalendarReminderStatus { SCHEDULED DONE DISMISSED SNOOZED }
enum QueenStage { CUP VIRGIN MATING LAYING INFERTILE DEAD }
input CalendarInput { from: DateTime! to: DateTime! apiaryId: ID hiveId: ID sourceTypes: [CalendarItemSourceType!] }
input CalendarEventInput { date: String! text: String! }
type CalendarRange { from: DateTime! to: DateTime! capped: Boolean! }
type CalendarSourceContext { sourceType: CalendarItemSourceType! sourceId: ID hiveId: ID apiaryId: ID familyId: ID templateKey: String }
type CalendarItemLabel { translationKey: String! fallback: String! args: JSON }
type CalendarItem { id: ID! kind: CalendarItemKind! sourceType: CalendarItemSourceType! date: DateTime! label: CalendarItemLabel! details: CalendarItemLabel hive: Hive apiary: Apiary source: CalendarSourceContext! templateKey: String reminderStateId: ID reminderStatus: CalendarReminderStatus legalDisclaimerKey: String }
type CalendarInspectionRecency { hive: Hive! latestInspection: Inspection latestAt: DateTime isInsideSelectedRange: Boolean! }
type CalendarPayload { range: CalendarRange! items: [CalendarItem!]! inspectionRecency: [CalendarInspectionRecency!]! }

input InspectionInput {
  hiveId: Int!
  data: JSON!
  added: DateTime
}

input RegisterInput {
  first_name: String
  last_name: String
  email: String!
  password: String!
  lang: String
  locale: String
  nonce: String
  solution: String
}

type Invoice {
  id: ID!
  total: Float
  currency: String
  date: DateTime
  url: URL
}

type BillingHistoryEvent {
  id: ID!
  eventType: String!
  billingPlan: String
  details: String
  createdAt: DateTime!
}

scalar JSON

type Locale {
  id: ID!
  en: String!
  ru: String
  et: String
  tr: String
  pl: String
  de: String
  fr: String
  lv: String
  lt: String
  hu: String
  uk: String
  it: String
  ro: String
  key: String
}

union LoginResult = UserSession | Error

union PasswordResetResult = PasswordResetRequestResult | Error

type PasswordResetRequestResult {
  ok: Boolean!
}

# The mutation type, represents all updates we can make to our data
type Mutation {
  uploadGateVideo(file: Upload!, boxId: ID!): Boolean
  updateVideoSegmentDetectionStats(
    id: ID!
    detectionStats: DetectionStats!
  ): Boolean
  startEntranceLiveStream(
    boxId: ID!
    qualityProfile: String
    recordingMode: String
  ): EntranceLiveStreamSession!
  stopEntranceLiveStream(sessionId: ID!): Boolean!
  keepEntranceLiveStreamAlive(sessionId: ID!): EntranceLiveStreamSession!
  generateHiveAdvice(hiveID: ID, adviceContext: JSON, langCode: String): String
  uploadFrameSide(file: Upload!): File
  uploadApiaryPhoto(file: Upload!, apiaryId: ID!): File
  addFileToFrameSide(frameSideId: ID!, fileId: ID!, hiveId: ID!): Boolean
  removeFileFromFrameSide(frameSideId: ID!, fileId: ID!): Boolean!
  filesStrokeEditMutation(files: [FilesUpdateInput]): Boolean
  updateFrameSideQueenPresense(frameSideId: ID!, isPresent: Boolean!): Boolean!
  updateFrameSideCells(cells: FrameSideCellsInput!): Boolean!
  analyzeFrameConditions(frameSideId: ID!): [FrameCondition!]
  dismissFrameCondition(frameSideId: ID!, type: String!, dismissed: Boolean!): [FrameCondition!]

  # On inspection creation, we want to clone frames from current state (NULL references) and set inspectionId
  # Then create new set of frames with NULL frames
  cloneFramesForInspection(frameSideIDs: [ID], inspectionId: ID!): Boolean!
  addApiary(apiary: ApiaryInput!): Apiary
  updateApiary(id: ID!, apiary: ApiaryInput!): Apiary
  deactivateApiary(id: ID!): Boolean
  createHiveTransfer(hiveId: ID!, recipientEmail: String!, scope: HiveTransferScope): HiveTransfer!
  cancelHiveTransfer(id: ID!): Boolean!
  acceptHiveTransfer(token: String!, apiaryId: ID!): Hive
  declineHiveTransfer(token: String!): Boolean!
  addHive(hive: HiveInput!): Hive
  updateHive(hive: HiveUpdateInput!): Hive
  deactivateHive(id: ID!): Boolean
  addBox(hiveId: ID!, position: Int!, color: String, type: BoxType!, holeCount: Int): Box!
  updateBoxColor(id: ID!, color: String): Boolean!
  updateBoxHoleCount(id: ID!, holeCount: Int!): Boolean!
  updateBoxRoofStyle(id: ID!, roofStyle: RoofStyle!): Boolean!
  deactivateBox(id: ID!): Boolean
  swapBoxPositions(id: ID!, id2: ID!): Boolean
  addFrame(boxId: ID!, type: String!, position: Int!): Frame!
  updateFrames(frames: [FrameInput]!): [Frame]
  updateFramesType(ids: [ID!]!, type: FrameType!): [Frame!]!
  deactivateFrame(id: ID!): Boolean
  addInspection(inspection: InspectionInput!): Inspection
  addCalendarEvent(event: CalendarEventInput!): CalendarItem!
  deleteCalendarEvent(id: ID!): Boolean!
  setQueenStage(familyId: ID!, stage: QueenStage!, date: String!): CalendarItem!
  deleteQueenStage(id: ID!): Boolean!
  treatHive(treatment: TreatmentOfHiveInput!): Boolean
  treatBox(treatment: TreatmentOfBoxInput!): Boolean
  register(input: RegisterInput!): LoginResult
  login(email: String!, password: String!): LoginResult
  requestPasswordReset(email: String!): PasswordResetRequestResult!
  resetPassword(token: String!, password: String!): PasswordResetResult
  generateApiToken: APIToken
  generateShareToken(name: String!, scopes: JSON!, sourceUrl: URL!): ShareToken
  validateApiToken(token: String): ValidateTokenResult
  updateUser(user: UserUpdateInput!): UpdateUserResult
  createCheckoutSession(plan: String, cycle: String): URL
  cancelSubscription: CancelSubscriptionResult
  deleteUserSelf: Error
  revokeApiToken(token: String!): Error
  revokeShareToken(token: String!): Error
  setDetectionConfidencePercents(confidencePercents: DetectionConfidencePercentsInput!): DetectionSettings!
}


type FrameCondition {
  type: String!
  probability: Float!
  detected: Boolean!
  dismissed: Boolean!
}

# The query type, represents all of the entry points into our object graph
type Query {
  videoStreams(boxIds: [ID], active: Boolean): [VideoStream]
  entranceHeatmaps(boxIds: [ID]!, date: String, limit: Int): [EntranceHeatmap]
  fetchNextUnprocessedVideoSegment: VideoSegment
  entranceLiveStreamSession(boxId: ID!): EntranceLiveStreamSession
  file(id: ID!): File
  hiveFiles(hiveId: ID!): [FrameSideFile]
  getExistingHiveAdvice(hiveID: ID): String
  aiAdvisorUsage: AIAdvisorUsage
  hiveFrameSideFile(frameSideId: ID!): FrameSideFile
  hiveFrameSideCells(frameSideId: ID!): FrameSideCells
  frameConditions(frameSideId: ID!): [FrameCondition!]
  isFrameConditionsCheckPending(frameSideId: ID!): Boolean!

  #  Gets single inspection states of frame sides (frameSideIds are optional, for extra filtering)
  frameSidesInspections(
    frameSideIds: [ID]
    inspectionId: ID!
  ): [FrameSideInspection]
  boxSystems: [BoxSystem]
  hiveTransfers: [HiveTransfer!]!
  hiveTransferPreview(token: String!): HiveTransferPreview
  hive(id: ID!): Hive
  apiary(id: ID!): Apiary
  hiveFrame(id: ID!): Frame
  hiveFrameSide(id: ID!): FrameSide
  apiaries: [Apiary]
  inspection(inspectionId: ID!): Inspection
  inspections(hiveId: ID!, limit: Int): [Inspection]
  calendar(input: CalendarInput!): CalendarPayload!
  user: User
  invoices: [Invoice]
  billingHistory: [BillingHistoryEvent]
  apiTokens: [APIToken]
  shareTokens: [ShareToken]
  detectionSettings: DetectionSettings!
  translate(en: String, key: String, tc: String): Locale
}

enum HiveTransferScope {
  HIVE
  COLONY
}

enum HiveTransferStatus {
  PENDING
  ACCEPTED
  DECLINED
  CANCELLED
  EXPIRED
}

type HiveTransfer {
  id: ID!
  scope: HiveTransferScope!
  hiveId: ID!
  hiveNumber: Int
  recipientEmail: String!
  status: HiveTransferStatus!
  expiresAt: DateTime!
  createdAt: DateTime!
  acceptedAt: DateTime
}

type HiveTransferPreview {
  scope: HiveTransferScope!
  hiveNumber: Int
  queenName: String
  boxCount: Int!
  inspectionCount: Int!
  expiresAt: DateTime!
  isOwn: Boolean!
}

type AIAdvisorUsage {
  month: String!
  inputTokensUsed: Int!
  outputTokensUsed: Int!
  totalTokensUsed: Int!
  requestCount: Int!
  inputTokensLimit: Int!
  outputTokensLimit: Int!
  inputUsagePercent: Int!
  outputUsagePercent: Int!
  percentUsed: Int!
}

type DetectionThresholds {
  bees: Float!
  drones: Float!
  queens: Float!
  queenCups: Float!
  varroa: Float!
  varroaBottom: Float!
}

type DetectionConfidencePercents {
  bees: Int!
  drones: Int!
  queens: Int!
  queenCups: Int!
  varroa: Int!
  varroaBottom: Int!
}

input DetectionConfidencePercentsInput {
  bees: Int!
  drones: Int!
  queens: Int!
  queenCups: Int!
  varroa: Int!
  varroaBottom: Int!
}

type DetectionSettings {
  confidencePercents: DetectionConfidencePercents!
  thresholds: DetectionThresholds!
}

type ShareToken {
  id: ID!
  token: String!
  name: String
  scopes: JSON
  targetUrl: URL
}

type TokenUser {
  id: ID!
}

type Treatment {
  id: ID!
  type: String!
  added: DateTime!
  hiveId: ID!
  boxId: ID!
  familyId: ID!
}

input TreatmentOfBoxInput {
  hiveId: ID!
  boxId: ID!
  type: String!
}

input TreatmentOfHiveInput {
  hiveId: ID!
  type: String!
}

union UpdateUserResult = User | Error

scalar Upload

scalar URL

type User {
  id: ID!
  email: String
  first_name: String
  last_name: String

  # Language code: en, ru, et, tr, pl, de, fr, lv, lt, hu, uk, it, ro, zh, hi, es, ar, bn, pt, ja
  lang: String
  locale: String
  temperatureUnit: String
  date_added: DateTime
  date_expiration: DateTime
  hasSubscription: Boolean
  isSubscriptionExpired: Boolean

  # Billing plan: free, hobbyist, starter, professional, addon, enterprise
  billingPlan: String
}

type UserSession {
  key: String
  user: User
}

input UserUpdateInput {
  first_name: String
  last_name: String
  lang: String
  locale: String
  temperatureUnit: String
}

union ValidateTokenResult = TokenUser | Error

type VideoSegment {
  id: ID!
  addTime: DateTime
  URL: URL
  filename: String
}

type EntranceHeatmap {
  id: ID!
  boxId: ID!
  date: String!
  imageURL: URL
  width: Int
  height: Int
  trajectoryCount: Int
  pointCount: Int
  lastSampleAt: DateTime
  updatedAt: DateTime
}

type VideoStream {
  id: ID!
  maxSegment: Int
  playlistURL: URL
  active: Boolean
  startTime: DateTime
  endTime: DateTime
}

`

export const schemaObject = buildSchema(schemaSDL)
