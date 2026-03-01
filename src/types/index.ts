// 游戏类型常量
export const GameType = {
  GENSHIN: 'genshin',
  STARRAIL: 'starrail',
  ZENLESS: 'zenless',
  WUTHERING: 'wuthering'
} as const;

export type GameType = typeof GameType[keyof typeof GameType];

// 玩家基础信息
export interface PlayerInfo {
  uid: string;
  nickname: string;
  level: number;
  signature?: string;
  achievements?: number;
  worldLevel?: number;
  avatarId?: number;
  profilePicture?: {
    id?: number;
    avatarId?: number;
    iconPath?: string;
    costumeId?: number;
  };
}

// 角色基础信息
export interface AvatarInfo {
  id: number;
  name: string;
  level: number;
  constellation: number;
  talentLevels: number[];
  attributes: Record<string, number>;
  equipment: Equipment[];
  artifacts?: Artifact[];
}

// 装备信息
export interface Equipment {
  id: number;
  name: string;
  level: number;
  rarity: number;
  refinement?: number;
}

// 圣遗物信息
export interface Artifact {
  id: number;
  name: string;
  set: string;
  level: number;
  mainStat: string;
  subStats: Record<string, number>;
}

// 抽卡记录
export interface GachaRecord {
  id: string;
  time: string;
  name: string;
  type: string;
  rarity: number;
  pity: number;
  isNew: boolean;
  isLimited: boolean;
}

// 抽卡概率模型
export interface GachaProbability {
  baseRate: number;
  pityStart: number;
  hardPity: number;
  rateIncrease: number;
  softPityRate: number[];
}

// API 响应结构
export interface EnkaResponse {
  playerInfo: PlayerInfo;
  avatarInfoList: AvatarInfo[];
  ttl: number;
  owner?: {
    hash: string;
    profile: any;
  };
}

// 抽卡记录 URL 解析结果
export interface GachaUrlParams {
  player_id: string;
  svr_id: string;
  record_id: string;
}

// 存储配置
export interface StorageConfig {
  type: 'local' | 'cloud' | 'database';
  config?: any;
}

// 应用状态
export interface AppState {
  currentGame: GameType;
  playerData: Record<string, EnkaResponse>;
  gachaRecords: Record<string, GachaRecord[]>;
  storageConfig: StorageConfig;
  loading: boolean;
  error: string | null;
}