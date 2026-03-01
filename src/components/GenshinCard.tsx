import React, { useMemo, useEffect } from 'react';
import { getEquipmentName, getArtifactSetName } from '../utils/localization';

// 💧 生命值 (HP) - 经典心形
export const HpIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
  </svg>
);

// ⚔️ 攻击力 (ATK) - 利剑
export const AtkIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M14.06 9.02l.92.92L5.92 19H5v-.92l9.06-9.06M17.66 3c-.25 0-.51.1-.7.29l-1.83 1.83 3.75 3.75 1.83-1.83c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.2-.2-.45-.29-.71-.29zm-3.6 3.18L3 17.25V21h3.75L17.82 9.93l-3.76-3.75z" />
  </svg>
);

// 🛡️ 防御力 (DEF) - 盾牌
export const DefIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z" />
  </svg>
);

// 🔮 元素精通 (Elemental Mastery) - 交织的星环/魔导元素
export const EmIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2L9.5 9.5L2 12l7.5 2.5L12 22l2.5-7.5L22 12l-7.5-2.5L12 2zm0 13c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3z" />
  </svg>
);

// ⚡ 元素充能效率 (Energy Recharge) - 循环充能闪电
export const ErIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13v4H8l4.5 7v-4H16l-5-7z" />
  </svg>
);

// 🔥 火元素 (Pyro)
export const PyroIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M11.25 2c0 0-5.75 6-5.75 11.5a6.5 6.5 0 0013 0C18.5 8 11.25 2 11.25 2zm1.25 15.5c-2.48 0-4.5-2.02-4.5-4.5 0-1.85 1.13-3.44 2.74-4.15C10.5 10 11 11.25 11 11.25s1.25-1 2.5-2.5c1.1.92 1.5 2.2 1.5 3.25 0 2.48-2.02 4.5-4.5 4.5z" />
  </svg>
);

// 💧 水元素 (Hydro)
export const HydroIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2c0 0-6.5 8-6.5 12.5a6.5 6.5 0 0013 0C18.5 10 12 2 12 2zm0 16c-2.2 0-4-1.8-4-4 0-1.74 1.25-3.6 2.5-4.9.4-.41 1.05-.41 1.45 0 1.25 1.3 2.55 3.16 2.55 4.9 0 2.2-1.8 4-4 4z" />
  </svg>
);

// 🌪️ 风元素 (Anemo)
export const AnemoIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2a10 10 0 100 20 10 10 0 000-20zm-1 16c-1.65 0-3-1.35-3-3s1.35-3 3-3h6c.55 0 1-.45 1-1s-.45-1-1-1H7c-2.21 0-4 1.79-4 4s1.79 4 4 4h4c1.1 0 2 .9 2 2s-.9 2-2 2zm6-6h-4c-1.1 0-2-.9-2-2s.9-2 2-2h3c1.65 0 3 1.35 3 3s-1.35 3-3 3z" />
  </svg>
);

// ⚡ 雷元素 (Electro)
export const ElectroIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M11.5 2L5 13h5.5v9L19 10h-6V2h-1.5zM12 4v5h4l-5 8v-5H7l5-8h2z" />
  </svg>
);

// ❄️ 冰元素 (Cryo)
export const CryoIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2L9 6h6l-3-4zm7 3.5l-2.5 4.5h5L21 8.5l-2-3zM3 8.5l2 3h5L7.5 7 5 5.5l-2 3zm18 7l-2 3h-5l2.5-4.5 2.5 1.5zm-18 0l2.5 1.5L10 12.5H5l-2 3zM12 22l3-4H9l3 4zM10.5 11v2h3v-2h-3z" />
  </svg>
);

// 🔶 岩元素 (Geo)
export const GeoIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2L4 6.5v11L12 22l8-4.5v-11L12 2zm0 3.5l5.5 3v6L12 17.5l-5.5-3v-6L12 5.5zm0 2.5l-3.5 2v3.5l3.5 2 3.5-2V10L12 8z" />
  </svg>
);

// 🌿 草元素 (Dendro)
export const DendroIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2C7 2 3 6 3 12c0 2.1.6 4.1 1.7 5.7L12 22l7.3-4.3c1.1-1.6 1.7-3.6 1.7-5.7 0-6-4-10-9-10zm0 15c-2.8 0-5-2.2-5-5 0-1.7.9-3.3 2.2-4.2C9.5 7 10.7 6.5 12 6.5c2.8 0 5 2.2 5 5s-2.2 5-5 5z" />
  </svg>
);

// ✨ 暴击率 (Crit Rate) - 聚焦靶心
export const CritRateIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm-4-8c0-2.21 1.79-4 4-4s4 1.79 4 4-1.79 4-4 4-4-1.79-4-4z" />
  </svg>
);

// 💥 暴击伤害 (Crit DMG) - 爆发闪电
export const CritDmgIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M7 2v11h3v9l7-12h-4l4-8z" />
  </svg>
);

export interface GenshinCardProps {
  selectedAvatar: any;
  element?: string;
}

// 属性ID与图标、名称映射
const STAT_MAP: Record<string, { icon: React.ReactNode; name: string; type: string }> = {
  FIGHT_PROP_BASE_HP: { icon: <HpIcon />, name: '生命值', type: 'hp' },
  FIGHT_PROP_HP: { icon: <HpIcon />, name: '生命值', type: 'hp' },
  FIGHT_PROP_HP_PERCENT: { icon: <HpIcon />, name: '生命值', type: 'hp' },
  FIGHT_PROP_BASE_ATTACK: { icon: <AtkIcon />, name: '攻击力', type: 'atk' },
  FIGHT_PROP_ATTACK: { icon: <AtkIcon />, name: '攻击力', type: 'atk' },
  FIGHT_PROP_ATTACK_PERCENT: { icon: <AtkIcon />, name: '攻击力', type: 'atk' },
  FIGHT_PROP_BASE_DEFENSE: { icon: <DefIcon />, name: '防御力', type: 'def' },
  FIGHT_PROP_DEFENSE: { icon: <DefIcon />, name: '防御力', type: 'def' },
  FIGHT_PROP_DEFENSE_PERCENT: { icon: <DefIcon />, name: '防御力', type: 'def' },
  FIGHT_PROP_ELEMENT_MASTERY: { icon: <EmIcon />, name: '元素精通', type: 'em' },
  FIGHT_PROP_CRITICAL: { icon: <CritRateIcon />, name: '暴击率', type: 'crit_rate' },
  FIGHT_PROP_CRITICAL_HURT: { icon: <CritDmgIcon />, name: '暴击伤害', type: 'crit_dmg' },
  FIGHT_PROP_CHARGE_EFFICIENCY: { icon: <ErIcon />, name: '元素充能效率', type: 'er' },
  FIGHT_PROP_FIRE_ADD_HURT: { icon: <PyroIcon />, name: '火元素伤害加成', type: 'pyro_dmg' },
  FIGHT_PROP_WATER_ADD_HURT: { icon: <HydroIcon />, name: '水元素伤害加成', type: 'hydro_dmg' },
  FIGHT_PROP_WIND_ADD_HURT: { icon: <AnemoIcon />, name: '风元素伤害加成', type: 'anemo_dmg' },
  FIGHT_PROP_ELEC_ADD_HURT: { icon: <ElectroIcon />, name: '雷元素伤害加成', type: 'electro_dmg' },
  FIGHT_PROP_GRASS_ADD_HURT: { icon: <DendroIcon />, name: '草元素伤害加成', type: 'dendro_dmg' },
  FIGHT_PROP_ICE_ADD_HURT: { icon: <CryoIcon />, name: '冰元素伤害加成', type: 'cryo_dmg' },
  FIGHT_PROP_ROCK_ADD_HURT: { icon: <GeoIcon />, name: '岩元素伤害加成', type: 'geo_dmg' },
  FIGHT_PROP_PHYSICAL_ADD_HURT: { icon: <AtkIcon />, name: '物理伤害加成', type: 'physical_dmg' },
};

const GenshinCard = ({ selectedAvatar, element = 'electro' }: GenshinCardProps) => {
  // 武器数据
  const weapon = useMemo(() => {
    const foundWeapon = selectedAvatar.equipList?.find((item: any) => item.flat.itemType === 'ITEM_WEAPON');
    // 打印武器数据结构，特别是weaponStats
    if (foundWeapon && foundWeapon.flat?.weaponStats) {
      console.log('Weapon Stats:', foundWeapon.flat.weaponStats);
    }
    return foundWeapon;
  }, [selectedAvatar]);

  // 角色属性列表
  const statList = useMemo(() => {
    if (!selectedAvatar.fightPropMap) return [];
    const props = selectedAvatar.fightPropMap;
    
    // 映射数值ID到字符串键
    const idMap: Record<number, string> = {
      1: 'FIGHT_PROP_BASE_HP',
      4: 'FIGHT_PROP_BASE_ATTACK',
      7: 'FIGHT_PROP_BASE_DEFENSE',
      20: 'FIGHT_PROP_CRITICAL',
      22: 'FIGHT_PROP_CRITICAL_HURT',
      23: 'FIGHT_PROP_CHARGE_EFFICIENCY',
      28: 'FIGHT_PROP_ELEMENT_MASTERY',
      30: 'FIGHT_PROP_PHYSICAL_ADD_HURT',
      40: 'FIGHT_PROP_FIRE_ADD_HURT',
      41: 'FIGHT_PROP_ELEC_ADD_HURT',
      42: 'FIGHT_PROP_WATER_ADD_HURT',
      43: 'FIGHT_PROP_GRASS_ADD_HURT',
      44: 'FIGHT_PROP_WIND_ADD_HURT',
      45: 'FIGHT_PROP_ROCK_ADD_HURT',
      46: 'FIGHT_PROP_ICE_ADD_HURT',
      2000: 'FIGHT_PROP_HP',
      2001: 'FIGHT_PROP_ATTACK',
      2002: 'FIGHT_PROP_DEFENSE',
    };
    
    // 反向映射字符串键到数值ID
    const reverseIdMap: Record<string, number> = Object.fromEntries(
      Object.entries(idMap).map(([key, value]) => [value, parseInt(key)])
    );
    
    // 元素伤害加成键
    const elementKeyMap: Record<string, number> = {
      'electro': 41,
      'pyro': 40,
      'hydro': 42,
      'dendro': 43,
      'anemo': 44,
      'geo': 45,
      'cryo': 46
    };
    
    const elementDamageId = elementKeyMap[element] || 41; // 默认雷元素
    const elementKey = idMap[elementDamageId];
    
    return [
      { 
        id: 'FIGHT_PROP_HP', 
        total: Math.round(props[2000] || 0), 
        base: Math.round(props[1] || 0), 
        add: Math.round((props[2000] || 0) - (props[1] || 0)),
        showBaseAdd: true 
      },
      { 
        id: 'FIGHT_PROP_ATTACK', 
        total: Math.round(props[2001] || 0), 
        base: Math.round(props[4] || 0), 
        add: Math.round((props[2001] || 0) - (props[4] || 0)),
        showBaseAdd: true 
      },
      { 
        id: 'FIGHT_PROP_DEFENSE', 
        total: Math.round(props[2002] || 0), 
        base: Math.round(props[7] || 0), 
        add: Math.round((props[2002] || 0) - (props[7] || 0)),
        showBaseAdd: true 
      },
      { 
        id: 'FIGHT_PROP_CRITICAL', 
        total: ((props[20] || 0) * 100).toFixed(1) + '%', 
        base: '0', 
        add: ((props[20] || 0) * 100).toFixed(1) + '%',
        showBaseAdd: false 
      },
      { 
        id: 'FIGHT_PROP_CRITICAL_HURT', 
        total: ((props[22] || 0) * 100).toFixed(1) + '%', 
        base: '0', 
        add: ((props[22] || 0) * 100).toFixed(1) + '%',
        showBaseAdd: false 
      },
      { 
        id: 'FIGHT_PROP_CHARGE_EFFICIENCY', 
        total: ((props[23] || 1) * 100).toFixed(1) + '%', 
        base: '100%', 
        add: (((props[23] || 1) - 1) * 100).toFixed(1) + '%',
        showBaseAdd: false 
      },
      { 
        id: 'FIGHT_PROP_ELEMENT_MASTERY', 
        total: Math.round(props[28] || 0), 
        base: 0, 
        add: Math.round(props[28] || 0),
        showBaseAdd: false 
      },
      // 元素伤害加成 - 只渲染对应元素的伤害加成
      { 
        id: elementKey, 
        total: ((props[elementDamageId] || 0) * 100).toFixed(1) + '%', 
        base: '0', 
        add: ((props[elementDamageId] || 0) * 100).toFixed(1) + '%',
        showBaseAdd: false 
      },

    ].filter(item => item.total);
  }, [selectedAvatar, element]);

  // 圣遗物套装统计
  const artifactSetCount = useMemo(() => {
    const setMap: Record<string, number> = {};
    const artifacts = selectedAvatar.equipList?.filter((item: any) => item.flat.itemType === 'ITEM_RELIQUARY') || [];
    artifacts.forEach((artifact: any) => {
      const setId = artifact.flat.setNameTextMapHash;
      if (setId) setMap[setId] = (setMap[setId] || 0) + 1;
    });
    return Object.entries(setMap)
      .map(([setId, count]) => ({
        name: getArtifactSetName(setId),
        count,
      }))
      .filter(item => item.count >= 2);
  }, [selectedAvatar]);

  // 添加联动悬浮效果的事件处理
  useEffect(() => {
    const handleMouseEnter = (e: Event) => {
      const target = e.target as HTMLElement;
      const statType = target.closest('[data-stat-type]')?.getAttribute('data-stat-type');
      if (statType) {
        // 为同类型的所有属性元素添加hover类
        document.querySelectorAll(`[data-stat-type="${statType}"]`).forEach(element => {
          element.classList.add('hovered');
        });
      }
    };

    const handleMouseLeave = (e: Event) => {
      const target = e.target as HTMLElement;
      const statType = target.closest('[data-stat-type]')?.getAttribute('data-stat-type');
      if (statType) {
        // 移除同类型所有属性元素的hover类
        document.querySelectorAll(`[data-stat-type="${statType}"]`).forEach(element => {
          element.classList.remove('hovered');
        });
      }
    };

    // 为所有属性元素添加事件监听器
    const statElements = document.querySelectorAll('[data-stat-type]');
    statElements.forEach(element => {
      element.addEventListener('mouseenter', handleMouseEnter as EventListener);
      element.addEventListener('mouseleave', handleMouseLeave as EventListener);
    });

    // 清理事件监听器
    return () => {
      statElements.forEach(element => {
        element.removeEventListener('mouseenter', handleMouseEnter as EventListener);
        element.removeEventListener('mouseleave', handleMouseLeave as EventListener);
      });
    };
  }, [statList, weapon]);

  return (
    <>
      {/* 武器卡片 */}
      {weapon && (
        <div className="weapon-card-new">
          <div className="weapon-header">
            <div className="weapon-icon-new">
              <img 
                src={`https://enka.network/ui/${weapon.flat.icon}.png`} 
                alt={getEquipmentName(weapon.itemId)}
                onError={(e) => (e.target as HTMLImageElement).style.display = 'none'}
              />
            </div>
            <div className="weapon-name-info">
              <h3 className="weapon-name">{getEquipmentName(weapon.flat.nameTextMapHash)}</h3>
              <div className="weapon-star-rank">
                {Array.from({ length: weapon.flat.rankLevel || 0 }).map((_, i) => (
                  <span key={i} className="star-icon">★</span>
                ))}
              </div>
              <div className="weapon-level-refine">
                <span>Lv. {weapon.weapon?.level || 0} / 90</span>
                <span>R{weapon.weapon?.affixMap ? Object.values(weapon.weapon.affixMap)[0] + 1 : 1}</span>
              </div>
            </div>
          </div>
          <div className="weapon-stats">
            <div className="weapon-stat-item" data-stat-type="atk">
              <span className="weapon-stat-icon"><AtkIcon /></span>
              <span className="weapon-stat-value">{weapon.flat.weaponStats?.[0]?.statValue || 0}</span>
            </div>
            {weapon.flat.weaponStats?.[1] && (
              <div 
                className="weapon-stat-item" 
                data-stat-type={STAT_MAP[weapon.flat.weaponStats[1].appendPropId]?.type || 'unknown'}
              >
                <span className="weapon-stat-icon">
                  {STAT_MAP[weapon.flat.weaponStats[1].appendPropId]?.icon || <CritRateIcon />}
                </span>
                <span className="weapon-stat-value">
                  {weapon.flat.weaponStats[1].statValue}{weapon.flat.weaponStats[1].appendPropId?.includes('PERCENT') ? '%' : ''}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 属性面板 */}
      <div className="stats-panel">
        <h3 className="stats-panel-title">基础属性</h3>
        {statList.map((stat) => {
          const statInfo = STAT_MAP[stat.id] || { icon: '📊', name: '属性', type: 'unknown' };
          return (
            <div key={stat.id} className="stat-row-new" data-stat-type={statInfo.type}>
              <div className="stat-info">
                <span className="stat-icon">{statInfo.icon}</span>
                <span className="stat-name-new">{statInfo.name}</span>
              </div>
              <div className="stat-value-wrapper">
                <span className="stat-total-new">{stat.total}</span>
                {stat.showBaseAdd && (
                  <span className="stat-base-add-new">
                    {stat.base} <span className="stat-add-new">+{stat.add}</span>
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 圣遗物套装信息 */}
      {artifactSetCount.length > 0 && (
        <div className="artifact-set-info">
          <div className="set-name">
            {artifactSetCount.map(set => set.name).join(' · ')}
          </div>
          <div className="set-count">
            {artifactSetCount
              .map(set => {
                // 数字向下取偶数，1不显示
                const displayCount = set.count === 1 ? '' : Math.floor(set.count / 2) * 2;
                return displayCount ? displayCount : '';
              })
              .filter(Boolean)
              .join(' + ')}
          </div>
        </div>
      )}
    </>
  );
};

export default GenshinCard;