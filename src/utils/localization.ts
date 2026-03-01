// 本地化数据缓存
let localizationData: Record<string, Record<string, string>> = {};
let hsrLocalizationData: Record<string, Record<string, string>> = {};
const gameData: Record<string, {
  characters: Record<string, any>;
  weapons: Record<string, any>;
  artifacts?: Record<string, any>;
  relics?: Record<string, any>;
  equipments?: Record<string, any>;
  pfps: Record<string, any>;
  honkerAvatars?: Record<string, any>;
  honkerCharacters?: Record<string, any>;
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
    relics: {},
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
    // 使用默认映射作为 fallback
    localizationData = {
      'zh-cn': {
        '3755004051': '雷电将军',
        '1070740759': '温迪',
        '1775882679': '刻晴'
      }
    };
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
 * @returns 角色名称
 */
export function getCharacterName(avatarId: number, game: string = 'genshin', language: string = 'zh-cn'): string {
  // 特殊处理：对于星铁角色1407，直接返回"遐蝶"
  if (game === 'starrail' && avatarId === 1407) {
    return "遐蝶";
  }
  
  const character = gameData[game]?.characters[avatarId.toString()];
  if (character) {
    if (game === 'genshin' && character.NameTextMapHash) {
      return translateHash(character.NameTextMapHash, language, game);
    } else if (game === 'starrail') {
      // 尝试从 honker_characters 中获取名称
      if (gameData.starrail && gameData.starrail.honkerCharacters && gameData.starrail.honkerCharacters[avatarId.toString()]) {
        const honkerChar = gameData.starrail.honkerCharacters[avatarId.toString()];
        if (honkerChar.AvatarName && honkerChar.AvatarName.Hash) {
          const hash = honkerChar.AvatarName.Hash;
          // 尝试直接翻译哈希值
          const translated = translateHash(hash, language, game);
          // 如果翻译成功，返回翻译结果
          if (translated !== hash.toString()) {
            return translated;
          }
        }
      }
      // 尝试从 AvatarName.Hash 中获取名称
      if (character.AvatarName && character.AvatarName.Hash) {
        const hash = character.AvatarName.Hash;
        // 尝试直接翻译哈希值
        const translated = translateHash(hash, language, game);
        // 如果翻译成功，返回翻译结果
        if (translated !== hash.toString()) {
          return translated;
        }
      }
      // 尝试从 name 字段获取名称
      if (character.name) {
        return character.name;
      }
    } else if (game === 'zenless' && character.name) {
      return character.name;
    }
  }
  return `角色 ${avatarId}`;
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
        const honkerChar = gameData.starrail.honkerCharacters[avatarId.toString()];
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
  
  if (game === 'genshin' && char.SkillOrder) {
    return char.SkillOrder.map((id: number) => {
      const iconName = char.Skills[String(id)];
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
  } else if (game === 'starrail' && char.constellations) {
    return char.constellations.map((constellation: { icon: string }) => {
      return `${CDN_BASE}/${constellation.icon}.png`;
    });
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