// 本地化数据缓存
let localizationData: Record<string, Record<string, string>> = {};
let charactersData: any = {};
let pfpsData: any = {};

/**
 * 加载本地化文件
 */
export async function loadLocalizationData() {
  try {
    console.log('开始加载本地化文件...');
    
    // 加载原神的中文本地化文件
    const giLocsResponse = await fetch('/API-docs/store/gi/locs.json');
    console.log('gi/locs.json 响应状态:', giLocsResponse.status);
    if (giLocsResponse.ok) {
      const giLocsData = await giLocsResponse.json();
      localizationData = giLocsData;
      console.log('gi/locs.json 加载成功，包含', Object.keys(localizationData).length, '种语言');
      console.log('支持的语言:', Object.keys(localizationData));
      // 检查本地化数据的结构
      if ('zh-cn' in localizationData) {
        const zhData = localizationData['zh-cn'];
        console.log('中文本地化数据包含', Object.keys(zhData).length, '个条目');
        // 检查几个示例哈希值
        const testHashes = ['3755004051', '1070740759', '1775882679', '3024507506'];
        testHashes.forEach(hash => {
          console.log(`哈希值 ${hash} 的翻译:`, zhData[hash] || '未找到');
        });
      }
    }
    
    // 加载通用本地化文件作为补充
    const locResponse = await fetch('/API-docs/store/loc.json');
    console.log('loc.json 响应状态:', locResponse.status);
    if (locResponse.ok) {
      const locData = await locResponse.json();
      // 合并数据，优先使用 gi/locs.json 中的数据
      // 补充英文数据
      if (!localizationData['en']) {
        localizationData['en'] = locData.en || {};
      }
      // 补充中文数据
      if (!localizationData['zh-cn']) {
        localizationData['zh-cn'] = locData['zh-cn'] || {};
      } else {
        // 合并中文数据，优先使用 gi/locs.json 中的数据
        localizationData['zh-cn'] = {
          ...localizationData['zh-cn'],
          ...locData['zh-cn']
        };
      }
      console.log('loc.json 加载成功，作为数据补充');
    }
    
    // 加载 characters.json 文件
    const charactersResponse = await fetch('/API-docs/store/characters.json');
    console.log('characters.json 响应状态:', charactersResponse.status);
    if (charactersResponse.ok) {
      charactersData = await charactersResponse.json();
      console.log('characters.json 加载成功，包含', Object.keys(charactersData).length, '个角色');
      // 检查几个示例角色
      const testCharacters = ['10000002', '10000003', '10000006'];
      testCharacters.forEach(id => {
        const char = charactersData[id];
        if (char) {
          console.log(`角色 ${id} 的 NameTextMapHash:`, char.NameTextMapHash);
        } else {
          console.log(`角色 ${id} 未找到`);
        }
      });
    }
    
    // 加载 pfps.json 文件
    const pfpsResponse = await fetch('/API-docs/store/gi/pfps.json');
    console.log('pfps.json 响应状态:', pfpsResponse.status);
    if (pfpsResponse.ok) {
      pfpsData = await pfpsResponse.json();
      console.log('pfps.json 加载成功，包含', Object.keys(pfpsData).length, '个头像');
      // 检查几个示例头像
      const testPfps = ['10200', '1', '2'];
      testPfps.forEach(id => {
        const pfp = pfpsData[id];
        if (pfp) {
          console.log(`头像 ${id} 的 IconPath:`, pfp.IconPath);
        } else {
          console.log(`头像 ${id} 未找到`);
        }
      });
    }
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
    charactersData = {};
  }
}

/**
 * 翻译文本哈希值
 * @param hash 文本哈希值
 * @param language 语言代码，默认为 zh-cn
 * @returns 翻译后的文本
 */
export function translateHash(hash: string | number, language: string = 'zh-cn'): string {
  const hashStr = hash.toString();
  console.log('翻译哈希值:', hashStr, '语言:', language);
  
  // 首先尝试在指定语言中查找
  if (language in localizationData && hashStr in localizationData[language]) {
    const result = localizationData[language][hashStr];
    console.log('翻译结果:', result);
    return result;
  }
  
  // 如果指定语言中没有找到，尝试在其他语言中查找
  for (const lang in localizationData) {
    if (hashStr in localizationData[lang]) {
      const result = localizationData[lang][hashStr];
      console.log('在其他语言中找到翻译:', result);
      return result;
    }
  }
  
  // 如果所有语言中都没有找到，返回原始哈希值
  console.log('所有语言中都没有找到翻译，返回原始哈希值');
  return hashStr;
}

/**
 * 获取角色名称
 * @param avatarId 角色 ID
 * @param language 语言代码，默认为 zh-cn
 * @returns 角色名称
 */
export function getCharacterName(avatarId: number, language: string = 'zh-cn'): string {
  console.log('获取角色名称，ID:', avatarId);
  const character = charactersData[avatarId.toString()];
  console.log('角色数据:', character);
  if (character && character.NameTextMapHash) {
    console.log('角色 NameTextMapHash:', character.NameTextMapHash);
    return translateHash(character.NameTextMapHash, language);
  }
  console.log('角色数据不存在或没有 NameTextMapHash');
  return `角色 ${avatarId}`;
}

/**
 * 获取角色英文名
 * @param avatarId 角色 ID
 * @returns 角色英文名
 */
export function getCharacterEnglishName(avatarId: number | undefined): string {
  if (!avatarId) return '';
  const character = charactersData[avatarId.toString()];
  if (character) {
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
  }
  return '';
}

/**
 * 翻译装备名称
 * @param nameTextMapHash 装备名称哈希值
 * @param language 语言代码，默认为 zh-cn
 * @returns 装备名称
 */
export function getEquipmentName(nameTextMapHash: string | number, language: string = 'zh-cn'): string {
  // 处理可能的嵌套结构
  if (typeof nameTextMapHash === 'object' && nameTextMapHash !== null) {
    // 尝试获取中文或英文的哈希值
    const hash = nameTextMapHash['zh-cn'] || nameTextMapHash['zh'] || nameTextMapHash['en'] || Object.values(nameTextMapHash)[0];
    return translateHash(hash, language);
  }
  return translateHash(nameTextMapHash, language);
}

/**
 * 翻译圣遗物名称
 * @param nameTextMapHash 圣遗物名称哈希值
 * @param language 语言代码，默认为 zh-cn
 * @returns 圣遗物名称
 */
export function getArtifactName(nameTextMapHash: string | number, language: string = 'zh-cn'): string {
  // 处理可能的嵌套结构
  if (typeof nameTextMapHash === 'object' && nameTextMapHash !== null) {
    // 尝试获取中文或英文的哈希值
    const hash = nameTextMapHash['zh-cn'] || nameTextMapHash['zh'] || nameTextMapHash['en'] || Object.values(nameTextMapHash)[0];
    return translateHash(hash, language);
  }
  return translateHash(nameTextMapHash, language);
}

/**
 * 翻译圣遗物套装名称
 * @param setNameTextMapHash 圣遗物套装名称哈希值
 * @param language 语言代码，默认为 zh-cn
 * @returns 圣遗物套装名称
 */
export function getArtifactSetName(setNameTextMapHash: string | number, language: string = 'zh-cn'): string {
  return translateHash(setNameTextMapHash, language);
}

/**
 * 翻译属性名称
 * @param propId 属性 ID
 * @returns 属性名称
 */
export function getPropertyName(propId: number): string {
  const propMap: Record<number, string> = {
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
}

/**
 * 获取角色元素属性
 * @param avatarId 角色 ID
 * @returns 元素属性（electro, pyro, geo, dendro, cryo, hydro, anemo）
 */
export function getCharacterElement(avatarId: number): 'electro' | 'pyro' | 'geo' | 'dendro' | 'cryo' | 'hydro' | 'anemo' {
  const character = charactersData[avatarId.toString()];
  if (character && character.Element) {
    const elementMap: Record<string, 'electro' | 'pyro' | 'geo' | 'dendro' | 'cryo' | 'hydro' | 'anemo'> = {
      'Electro': 'electro',
      'Pyro': 'pyro',
      'Geo': 'geo',
      'Dendro': 'dendro',
      'Cryo': 'cryo',
      'Hydro': 'hydro',
      'Anemo': 'anemo'
    };
    return elementMap[character.Element] || 'electro';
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
 * @returns 技能图标 URL 列表
 */
export function getSkillIconUrls(characterId: number | string): string[] {
  const char = charactersData[String(characterId)];
  if (!char || !char.SkillOrder) return [];
  
  return char.SkillOrder.map((id: number) => {
    const iconName = char.Skills[String(id)];
    return `${CDN_BASE}/${iconName}.png`;
  });
}

/**
 * 获取命座图标列表
 * @param characterId 角色 ID
 * @returns 命座图标 URL 列表
 */
export function getConstellationIconUrls(characterId: number | string): string[] {
  const char = charactersData[String(characterId)];
  if (!char || !char.Consts) return [];
  
  return char.Consts.map((iconName: string) => `${CDN_BASE}/${iconName}.png`);
}

// 导出数据
export { charactersData, pfpsData };