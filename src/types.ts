export type TargetModel = 'universal' | 'midjourney' | 'imagen' | 'flux';
export type PromptLanguage = 'en' | 'id' | 'both';
export type DetailLevel = 'detailed' | 'concise' | 'cinematic';
export type ActiveView = 'studio' | 'location' | 'material' | 'video' | 'generate' | 'rubric' | 'history';
export type ReportTab = 'prompt' | 'evaluation' | 'elements';
export type LocationReportTab = 'prompt' | 'details' | 'atmosphere';
export type MaterialPromptGoal = 'visual' | 'slide' | 'teaching' | 'comprehensive';
export type MaterialReportTab = 'prompt' | 'points' | 'visuals';
export type VideoTargetModel = 'universal' | 'veo' | 'kling' | 'sora';
export type VideoAspectRatio = '16:9' | '9:16' | '1:1' | '4:5';
export type MaterialSourceMode = 'library' | 'custom';
export type LocationSourceMode = 'none' | 'library' | 'custom';

export interface AnalysisOptions {
  targetModel: TargetModel;
  promptLanguage: PromptLanguage;
  detailLevel: DetailLevel;
  userNote: string;
}

export interface ScoreItem {
  dimension: string;
  score: number;
  observation: string;
  suggestion: string;
}

export interface ColorSwatch {
  hex: string;
  name: string;
}

export interface VisualBreakdown {
  subject: string;
  setting: string;
  lighting: string;
  camera: string;
  mood: string;
  style: string;
  colorPalette: ColorSwatch[];
}

export interface PromptSet {
  mainEnglish: string;
  mainIndonesian: string;
  enhancedEnglish: string;
  enhancedIndonesian: string;
  shortEnglish: string;
  shortIndonesian: string;
  negativeEnglish: string;
  negativeIndonesian: string;
}

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  thoughtTokens?: number;
  totalTokens: number;
  durationMs?: number;
}

export interface AnalysisResult {
  title: string;
  category: string;
  summary: string;
  overallScore: number;
  gradeLabel: string;
  scores: ScoreItem[];
  visualBreakdown: VisualBreakdown;
  strengths: string[];
  improvements: string[];
  prompts: PromptSet;
  usage?: TokenUsage;
}

export interface ImageMeta {
  name: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  aspectRatio: string;
}

export interface HistoryItem {
  id: string;
  createdAt: string;
  thumbnailDataUrl: string;
  meta: ImageMeta;
  options: AnalysisOptions;
  result: AnalysisResult;
}

export type SubjectGroup = 'all' | 'mipa' | 'bahasa' | 'sosial' | 'praktik';

export interface SampleImage {
  id: string;
  title: string;
  category: string;
  caption: string;
  src: string;
  aspectClass: string;
  suggestedNote: string;
  subjectGroup?: Exclude<SubjectGroup, 'all'>;
  visualKind?: 'photo' | 'illustration';
}

export interface MaterialOptions {
  promptGoal: MaterialPromptGoal;
  targetModel: TargetModel;
  promptLanguage: PromptLanguage;
  userNote: string;
}

export interface MaterialPrompts {
  mainIndonesian: string;
  mainEnglish: string;
  visualIndonesian: string;
  visualEnglish: string;
  teachingIndonesian: string;
  teachingEnglish: string;
  shortIndonesian: string;
  shortEnglish: string;
  negativeIndonesian: string;
  negativeEnglish: string;
}

export interface MaterialAnalysisResult {
  title: string;
  documentType: string;
  audience: string;
  summary: string;
  keyPoints: string[];
  concepts: string[];
  visualSuggestions: Array<{
    title: string;
    description: string;
  }>;
  prompts: MaterialPrompts;
  usage?: TokenUsage;
}

export interface MaterialFileMeta {
  name: string;
  ext: string;
  mimeType: string;
  sizeBytes: number;
  isImage: boolean;
}

export interface MaterialHistoryItem {
  id: string;
  createdAt: string;
  meta: MaterialFileMeta;
  thumbnailDataUrl: string | null;
  options: MaterialOptions;
  result: MaterialAnalysisResult;
}

export interface VideoScene {
  sceneNumber: number;
  title: string;
  durationSeconds: number;
  recommendedSeconds: number;
  shotType: string;
  cameraMovement: string;
  actionTiming: string;
  narrationIndonesian: string;
  narrationEnglish: string;
  promptIndonesian: string;
  promptEnglish: string;
  transition: string;
  usage?: TokenUsage;
}

export interface VideoPromptOptions {
  targetModel: VideoTargetModel;
  aspectRatio: VideoAspectRatio;
  sceneCount: number;
  promptLanguage: PromptLanguage;
  userNote: string;
}

export interface VideoPromptResult {
  title: string;
  summary: string;
  visualAnchor: string;
  musicMood: string;
  scenes: VideoScene[];
  usage?: TokenUsage;
}

export interface LocationOptions {
  targetModel: TargetModel;
  promptLanguage: PromptLanguage;
  detailLevel: DetailLevel;
  userNote: string;
}

export interface LocationDetails {
  settingType: string;
  architectureOrNature: string;
  timeOfDay: string;
  lighting: string;
  weatherAndAtmosphere: string;
  keyProps: string;
  cameraPerspective: string;
  colorPalette: ColorSwatch[];
}

export interface LocationAnalysisResult {
  title: string;
  category: string;
  summary: string;
  details: LocationDetails;
  prompts: PromptSet;
  usage?: TokenUsage;
}

export interface LocationHistoryItem {
  id: string;
  createdAt: string;
  thumbnailDataUrl: string;
  meta: ImageMeta;
  options: LocationOptions;
  result: LocationAnalysisResult;
}

export interface SupportingCharacter {
  id: string;
  role: string;
  sourceId: string;
  label: string;
  prompt: string;
  thumbnailUrl: string | null;
}

export interface VideoHistoryItem {
  id: string;
  createdAt: string;
  imageSourceLabel: string;
  imageSourcePrompt: string;
  imageThumbnailUrl: string | null;
  supportingCharacters?: SupportingCharacter[];
  locationSourceMode?: LocationSourceMode;
  locationSourceLabel?: string;
  locationSourcePrompt?: string;
  materialSourceMode: MaterialSourceMode;
  materialSourceLabel: string;
  materialSourceText: string;
  options: VideoPromptOptions;
  result: VideoPromptResult;
}

export interface GenerateDefaults {
  imageTargetModel: TargetModel;
  videoTargetModel: VideoTargetModel;
  promptLanguage: PromptLanguage;
  detailLevel: DetailLevel;
  videoAspectRatio: VideoAspectRatio;
  sceneCount: number;
}

