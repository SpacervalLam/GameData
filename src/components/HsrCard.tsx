import React, { useMemo, useEffect } from 'react';
import { formatHsrValue, parseHsrRelics } from '../api/enkaApi';
import { getCharacterName } from '../utils/localization';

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

// ⚡ 速度 (Speed) - 闪电
export const SpeedIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M13.5 7H15v10h-1.5V7zm-7 0H8v10H6.5V7zm11 0h1.5v10H21V7z" />
  </svg>
);

// ✨ 暴击率 (Crit Rate) - 聚焦靶心
export const CritRateIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8-8-3.58-8-8-8zm-4-8c0-2.21 1.79-4 4-4s4 1.79 4 4-1.79 4-4 4-4-1.79-4-4z" />
  </svg>
);

// 💥 暴击伤害 (Crit DMG) - 爆发闪电
export const CritDmgIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M7 2v11h3v9l7-12h-4l4-8z" />
  </svg>
);

// 🔮 击破特攻 (Break Damage) - 破碎图标
export const BreakDamageIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-5-9h10v2H7z" />
  </svg>
);

// 🎯 效果命中 (Status Probability) - 靶心
export const StatusProbabilityIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.94-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" />
  </svg>
);

// 🛡️ 效果抵抗 (Status Resistance) - 盾牌
export const StatusResistanceIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2L4 6.5v11L12 22l8-4.5v-11L12 2zm0 3.5l5.5 3v6L12 17.5l-5.5-3v-6L12 5.5zm0 2.5l-3.5 2v3.5l3.5 2 3.5-2V11l-3.5-2z" />
  </svg>
);

// 🔋 能量恢复效率 (Energy Recharge) - 电池
export const EnergyRechargeIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zm6.93 6h-2.95c-.32-1.25-.78-2.45-1.38-3.56 1.84.63 3.37 1.91 4.33 3.56zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2 0 .68.06 1.34.14 2H4.26zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56-1.84-.63-3.37-1.9-4.33-3.56zm2.95-8H5.08c.96-1.66 2.49-2.93 4.33-3.56C8.81 5.55 8.35 6.75 8.03 8zM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96zM14.34 14H9.66c-.09-.66-.16-1.32-.16-2 0-.68.07-1.35.16-2h4.68c.09.65.16 1.32.16 2 0 .68-.07 1.34-.16 2zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95c-.96 1.65-2.49 2.93-4.33 3.56zM16.36 14c.08-.66.14-1.32.14-2 0-.68-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2h-3.38z" />
  </svg>
);

// 💖 治疗量加成 (Heal Exp) - 心形
export const HealExpIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
  </svg>
);

// 元素伤害加成图标
export const ElementDamageIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z" />
  </svg>
);

interface Property {
  type: string;
  value: number;
  added: number;
}

interface Relic {
  slot: number;
  level: number;
  rarity: number;
  setName: string;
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
  icon?: string;
}

interface HsrCardProps {
  selectedAvatar: {
    avatarId: number;
    level: number;
    rank: number;
    equipment?: any;
    relicList?: any[];
    detailInfo?: any;
    properties?: Property[];
  };
}

// 属性ID与图标、名称映射
const STAT_MAP: Record<string, { icon: React.ReactNode; name: string; type: string }> = {
  HPDelta: { icon: <HpIcon />, name: '生命值', type: 'hp' },
  HPAddedRatio: { icon: <HpIcon />, name: '生命值百分比', type: 'hp' },
  AttackDelta: { icon: <AtkIcon />, name: '攻击力', type: 'atk' },
  AttackAddedRatio: { icon: <AtkIcon />, name: '攻击力百分比', type: 'atk' },
  DefenceDelta: { icon: <DefIcon />, name: '防御力', type: 'def' },
  DefenceAddedRatio: { icon: <DefIcon />, name: '防御力百分比', type: 'def' },
  SpeedDelta: { icon: <SpeedIcon />, name: '速度', type: 'speed' },
  CriticalChance: { icon: <CritRateIcon />, name: '暴击率', type: 'crit_rate' },
  CriticalDamage: { icon: <CritDmgIcon />, name: '暴击伤害', type: 'crit_dmg' },
  BreakDamageAddedRatio: { icon: <BreakDamageIcon />, name: '击破特攻', type: 'break_damage' },
  StatusProbability: { icon: <StatusProbabilityIcon />, name: '效果命中', type: 'status_probability' },
  StatusResistance: { icon: <StatusResistanceIcon />, name: '效果抵抗', type: 'status_resistance' },
  SPRatioBase: { icon: <EnergyRechargeIcon />, name: '能量恢复效率', type: 'energy_recharge' },
  HealExp: { icon: <HealExpIcon />, name: '治疗量加成', type: 'heal_exp' },
  PhysicalAddedRatio: { icon: <ElementDamageIcon />, name: '物理属性伤害加成', type: 'physical_damage' },
  FireAddedRatio: { icon: <ElementDamageIcon />, name: '火属性伤害加成', type: 'fire_damage' },
  IceAddedRatio: { icon: <ElementDamageIcon />, name: '冰属性伤害加成', type: 'ice_damage' },
  ThunderAddedRatio: { icon: <ElementDamageIcon />, name: '雷属性伤害加成', type: 'thunder_damage' },
  WindAddedRatio: { icon: <ElementDamageIcon />, name: '风属性伤害加成', type: 'wind_damage' },
  QuantumAddedRatio: { icon: <ElementDamageIcon />, name: '量子属性伤害加成', type: 'quantum_damage' },
  ImaginaryAddedRatio: { icon: <ElementDamageIcon />, name: '虚数属性伤害加成', type: 'imaginary_damage' },
};

const HsrCard: React.FC<HsrCardProps> = ({ selectedAvatar }) => {
  if (!selectedAvatar) return null;

  const { level, rank, equipment, relicList, detailInfo, properties, avatarId } = selectedAvatar;
  
  // 处理遗器数据
  const parsedRelics: Relic[] = relicList ? parseHsrRelics(relicList) : [];

  // 遗器套装统计
  const relicSetCount = useMemo(() => {
    const setMap: Record<string, number> = {};
    parsedRelics.forEach(relic => {
      if (relic.setName) {
        setMap[relic.setName] = (setMap[relic.setName] || 0) + 1;
      }
    });
    return Object.entries(setMap)
      .map(([setName, count]) => ({
        name: setName,
        count,
      }))
      .filter(item => item.count >= 2);
  }, [parsedRelics]);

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
  }, [properties]);

  return (
    <div className="avatar-detail-card">
      {/* 角色基础信息 */}
      <div className="avatar-detail-header">
        <h3 className="avatar-detail-name">
          {getCharacterName(avatarId, 'starrail')}
          <span className="avatar-detail-lv">Lv.{level || 0}</span>
        </h3>
        <div className="avatar-detail-meta">
          <span>星魂：{rank || 0}</span>
        </div>
      </div>

      {/* 光锥卡片 */}
      {equipment && (
        <div className="weapon-card-new">
          <div className="weapon-header">
            <div className="weapon-icon-new">
              {equipment._flat && equipment._flat.icon && (
                <img 
                  src={`https://enka.network/ui/${equipment._flat.icon}.png`} 
                  alt="光锥图标"
                  onError={(e) => (e.target as HTMLImageElement).style.display = 'none'}
                />
              )}
            </div>
            <div className="weapon-name-info">
              <h3 className="weapon-name">{equipment._flat && equipment._flat.name ? equipment._flat.name : '光锥'}</h3>
              <div className="weapon-star-rank">
                {Array.from({ length: equipment._flat?.rank || 0 }).map((_, i) => (
                  <span key={i} className="star-icon">★</span>
                ))}
              </div>
              <div className="weapon-level-refine">
                <span>Lv. {equipment.level || 0} / 80</span>
                <span>叠影：{equipment.rank || 0} 阶</span>
              </div>
            </div>
          </div>
          {equipment._flat && equipment._flat.props && (
            <div className="weapon-stats">
              {equipment._flat.props.map((prop: any, index: number) => {
                const statInfo = STAT_MAP[prop.type] || { icon: <AtkIcon />, name: '属性', type: 'unknown' };
                return (
                  <div key={index} className="weapon-stat-item" data-stat-type={statInfo.type}>
                    <span className="weapon-stat-icon">{statInfo.icon}</span>
                    <span className="weapon-stat-value">{formatHsrValue(prop.type, prop.value)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 详情主体布局 */}
      <div className="avatar-detail-content">
        {/* 中间：角色属性 */}
        <div className="avatar-detail-attrs">
          <h4>基础属性</h4>
          <div className="attrs-grid">
            <div className="attr-item" data-stat-type="world_level">
              <span className="attr-name">世界等级</span>
              <div className="attr-value-group">
                <span className="attr-total">{detailInfo?.worldLevel || 0}</span>
              </div>
            </div>
            <div className="attr-item" data-stat-type="rank">
              <span className="attr-name">星魂</span>
              <div className="attr-value-group">
                <span className="attr-total">{rank || 0}</span>
              </div>
            </div>
            {/* 解析并显示星铁属性 */}
            {properties && Array.isArray(properties) && properties.map((prop, index) => {
              const statInfo = STAT_MAP[prop.type] || { icon: <AtkIcon />, name: prop.type, type: 'unknown' };
              const total = (prop.value || 0) + (prop.added || 0);
              
              return (
                <div key={`${prop.type}-${index}`} className="attr-item" data-stat-type={statInfo.type}>
                  <div className="attr-info">
                    <span className="attr-icon">{statInfo.icon}</span>
                    <span className="attr-name">{statInfo.name}</span>
                  </div>
                  <div className="attr-value-group">
                    {/* 总属性值（主显示） */}
                    <span className="attr-total">{formatHsrValue(prop.type, total)}</span>
                    {/* 基础值和差值（仅需拆分的属性显示） */}
                    {prop.added !== 0 && (
                      <div className="attr-base-add">
                        <span className="attr-base">{Math.floor(prop.value || 0)}</span>
                        <span className="attr-add">{prop.added > 0 ? '+' : ''}{Math.floor(prop.added)}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 右侧：遗器 */}
        <div className="avatar-detail-equip">
          <h4>遗器</h4>
          {/* 遗器套装信息 */}
          {relicSetCount.length > 0 && (
            <div className="artifact-set-info">
              <div className="set-name">
                {relicSetCount.map(set => set.name).join(' · ')}
              </div>
              <div className="set-count">
                {relicSetCount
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
          <div className="artifacts-grid">
            {parsedRelics.map((relic, index) => {
              return (
                <div key={index} className="artifact-card">
                  <div className="artifact-icon">
                    {relic.icon && (
                      <img 
                        src={`https://enka.network/ui/${relic.icon}.png`} 
                        alt="遗器图标"
                        onError={(e) => (e.target as HTMLImageElement).style.display = 'none'}
                      />
                    )}
                  </div>
                  <div className="artifact-info">
                    <p className="artifact-level">+{relic.level}</p>
                    <div className="artifact-mains">
                      <p className="main-stat">
                        {relic.mainProp.name}: 
                        {relic.mainProp.value}
                      </p>
                    </div>
                    <div className="artifact-substats">
                      {relic.subProps.map((sub, subIndex) => (
                        <p key={subIndex} className="sub-stat">
                          {sub.name}: 
                          {sub.value}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default HsrCard;