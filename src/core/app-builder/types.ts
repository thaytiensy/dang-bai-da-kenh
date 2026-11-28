export type AppIndustry =
  | 'fnb'
  | 'ecommerce'
  | 'education'
  | 'beauty_spa'
  | 'retail_inventory'
  | 'custom';

export interface AppFeatureSpec {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
}

export interface AppSpec {
  id: string;
  title: string;
  slug: string;
  industry: AppIndustry;
  targetAudience: string;
  coreGoal: string;
  themeColor: string;
  features: AppFeatureSpec[];
  initialDataSummary: string;
  demoCta: string;
  supportContact: string;
  createdAt: string;
}

export interface GeneratedApp {
  id: string;
  workspaceId: string;
  spec: AppSpec;
  htmlSource: string;
  reactSource: string;
  cssSource: string;
  previewUrl: string;
  status: 'READY' | 'DEPLOYED' | 'ARCHIVED';
  tokenStats: {
    rawTokensEstimate: number;
    optimizedTokensActual: number;
    savedTokens: number;
    savingsPercent: number;
  };
  createdAt: string;
}

export type BotCodeName = 'minh' | 'thao' | 'thuat' | 'phong' | 'ngoc' | 'nam' | 'trang';

export interface BotMemberInfo {
  id: BotCodeName;
  name: string;
  title: string;
  department: string;
  avatarInitials: string;
  accentColor: string;
  mission: string;
  status: 'READY' | 'RUNNING' | 'OPTIMIZING';
  tokensSaved: number;
  tasksCompleted: number;
  quickActionLabel: string;
}

export interface ConsultationChatMessage {
  id: string;
  sender: 'khach' | 'thao' | 'he_thong';
  text: string;
  timestamp: string;
  suggestedSpec?: Partial<AppSpec>;
}
