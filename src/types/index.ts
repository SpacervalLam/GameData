// 游戏类型常量
export const GameType = {
  GENSHIN: 'genshin',
  STARRAIL: 'starrail',
  ZENLESS: 'zenless',
  WUTHERING: 'wuthering',
  ENDFIELD: 'endfield'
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
  // 星铁特有字段
  headIcon?: string;
  // 绝区零特有字段
  titleId?: number;
}

// 属性基础结构
export interface Property {
  type: string;
  name: string;
  value: number;
  added?: number;
  total?: number;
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
  // 星铁特有字段
  promotion?: number;
  rank?: number; // 星魂数
  properties?: Property[];
  relicList?: Relic[];
  // 绝区零特有字段
  drive盘?: DriveDisk[];
  // 鸣潮特有字段
  resonance?: any;
}

// 装备信息
export interface Equipment {
  id: number;
  name: string;
  level: number;
  rarity: number;
  refinement?: number;
  // 星铁光锥特有字段
  promotion?: number;
  rank?: number; // 叠影等级
  baseStats?: Property[];
}

// 圣遗物信息（原神）
export interface Artifact {
  id: number;
  name: string;
  set: string;
  level: number;
  mainStat: string;
  subStats: Record<string, number>;
  slot: string;
}

// 遗器信息（星铁）
export interface Relic {
  slot: number;
  type?: string;
  level: number;
  rarity: number;
  setName: string;
  setId?: number;
  icon?: string;
  mainProp: {
    type: string;
    name: string;
    value: string;
  };
  subProps: Array<{
    type: string;
    name: string;
    value: string;
  }>;
}

// 驱动盘信息（绝区零）
export interface DriveDisk {
  id: number;
  name: string;
  level: number;
  rarity: number;
  effects: any[];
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
  // UIGF/SRGF 兼容字段
  item_id: string;
  gacha_type: string;
  rank_type: string;
  gacha_id: string;
  // 玩家 UID
  uid?: string;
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

// UIGF 格式接口
export interface UIGFData {
  format: string;
  version: string;
  info: {
    uid: string;
    lang: string;
    export_time: string;
  };
  list: GachaRecord[];
}

// 资产映射接口
export interface AssetMapping {
  [key: string]: {
    name: string;
    iconPath?: string;
    description?: string;
  };
}

// 缓存项接口
export interface CacheItem {
  data: EnkaResponse;
  expiry: number;
}