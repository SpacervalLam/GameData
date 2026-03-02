// 本地化数据缓存
let localizationData: Record<string, Record<string, string>> = {};
let hsrLocalizationData: Record<string, Record<string, string>> = {};

// 定义 affixes 数据类型
interface AffixProperty {
  Property: string;
  BaseValue: number;
  LevelAdd?: number;
  StepValue?: number;
}

interface AffixType {
  [key: string]: AffixProperty;
}

interface AffixesData {
  MainAffix: Record<string, AffixType>;
  SubAffix: Record<string, AffixType>;
}

// 定义角色数据类型
interface Character {
  AvatarName?: {
    Hash: string;
  };
  AvatarFullName?: {
    Hash: string;
  };
  SideIconName?: string;
  Costumes?: Record<string, {
    icon: string;
  }>;
  englishName?: string;
  AvatarSideIconPath?: string;
  ActionAvatarHeadIconPath?: string;
  AvatarCutinFrontImgPath?: string;
  Icon?: string;
  headIcon?: string;
  Element?: string;
  element?: string;
  SkillOrder?: number[];
  Skills?: Record<string, string>;
  skills?: Array<{
    icon: string;
  }>;
  Consts?: string[];
  constellations?: Array<{
    icon: string;
  }>;
  Skins?: Record<string, {
    AvatarSideIconPath: string;
    AvatarCutinFrontImgPath: string;
  }>;
}

// 定义PFP数据类型
interface PFP {
  Icon: string;
}

// 定义遗器套装类型
interface RelicSet {
  Name: string;
  SetSkills: Record<string, {
    props: Record<string, number>;
  }>;
}

// 定义遗器数据类型
interface RelicData {
  Items: Record<string, {
    Rarity: number;
    Type: string;
    MainAffixGroup: number;
    SubAffixGroup: number;
    Icon: string;
    SetID: number;
  }>;
  Sets: Record<string, RelicSet>;
}

const gameData: Record<string, {
  characters: Record<string, Character>;
  weapons: Record<string, unknown>;
  artifacts?: Record<string, unknown>;
  relics?: RelicData;
  equipments?: Record<string, Record<string, string>>;
  pfps: Record<string, PFP>;
  ranks?: Record<string, unknown>;
  skills?: Record<string, unknown>;
  tree?: Record<string, unknown>;
  affixes?: AffixesData;
  honkerAvatars?: Record<string, unknown>;
  honkerCharacters?: Record<string, unknown>;
}> = {
  genshin: {
    characters: {},
    weapons: {},
    artifacts: {},
    pfps: {}
  },
  starrail: {
    characters: {},
    weapons: {},
    relics: {
      Items: {},
      Sets: {}
    },
    pfps: {}
  },
  zenless: {
    characters: {},
    weapons: {},
    equipments: {},
    pfps: {}
  },
  wuthering: {
    characters: {},
    weapons: {},
    artifacts: {},
    pfps: {}
  }
};

/**
 * 加载本地化文件
 */
export async function loadLocalizationData() {
  try {
    console.log('开始加载本地化文件...');
    
    // 加载通用本地化文件
    const locResponse = await fetch('/API-docs/store/loc.json');
    console.log('loc.json 响应状态:', locResponse.status);
    if (locResponse.ok) {
      const locData = await locResponse.json();
      localizationData = locData;
      console.log('loc.json 加载成功，包含', Object.keys(localizationData).length, '种语言');
    }
    
    // 加载原神本地化文件
    const giLocsResponse = await fetch('/API-docs/store/gi/locs.json');
    console.log('gi/locs.json 响应状态:', giLocsResponse.status);
    if (giLocsResponse.ok) {
      const giLocsData = await giLocsResponse.json();
      // 合并数据，优先使用原神的本地化数据
      for (const lang in giLocsData) {
        if (!localizationData[lang]) {
          localizationData[lang] = {};
        }
        localizationData[lang] = {
          ...localizationData[lang],
          ...giLocsData[lang]
        };
      }
      console.log('gi/locs.json 加载成功，合并到本地化数据');
    }
    
    // 加载星铁本地化文件
    const hsrLocsResponse = await fetch('/API-docs/store/hsr/hsr.json');
    console.log('hsr.json 响应状态:', hsrLocsResponse.status);
    if (hsrLocsResponse.ok) {
      const hsrLocsData = await hsrLocsResponse.json();
      // 保存星铁本地化数据到专用对象
      hsrLocalizationData = hsrLocsData;
      console.log('hsr.json 加载成功，保存到 hsrLocalizationData');
    }
    
    // 加载原神数据
    await loadGenshinData();
    
    // 加载星铁数据
    await loadStarRailData();
    
    // 加载绝区零数据
    await loadZenlessData();
    
    // 加载鸣潮数据
    await loadWutheringData();
    
  } catch (error) {
    console.error('Error loading localization data:', error);
    // 使用空对象作为 fallback
    localizationData = {};
  }
}

/**
 * 加载原神数据
 */
async function loadGenshinData() {
  try {
    // 加载角色数据
    const charactersResponse = await fetch('/API-docs/store/characters.json');
    if (charactersResponse.ok) {
      gameData.genshin.characters = await charactersResponse.json();
      console.log('原神角色数据加载成功，包含', Object.keys(gameData.genshin.characters).length, '个角色');
    }
    
    // 加载武器数据
    const weaponsResponse = await fetch('/API-docs/store/gi/weapons.json');
    if (weaponsResponse.ok) {
      gameData.genshin.weapons = await weaponsResponse.json();
      console.log('原神武器数据加载成功，包含', Object.keys(gameData.genshin.weapons).length, '个武器');
    }
    
    // 加载圣遗物数据
      const artifactsResponse = await fetch('/API-docs/store/gi/relics.json');
      if (artifactsResponse.ok) {
        gameData.genshin.artifacts = await artifactsResponse.json();
        console.log('原神圣遗物数据加载成功，包含', gameData.genshin.artifacts ? Object.keys(gameData.genshin.artifacts).length : 0, '个圣遗物');
      }
    
    // 加载头像数据
    const pfpsResponse = await fetch('/API-docs/store/gi/pfps.json');
    if (pfpsResponse.ok) {
      gameData.genshin.pfps = await pfpsResponse.json();
      console.log('原神头像数据加载成功，包含', Object.keys(gameData.genshin.pfps).length, '个头像');
    }
  } catch (error) {
    console.error('Error loading Genshin data:', error);
  }
}

/**
 * 加载星铁数据
 */
async function loadStarRailData() {
  try {
    // 加载角色数据
    const charactersResponse = await fetch('/API-docs/store/hsr/avatars.json');
    if (charactersResponse.ok) {
      gameData.starrail.characters = await charactersResponse.json();
      console.log('星铁角色数据加载成功，包含', Object.keys(gameData.starrail.characters).length, '个角色');
    }
    
    // 加载武器数据
    const weaponsResponse = await fetch('/API-docs/store/hsr/weapons.json');
    if (weaponsResponse.ok) {
      gameData.starrail.weapons = await weaponsResponse.json();
      console.log('星铁武器数据加载成功，包含', Object.keys(gameData.starrail.weapons).length, '个武器');
    }
    
    // 加载遗器数据
    const relicsResponse = await fetch('/API-docs/store/hsr/relics.json');
    console.log('relics.json 响应状态:', relicsResponse.status);
    if (relicsResponse.ok) {
      gameData.starrail.relics = await relicsResponse.json();
      console.log('星铁遗器数据加载成功，包含', gameData.starrail.relics ? Object.keys(gameData.starrail.relics).length : 0, '个遗器');
    }
    
    // 加载头像数据
    const pfpsResponse = await fetch('/API-docs/store/hsr/pfps.json');
    if (pfpsResponse.ok) {
      gameData.starrail.pfps = await pfpsResponse.json();
      console.log('星铁头像数据加载成功，包含', Object.keys(gameData.starrail.pfps).length, '个头像');
    }
    
    // 加载 ranks.json 数据
    const ranksResponse = await fetch('/API-docs/store/hsr/ranks.json');
    if (ranksResponse.ok) {
      gameData.starrail.ranks = await ranksResponse.json();
      console.log('星铁 ranks 数据加载成功');
    }
    
    // 加载 skills.json 数据
    const skillsResponse = await fetch('/API-docs/store/hsr/skills.json');
    if (skillsResponse.ok) {
      gameData.starrail.skills = await skillsResponse.json();
      console.log('星铁 skills 数据加载成功');
    }
    
    // 加载 tree.json 数据
    const treeResponse = await fetch('/API-docs/store/hsr/tree.json');
    if (treeResponse.ok) {
      gameData.starrail.tree = await treeResponse.json();
      console.log('星铁 tree 数据加载成功');
    }
    
    // 加载 affixes.json 数据
    const affixesResponse = await fetch('/API-docs/store/hsr/affixes.json');
    if (affixesResponse.ok) {
      gameData.starrail.affixes = await affixesResponse.json();
      console.log('星铁 affixes 数据加载成功');
    }
    
    // 加载honker_avatars数据（用于头像）
    const honkerAvatarsResponse = await fetch('/API-docs/store/hsr/honker_avatars.json');
    if (honkerAvatarsResponse.ok) {
      gameData.starrail.honkerAvatars = await honkerAvatarsResponse.json();
      console.log('星铁honker_avatars数据加载成功');
    }
    
    // 加载honker_characters数据（用于角色信息）
    const honkerCharactersResponse = await fetch('/API-docs/store/hsr/honker_characters.json');
    if (honkerCharactersResponse.ok) {
      gameData.starrail.honkerCharacters = await honkerCharactersResponse.json();
      console.log('星铁honker_characters数据加载成功');
    }
  } catch (error) {
    console.error('Error loading Star Rail data:', error);
  }
}

/**
 * 加载绝区零数据
 */
async function loadZenlessData() {
  try {
    // 加载角色数据
    const charactersResponse = await fetch('/API-docs/store/zzz/avatars.json');
    if (charactersResponse.ok) {
      gameData.zenless.characters = await charactersResponse.json();
      console.log('绝区零角色数据加载成功，包含', Object.keys(gameData.zenless.characters).length, '个角色');
    }
    
    // 加载武器数据
    const weaponsResponse = await fetch('/API-docs/store/zzz/weapons.json');
    if (weaponsResponse.ok) {
      gameData.zenless.weapons = await weaponsResponse.json();
      console.log('绝区零武器数据加载成功，包含', Object.keys(gameData.zenless.weapons).length, '个武器');
    }
    
    // 加载装备数据
      const equipmentsResponse = await fetch('/API-docs/store/zzz/equipments.json');
      if (equipmentsResponse.ok) {
        gameData.zenless.equipments = await equipmentsResponse.json();
        console.log('绝区零装备数据加载成功，包含', gameData.zenless.equipments ? Object.keys(gameData.zenless.equipments).length : 0, '个装备');
      }
    
    // 加载头像数据
    const pfpsResponse = await fetch('/API-docs/store/zzz/pfps.json');
    if (pfpsResponse.ok) {
      gameData.zenless.pfps = await pfpsResponse.json();
      console.log('绝区零头像数据加载成功，包含', Object.keys(gameData.zenless.pfps).length, '个头像');
    }
  } catch (error) {
    console.error('Error loading Zenless data:', error);
  }
}

/**
 * 加载鸣潮数据
 */
async function loadWutheringData() {
  try {
    // 鸣潮数据暂时使用原神的结构
    console.log('鸣潮数据加载中...');
  } catch (error) {
    console.error('Error loading Wuthering data:', error);
  }
}

/**
 * 翻译文本哈希值
 * @param hash 文本哈希值
 * @param language 语言代码，默认为 zh-cn
 * @param game 游戏类型，默认为 genshin
 * @returns 翻译后的文本
 */
export function translateHash(hash: string | number, language: string = 'zh-cn', game: string = 'genshin'): string {
  // 处理数字精度问题，将数字转换为字符串
  const hashStr = hash.toString();
  
  // 对于星铁游戏，优先从星铁本地化数据中查找
  if (game === 'starrail') {
    // 首先尝试在指定语言中查找
    if (language in hsrLocalizationData && hashStr in hsrLocalizationData[language]) {
      return hsrLocalizationData[language][hashStr];
    }
    
    // 优先尝试在中文语言中查找
    if ('zh-cn' in hsrLocalizationData && hashStr in hsrLocalizationData['zh-cn']) {
      return hsrLocalizationData['zh-cn'][hashStr];
    }
    
    // 尝试在其他语言中查找
    for (const lang in hsrLocalizationData) {
      if (lang !== language && lang !== 'zh-cn' && hashStr in hsrLocalizationData[lang]) {
        return hsrLocalizationData[lang][hashStr];
      }
    }
  }
  
  // 对于其他游戏或星铁未找到的情况，使用通用本地化数据
  // 首先尝试在指定语言中查找
  if (language in localizationData && hashStr in localizationData[language]) {
    return localizationData[language][hashStr];
  }
  
  // 优先尝试在中文语言中查找
  if ('zh-cn' in localizationData && hashStr in localizationData['zh-cn']) {
    return localizationData['zh-cn'][hashStr];
  }
  
  // 尝试在其他语言中查找
  for (const lang in localizationData) {
    if (lang !== language && lang !== 'zh-cn' && hashStr in localizationData[lang]) {
      return localizationData[lang][hashStr];
    }
  }
  
  // 处理JSON数字精度问题，尝试查找近似值
  if (typeof hash === 'number') {
    const hashNum = hash;
    
    // 对于星铁游戏，优先在星铁本地化数据中查找近似值
    if (game === 'starrail') {
      // 优先在中文语言中查找近似值
      if ('zh-cn' in hsrLocalizationData) {
        const zhData = hsrLocalizationData['zh-cn'];
        for (const key in zhData) {
          const keyNum = Number(key);
          if (!isNaN(keyNum) && Math.abs(keyNum - hashNum) < 1000) {
            return zhData[key];
          }
        }
      }
      
      // 然后在其他语言中查找近似值
      for (const lang in hsrLocalizationData) {
        if (lang !== language && lang !== 'zh-cn') {
          const langData = hsrLocalizationData[lang];
          for (const key in langData) {
            const keyNum = Number(key);
            if (!isNaN(keyNum) && Math.abs(keyNum - hashNum) < 1000) {
              return langData[key];
            }
          }
        }
      }
    }
    
    // 对于其他游戏或星铁未找到的情况，在通用本地化数据中查找近似值
    // 优先在中文语言中查找近似值
    if ('zh-cn' in localizationData) {
      const zhData = localizationData['zh-cn'];
      for (const key in zhData) {
        const keyNum = Number(key);
        if (!isNaN(keyNum) && Math.abs(keyNum - hashNum) < 1000) {
          return zhData[key];
        }
      }
    }
    
    // 然后在其他语言中查找近似值
    for (const lang in localizationData) {
      if (lang !== language && lang !== 'zh-cn') {
        const langData = localizationData[lang];
        for (const key in langData) {
          const keyNum = Number(key);
          if (!isNaN(keyNum) && Math.abs(keyNum - hashNum) < 1000) {
            return langData[key];
          }
        }
      }
    }
  }
  
  // 如果所有语言中都没有找到，返回原始哈希值
  return hashStr;
}

/**
 * 获取角色名称
 * @param avatarId 角色 ID
 * @param game 游戏类型
 * @param language 语言代码，默认为 zh-cn
 * @param apiData API返回的JSON数据（可选）
 * @returns 角色名称
 */
export function getCharacterName(avatarId: number, game: string = 'genshin', language: string = 'zh-cn', apiData?: unknown): string {
  // 处理星穹铁道游戏的角色名称获取
  if (game === 'starrail') {
    // 步骤1: 从API返回数据或本地缓存中获取角色数据
    let characterData: unknown;
    
    // 优先使用API返回的数据
    if (apiData) {
      const apiDataObj = apiData as Record<string, any>;
      if (apiDataObj.characters) {
        characterData = apiDataObj.characters[avatarId.toString()];
      }
    }
    
    // 如果API数据中没有，使用本地缓存的数据
    if (!characterData) {
      characterData = gameData.starrail?.characters[avatarId.toString()];
    }
    
    // 步骤2: 尝试从honker_characters中获取名称（优先级更高）
    let honkerChar: unknown;
    if (apiData) {
      const apiDataObj = apiData as Record<string, any>;
      if (apiDataObj.honkerCharacters) {
        honkerChar = apiDataObj.honkerCharacters[avatarId.toString()];
      }
    }
    if (!honkerChar && gameData.starrail && gameData.starrail.honkerCharacters) {
      honkerChar = gameData.starrail.honkerCharacters[avatarId.toString()];
    }
    
    // 步骤3: 从honker_characters中提取AvatarName.Hash并翻译
    if (honkerChar) {
      const honkerCharObj = honkerChar as Record<string, any>;
      if (honkerCharObj.AvatarName && honkerCharObj.AvatarName.Hash) {
        const hash = honkerCharObj.AvatarName.Hash;
        const translated = translateHash(hash, language, game);
        if (translated !== hash.toString()) {
          return translated;
        }
      }
    }
    
    // 步骤4: 从角色数据中提取AvatarName.Hash并翻译
    if (characterData) {
      const charObj = characterData as Record<string, any>;
      if (charObj.AvatarName && charObj.AvatarName.Hash) {
        const hash = charObj.AvatarName.Hash;
        const translated = translateHash(hash, language, game);
        if (translated !== hash.toString()) {
          return translated;
        }
      }
      
      // 步骤5: 尝试直接使用name字段
      if (charObj.name) {
        return charObj.name;
      }
    }
    
    // 步骤6: 兜底返回
    return `角色 ${avatarId}`;
  }
  
  // 处理其他游戏的角色名称获取
  let character: unknown;
  
  // 优先使用API返回的数据
  if (apiData) {
    const apiDataObj = apiData as Record<string, any>;
    if (apiDataObj.characters) {
      character = apiDataObj.characters[avatarId.toString()];
    }
  }
  
  // 如果API数据中没有，使用本地缓存的数据
  if (!character) {
    character = gameData[game]?.characters[avatarId.toString()];
  }
  
  if (character) {
    const charObj = character as Record<string, any>;
    if (game === 'genshin' && charObj.NameTextMapHash) {
      return translateHash(charObj.NameTextMapHash, language, game);
    } else if (game === 'zenless' && charObj.name) {
      return charObj.name;
    }
  }
  return `角色 ${avatarId}`;
}

/**
 * 获取星铁遗器套装名称
 * @param setId 套装ID
 * @param language 语言
 * @param apiData API返回的JSON数据（可选）
 * @returns 套装名称
 */
export function getHsrRelicSetName(setId: number, language: string = 'zh-cn', apiData?: unknown): string {
  let relicSet: unknown;
  
  // 优先使用API返回的数据
  if (apiData) {
    const apiDataObj = apiData as Record<string, any>;
    if (apiDataObj.relics && apiDataObj.relics.Sets) {
      const setIdStr = setId.toString();
      relicSet = apiDataObj.relics.Sets[setIdStr];
    }
  }
  
  // 如果API数据中没有，使用本地缓存的数据
  if (!relicSet) {
    const setIdStr = setId.toString();
    relicSet = gameData.starrail.relics?.Sets?.[setIdStr];
  }
  
  if (relicSet) {
    const relicSetObj = relicSet as Record<string, any>;
    if (relicSetObj.Name) {
      // 确保 Name 是字符串类型
      const hash = typeof relicSetObj.Name === 'string' ? relicSetObj.Name : relicSetObj.Name.toString();
    
      // 优先从指定语言的本地化数据中获取
      if (hsrLocalizationData[language] && hsrLocalizationData[language][hash]) {
        return hsrLocalizationData[language][hash];
      }
      // 兜底：使用中文本地化数据
      if (hsrLocalizationData['zh-cn'] && hsrLocalizationData['zh-cn'][hash]) {
        return hsrLocalizationData['zh-cn'][hash];
      }
    }
  }
  return `套装 ${setId}`;
}

/**
 * 获取星铁遗器套装图标
 * @param setId 套装ID
 * @returns 图标URL
 */
export function getHsrRelicSetIcon(setId: number): string {
  // 遍历 Items 查找对应 setId 的 HEAD 部位遗器
  for (const itemId in gameData.starrail.relics?.Items) {
    const item = gameData.starrail.relics?.Items[itemId];
    if (item && item.SetID === setId && item.Type === 'HEAD') {
      // 构建完整的图标URL
      return `https://enka.network${item.Icon}`;
    }
  }
  // 如果没有找到，返回默认图标
  return 'https://enka.network/ui/hsr/SpriteOutput/ItemIcon/RelicIcons/IconRelic_101_1.png';
}

/**
 * 获取星铁遗器图标
 * @param setId 套装ID
 * @param type 部位类型
 * @returns 图标URL
 */
export function getHsrRelicIcon(setId: number, type: string): string {
  // 遍历 Items 查找对应 setId 和 type 的遗器
  for (const itemId in gameData.starrail.relics?.Items) {
    const item = gameData.starrail.relics?.Items[itemId];
    if (item && item.SetID === setId && item.Type === type) {
      // 构建完整的图标URL
      return `https://enka.network${item.Icon}`;
    }
  }
  // 如果没有找到，返回默认图标
  return 'https://enka.network/ui/hsr/SpriteOutput/ItemIcon/RelicIcons/IconRelic_101_1.png';
}

/**
 * 获取星铁光锥信息
 * @param tid 光锥ID
 * @param apiData API返回的JSON数据（可选）
 * @returns 光锥信息对象
 */
export function getHsrLightConeInfo(tid: number, apiData?: any): {
  rarity: number;
  avatarBaseType: string;
  equipmentName: string;
  imagePath: string;
  promotion: Record<string, {
    BaseHP: number;
    BaseHPAdd: number;
    BaseAttack: number;
    BaseAttackAdd: number;
    BaseDefence: number;
    BaseDefenceAdd: number;
  }>;
} | null {
  let lightCone: any;
  
  // 优先使用API返回的数据
  if (apiData && apiData.weapons) {
    lightCone = apiData.weapons[tid.toString()];
  }
  
  // 如果API数据中没有，使用本地缓存的数据
  if (!lightCone) {
    lightCone = gameData.starrail.weapons?.[tid.toString()];
  }
  
  if (lightCone) {
    return {
      rarity: lightCone.Rarity || 3,
      avatarBaseType: lightCone.AvatarBaseType || '',
      equipmentName: lightCone.EquipmentName?.Hash || '',
      imagePath: lightCone.ImagePath || '',
      promotion: lightCone.Promotion || {}
    };
  }
  
  return null;
}

/**
 * 获取星铁光锥名称
 * @param tid 光锥ID
 * @param language 语言
 * @param apiData API返回的JSON数据（可选）
 * @returns 光锥名称
 */
export function getHsrLightConeName(tid: number, language: string = 'zh-cn', apiData?: any): string {
  let lightCone: any;
  
  // 优先使用API返回的数据
  if (apiData && apiData.weapons) {
    lightCone = apiData.weapons[tid.toString()];
  }
  
  // 如果API数据中没有，使用本地缓存的数据
  if (!lightCone) {
    lightCone = gameData.starrail.weapons?.[tid.toString()];
  }
  
  if (lightCone) {
    // 优先使用 EquipmentName.Hash
    if (lightCone.EquipmentName && lightCone.EquipmentName.Hash) {
      const hash = lightCone.EquipmentName.Hash;
      // 优先从指定语言的本地化数据中获取
      if (hsrLocalizationData[language] && hsrLocalizationData[language][hash]) {
        return hsrLocalizationData[language][hash];
      }
      // 兜底：使用中文本地化数据
      if (hsrLocalizationData['zh-cn'] && hsrLocalizationData['zh-cn'][hash]) {
        return hsrLocalizationData['zh-cn'][hash];
      }
    }
    // 兼容旧的 Name 字段
    if (lightCone.Name) {
      const hash = lightCone.Name;
      // 优先从指定语言的本地化数据中获取
      if (hsrLocalizationData[language] && hsrLocalizationData[language][hash]) {
        return hsrLocalizationData[language][hash];
      }
      // 兜底：使用中文本地化数据
      if (hsrLocalizationData['zh-cn'] && hsrLocalizationData['zh-cn'][hash]) {
        return hsrLocalizationData['zh-cn'][hash];
      }
    }
  }
  
  // 直接使用tid作为哈希值查找（兼容旧逻辑）
  if (hsrLocalizationData[language] && hsrLocalizationData[language][tid.toString()]) {
    return hsrLocalizationData[language][tid.toString()];
  }
  if (hsrLocalizationData['zh-cn'] && hsrLocalizationData['zh-cn'][tid.toString()]) {
    return hsrLocalizationData['zh-cn'][tid.toString()];
  }
  
  return `光锥 ${tid}`;
}

/**
 * 获取星铁光锥图标
 * @param tid 光锥ID
 * @param apiData API返回的JSON数据（可选）
 * @returns 图标URL
 */
export function getHsrLightConeIcon(tid: number, apiData?: any): string {
  let lightCone: any;
  
  // 优先使用API返回的数据
  if (apiData && apiData.weapons) {
    lightCone = apiData.weapons[tid.toString()];
  }
  
  // 如果API数据中没有，使用本地缓存的数据
  if (!lightCone) {
    lightCone = gameData.starrail.weapons?.[tid.toString()];
  }
  
  if (lightCone && lightCone.ImagePath) {
    return `https://enka.network${lightCone.ImagePath}`;
  }
  
  // 如果没有找到，返回默认图标
  return 'https://enka.network/ui/hsr/SpriteOutput/LightConeFigures/20000.png';
}

/**
 * 获取星铁角色信息
 * @param avatarId 角色ID
 * @param apiData API返回的JSON数据（可选）
 * @returns 角色信息对象
 */
export function getHsrAvatarInfo(avatarId: number, apiData?: any): {
  name: string;
  avatarSideIconPath: string;
  actionAvatarHeadIconPath: string;
  avatarCutinFrontImgPath: string;
} | null {
  let avatar: any;
  
  // 优先使用API返回的数据
  if (apiData && apiData.characters) {
    avatar = apiData.characters[avatarId.toString()];
  }
  
  // 如果API数据中没有，使用本地缓存的数据
  if (!avatar) {
    avatar = gameData.starrail.characters?.[avatarId.toString()];
  }
  
  if (avatar) {
    return {
      name: avatar.AvatarName?.Hash || '',
      avatarSideIconPath: avatar.AvatarSideIconPath || '',
      actionAvatarHeadIconPath: avatar.ActionAvatarHeadIconPath || '',
      avatarCutinFrontImgPath: avatar.AvatarCutinFrontImgPath || ''
    };
  }
  
  return null;
}

/**
 * 获取星铁角色名称
 * @param avatarId 角色ID
 * @param language 语言
 * @param apiData API返回的JSON数据（可选）
 * @returns 角色名称
 */
export function getHsrAvatarName(avatarId: number, language: string = 'zh-cn', apiData?: any): string {
  const avatarInfo = getHsrAvatarInfo(avatarId, apiData);
  
  if (avatarInfo && avatarInfo.name) {
    // 优先从指定语言的本地化数据中获取
    if (hsrLocalizationData[language] && hsrLocalizationData[language][avatarInfo.name]) {
      return hsrLocalizationData[language][avatarInfo.name];
    }
    // 兜底：使用中文本地化数据
    if (hsrLocalizationData['zh-cn'] && hsrLocalizationData['zh-cn'][avatarInfo.name]) {
      return hsrLocalizationData['zh-cn'][avatarInfo.name];
    }
  }
  
  return `角色 ${avatarId}`;
}

/**
 * 获取星铁角色图标
 * @param avatarId 角色ID
 * @param apiData API返回的JSON数据（可选）
 * @returns 图标URL
 */
export function getHsrAvatarIcon(avatarId: number, apiData?: any): string {
  // 优先使用API返回的headIcon字段
  if (apiData && apiData.headIcon) {
    const headIcon = apiData.headIcon;
    // 从pfps.json中查找对应的图标URL
    if (gameData.starrail.pfps && gameData.starrail.pfps[headIcon]) {
      const iconPath = gameData.starrail.pfps[headIcon].Icon;
      if (iconPath) {
        return `https://enka.network${iconPath}`;
      }
    }
  }
  
  // 如果没有headIcon或在pfps.json中找不到，使用原有逻辑
  const avatarInfo = getHsrAvatarInfo(avatarId, apiData);
  
  if (avatarInfo && avatarInfo.avatarSideIconPath) {
    return `https://enka.network${avatarInfo.avatarSideIconPath}`;
  }
  
  // 如果没有找到，返回默认图标
  return 'https://enka.network/ui/hsr/SpriteOutput/AvatarRoundIcon/1001.png';
}

/**
 * 获取星铁角色头像
 * @param avatarId 角色ID
 * @param apiData API返回的JSON数据（可选）
 * @returns 头像URL
 */
export function getHsrAvatarHeadIcon(avatarId: number, apiData?: any): string {
  const avatarInfo = getHsrAvatarInfo(avatarId, apiData);
  
  if (avatarInfo && avatarInfo.actionAvatarHeadIconPath) {
    return `https://enka.network${avatarInfo.actionAvatarHeadIconPath}`;
  }
  
  // 如果没有找到，返回默认头像
  return 'https://enka.network/ui/hsr/SpriteOutput/AvatarIconTeam/1001B.png';
}

/**
 * 获取星铁角色立绘
 * @param avatarId 角色ID
 * @param apiData API返回的JSON数据（可选）
 * @returns 立绘URL
 */
export function getHsrAvatarCutin(avatarId: number, apiData?: any): string {
  const avatarInfo = getHsrAvatarInfo(avatarId, apiData);
  
  if (avatarInfo && avatarInfo.avatarCutinFrontImgPath) {
    return `https://enka.network${avatarInfo.avatarCutinFrontImgPath}`;
  }
  
  // 如果没有找到，返回默认立绘
  return 'https://enka.network/ui/hsr/SpriteOutput/AvatarDrawCard/1001.png';
}

/**
 * 获取角色英文名
 * @param avatarId 角色 ID
 * @param game 游戏类型
 * @returns 角色英文名
 */
export function getCharacterEnglishName(avatarId: number | undefined, game: string = 'genshin'): string {
  if (!avatarId) return '';
  const character = gameData[game]?.characters[avatarId.toString()];
  if (character) {
    if (game === 'genshin') {
      // 从 SideIconName 中提取英文名
      if (character.SideIconName) {
        const match = character.SideIconName.match(/UI_AvatarIcon_Side_(.*)/);
        if (match && match[1]) {
          return match[1];
        }
      }
      // 尝试从Costumes中提取英文名
      if (character.Costumes) {
        for (const costumeId in character.Costumes) {
          const costume = character.Costumes[costumeId];
          if (costume.icon) {
            const match = costume.icon.match(/UI_AvatarIcon_(.*)/);
            if (match && match[1]) {
              return match[1];
            }
          }
        }
      }
    } else if (game === 'starrail') {
      // 尝试从 honker_characters 中获取英文名
    if (gameData.starrail && gameData.starrail.honkerCharacters && gameData.starrail.honkerCharacters[avatarId.toString()]) {
        const honkerChar = gameData.starrail.honkerCharacters[avatarId.toString()] as { englishName?: string };
        if (honkerChar.englishName) {
          return honkerChar.englishName;
        }
      }
      // 尝试从 englishName 字段获取英文名
      if (character.englishName) {
        return character.englishName;
      }
      // 尝试从 AvatarSideIconPath 中提取英文名
      if (character.AvatarSideIconPath) {
        const match = character.AvatarSideIconPath.match(/AvatarRoundIcon\/(.*)\.png/);
        if (match && match[1]) {
          return match[1];
        }
      }
      // 尝试从 Icon 字段获取英文名
      if (character.Icon) {
        const match = character.Icon.match(/AvatarIcon\/(.*)\.png/);
        if (match && match[1]) {
          return match[1];
        }
      }
      // 尝试从 headIcon 字段获取英文名
      if (character.headIcon) {
        return character.headIcon;
      }
    } else if (game === 'zenless' && character.englishName) {
      return character.englishName;
    }
  }
  // 兜底：返回头像ID作为英文名
  return `avatar_${avatarId}`;
}

/**
 * 翻译装备名称
 * @param nameTextMapHash 装备名称哈希值
 * @param game 游戏类型
 * @param language 语言代码，默认为 zh-cn
 * @returns 装备名称
 */
export function getEquipmentName(nameTextMapHash: string | number | object, game: string = 'genshin', language: string = 'zh-cn'): string {
  // 处理可能的嵌套结构
  if (typeof nameTextMapHash === 'object' && nameTextMapHash !== null) {
    // 尝试获取中文或英文的哈希值
    const hash = (nameTextMapHash as Record<string, any>)['zh-cn'] || (nameTextMapHash as Record<string, any>)['zh'] || (nameTextMapHash as Record<string, any>)['en'] || Object.values(nameTextMapHash)[0];
    return translateHash(hash, language, game);
  }
  

  
  return translateHash(nameTextMapHash, language, game);
}

/**
 * 翻译圣遗物名称
 * @param nameTextMapHash 圣遗物名称哈希值
 * @param game 游戏类型
 * @param language 语言代码，默认为 zh-cn
 * @returns 圣遗物名称
 */
export function getArtifactName(nameTextMapHash: string | number | object, game: string = 'genshin', language: string = 'zh-cn'): string {
  // 处理可能的嵌套结构
  if (typeof nameTextMapHash === 'object' && nameTextMapHash !== null) {
    // 尝试获取中文或英文的哈希值
    const hash = (nameTextMapHash as Record<string, any>)['zh-cn'] || (nameTextMapHash as Record<string, any>)['zh'] || (nameTextMapHash as Record<string, any>)['en'] || Object.values(nameTextMapHash)[0];
    return translateHash(hash, language, game);
  }
  return translateHash(nameTextMapHash, language, game);
}

/**
 * 翻译圣遗物套装名称
 * @param setNameTextMapHash 圣遗物套装名称哈希值
 * @param game 游戏类型
 * @param language 语言代码，默认为 zh-cn
 * @returns 圣遗物套装名称
 */
export function getArtifactSetName(setNameTextMapHash: string | number, game: string = 'genshin', language: string = 'zh-cn'): string {
  return translateHash(setNameTextMapHash, language, game);
}

/**
 * 翻译属性名称
 * @param propId 属性 ID
 * @param game 游戏类型
 * @returns 属性名称
 */
export function getPropertyName(propId: number | string, game: string = 'genshin'): string {
  if (game === 'genshin') {
    const propMap: Record<number | string, string> = {
      1: '基础生命值',
      4: '基础攻击力',
      7: '基础防御力',
      20: '暴击率',
      22: '暴击伤害',
      23: '元素充能效率',
      28: '元素精通',
      30: '物理伤害加成',
      40: '火元素伤害加成',
      41: '雷元素伤害加成',
      42: '水元素伤害加成',
      43: '草元素伤害加成',
      44: '风元素伤害加成',
      45: '岩元素伤害加成',
      46: '冰元素伤害加成',
      // 最终属性（面板显示的汇总值）
      2000: '生命值上限',
      2001: '攻击力',
      2002: '防御力',
      2003: '元素精通', // 有时面板也会取这个 ID
    };
    return propMap[propId] || `属性 ${propId}`;
  } else if (game === 'starrail') {
    // 使用 affixes 数据解析属性
    const affixes = gameData.starrail.affixes;
    if (affixes) {
      // 检查 MainAffix 中的属性
      for (const mainAffixKey in affixes.MainAffix) {
        const mainAffix = affixes.MainAffix[mainAffixKey];
        for (const subKey in mainAffix) {
          const propertyData = mainAffix[subKey];
          if (propertyData.Property === propId) {
            // 根据属性类型返回对应的中文名称
            const propNameMap: Record<string, string> = {
              'HPDelta': '生命值',
              'HPAddedRatio': '生命值百分比',
              'AttackDelta': '攻击力',
              'AttackAddedRatio': '攻击力百分比',
              'DefenceDelta': '防御力',
              'DefenceAddedRatio': '防御力百分比',
              'SpeedDelta': '速度',
              'CriticalChanceBase': '暴击率',
              'CriticalDamageBase': '暴击伤害',
              'BreakDamageAddedRatioBase': '击破特攻',
              'StatusProbabilityBase': '效果命中',
              'StatusResistanceBase': '效果抵抗',
              'SPRatioBase': '能量恢复效率',
              'HealRatioBase': '治疗量加成',
              'PhysicalAddedRatio': '物理属性伤害加成',
              'FireAddedRatio': '火属性伤害加成',
              'IceAddedRatio': '冰属性伤害加成',
              'ThunderAddedRatio': '雷属性伤害加成',
              'WindAddedRatio': '风属性伤害加成',
              'QuantumAddedRatio': '量子属性伤害加成',
              'ImaginaryAddedRatio': '虚数属性伤害加成',
            };
            return propNameMap[propertyData.Property] || `属性 ${propId}`;
          }
        }
      }
      // 检查 SubAffix 中的属性
      for (const subAffixKey in affixes.SubAffix) {
        const subAffix = affixes.SubAffix[subAffixKey];
        for (const subKey in subAffix) {
          const propertyData = subAffix[subKey];
          if (propertyData.Property === propId) {
            // 根据属性类型返回对应的中文名称
            const propNameMap: Record<string, string> = {
              'HPDelta': '生命值',
              'AttackDelta': '攻击力',
              'DefenceDelta': '防御力',
              'HPAddedRatio': '生命值百分比',
              'AttackAddedRatio': '攻击力百分比',
              'DefenceAddedRatio': '防御力百分比',
              'SpeedDelta': '速度',
              'CriticalChanceBase': '暴击率',
              'CriticalDamageBase': '暴击伤害',
              'StatusProbabilityBase': '效果命中',
              'StatusResistanceBase': '效果抵抗',
              'BreakDamageAddedRatioBase': '击破特攻',
            };
            return propNameMap[propertyData.Property] || `属性 ${propId}`;
          }
        }
      }
    }
    // 兜底：使用硬编码映射作为备用
    const propMap: Record<string, string> = {
      'HPDelta': '生命值',
      'HPAddedRatio': '生命值百分比',
      'AttackDelta': '攻击力',
      'AttackAddedRatio': '攻击力百分比',
      'DefenceDelta': '防御力',
      'DefenceAddedRatio': '防御力百分比',
      'SpeedDelta': '速度',
      'CriticalChance': '暴击率',
      'CriticalDamage': '暴击伤害',
      'BreakDamageAddedRatio': '击破特攻',
      'StatusProbability': '效果命中',
      'StatusResistance': '效果抵抗',
      'SPRatioBase': '能量恢复效率',
      'HealExp': '治疗量加成',
      'PhysicalAddedRatio': '物理属性伤害加成',
      'FireAddedRatio': '火属性伤害加成',
      'IceAddedRatio': '冰属性伤害加成',
      'ThunderAddedRatio': '雷属性伤害加成',
      'WindAddedRatio': '风属性伤害加成',
      'QuantumAddedRatio': '量子属性伤害加成',
      'ImaginaryAddedRatio': '虚数属性伤害加成',
    };
    return propMap[propId as string] || `属性 ${propId}`;
  }
  return `属性 ${propId}`;
}

/**
 * 获取角色元素属性
 * @param avatarId 角色 ID
 * @param game 游戏类型
 * @returns 元素属性
 */
export function getCharacterElement(avatarId: number, game: string = 'genshin'): string {
  const character = gameData[game]?.characters[avatarId.toString()];
  if (character) {
    if (game === 'genshin' && character.Element) {
      const elementMap: Record<string, string> = {
        'Electro': 'electro',
        'Pyro': 'pyro',
        'Geo': 'geo',
        'Dendro': 'dendro',
        'Cryo': 'cryo',
        'Hydro': 'hydro',
        'Anemo': 'anemo'
      };
      return elementMap[character.Element] || 'electro';
    } else if (game === 'starrail' && character.element) {
      return character.element;
    } else if (game === 'zenless' && character.element) {
      return character.element;
    }
  }
  return 'electro';
}

/**
 * 获取角色图标路径
 * @param avatarId 角色 ID
 * @param game 游戏类型
 * @returns 角色图标路径对象
 */
export function getCharacterIconPaths(avatarId: number, game: string = 'genshin'): {
  sideIconPath?: string;
  headIconPath?: string;
  cutinPath?: string;
} {
  const character = gameData[game]?.characters[avatarId.toString()];
  if (character) {
    return {
      sideIconPath: character.AvatarSideIconPath,
      headIconPath: character.ActionAvatarHeadIconPath,
      cutinPath: character.AvatarCutinFrontImgPath
    };
  }
  return {};
}

/**
 * 获取角色皮肤图标路径
 * @param avatarId 角色 ID
 * @param skinId 皮肤 ID
 * @param game 游戏类型
 * @returns 皮肤图标路径对象
 */
export function getCharacterSkinPaths(avatarId: number, skinId: string, game: string = 'genshin'): {
  sideIconPath?: string;
  cutinPath?: string;
} {
  const character = gameData[game]?.characters[avatarId.toString()];
  if (character && character.Skins && character.Skins[skinId]) {
    return {
      sideIconPath: character.Skins[skinId].AvatarSideIconPath,
      cutinPath: character.Skins[skinId].AvatarCutinFrontImgPath
    };
  }
  return {};
}

// 初始化加载本地化数据
loadLocalizationData();

// CDN 基础地址
const CDN_BASE = 'https://enka.network/ui';

/**
 * 获取技能图标列表
 * @param characterId 角色 ID
 * @param game 游戏类型
 * @returns 技能图标 URL 列表
 */
export function getSkillIconUrls(characterId: number | string, game: string = 'genshin'): string[] {
  const char = gameData[game]?.characters[String(characterId)];
  if (!char) return [];
  
  if (game === 'genshin' && char.SkillOrder && char.Skills) {
    return char.SkillOrder.map((id: number) => {
      const iconName = (char.Skills as Record<string, string>)[String(id)];
      return `${CDN_BASE}/${iconName}.png`;
    });
  } else if (game === 'starrail' && char.skills) {
    return char.skills.map((skill: { icon: string }) => {
      return `${CDN_BASE}/${skill.icon}.png`;
    });
  }
  return [];
}

/**
 * 获取命座图标列表
 * @param characterId 角色 ID
 * @param game 游戏类型
 * @returns 命座图标 URL 列表
 */
export function getConstellationIconUrls(characterId: number | string, game: string = 'genshin'): string[] {
  const char = gameData[game]?.characters[String(characterId)];
  if (!char) return [];
  
  if (game === 'genshin' && char.Consts) {
    return char.Consts.map((iconName: string) => `${CDN_BASE}/${iconName}.png`);
  } else if (game === 'starrail') {
    // 优先从 ranks.json 中获取命之座图标
    if (gameData.starrail.ranks) {
      const constellationIcons: string[] = [];
      // 星铁命之座有6级，从1到6
      for (let i = 1; i <= 6; i++) {
        // 构建键格式：角色ID+等级数字（如 100101 表示角色1001的第1级命之座）
        const key = `${characterId}0${i}`;
        const rankData = gameData.starrail.ranks[key];
        if (rankData && (rankData as any).IconPath) {
          const iconPath = (rankData as any).IconPath;
          // 构建完整的图标URL
          const iconUrl = `https://enka.network${iconPath}`;
          constellationIcons.push(iconUrl);
        }
      }
      if (constellationIcons.length > 0) {
        return constellationIcons;
      }
    }
    // 如果 ranks.json 中没有，尝试从角色数据的 constellations 字段获取
    if (char.constellations) {
      return char.constellations.map((constellation: { icon: string }) => {
        return `${CDN_BASE}/${constellation.icon}.png`;
      });
    }
  }
  return [];
}

/**
 * 获取游戏数据
 * @param game 游戏类型
 * @returns 游戏数据
 */
export function getGameData(game: string): typeof gameData[typeof game] {
  return gameData[game] || {
    characters: {},
    weapons: {},
    pfps: {}
  };
}

// 导出数据
export { gameData };