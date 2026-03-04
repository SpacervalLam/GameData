import React, { useState, useEffect } from 'react';
import { parseHsrRelics } from '../api/api';
import { translateHash, getHsrLightConeIcon } from '../utils/localization';

// 属性图标组件
export const HpIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
  </svg>
);
export const AtkIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M14.06 9.02l.92.92L5.92 19H5v-.92l9.06-9.06M17.66 3c-.25 0-.51.1-.7.29l-1.83 1.83 3.75 3.75 1.83-1.83c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.2-.2-.45-.29-.71-.29zm-3.6 3.18L3 17.25V21h3.75L17.82 9.93l-3.76-3.75z" />
  </svg>
);
export const DefIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z" />
  </svg>
);
export const SpeedIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M13 2.05v3.03c3.39.49 6 3.39 6 6.92 0 .9-.18 1.74-.48 2.54l2.6 1.53c.56-1.24.88-2.62.88-4.07 0-5.18-3.95-9.45-9-9.95zM12 19c-3.87 0-7-3.13-7-7 0-3.53 2.61-6.43 6-6.92V2.05C5.94 2.55 2 6.81 2 12c0 5.52 4.48 10 10 10 3.7 0 6.93-2.02 8.66-5.01l-2.57-1.53C16.65 17.98 14.48 19 12 19zm1.5-12h-3v3h-3v3h3v3h3v-3h3v-3h-3V7z" />
  </svg>
);
export const CritRateIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8-8-3.58-8-8-8zm-4-8c0-2.21 1.79-4 4-4s4 1.79 4 4-1.79 4-4 4-4-1.79-4-4z" />
  </svg>
);
export const CritDmgIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M7 2v11h3v9l7-12h-4l4-8z" />
  </svg>
);
export const BreakDamageIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-5-9h10v2H7z" />
  </svg>
);
export const StatusProbabilityIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.94-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" />
  </svg>
);
export const StatusResistanceIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2L4 6.5v11L12 22l8-4.5v-11L12 2zm0 3.5l5.5 3v6L12 17.5l-5.5-3v-6L12 5.5zm0 2.5l-3.5 2v3.5l3.5 2 3.5-2V11l-3.5-2z" />
  </svg>
);
export const EnergyRechargeIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zm6.93 6h-2.95c-.32-1.25-.78-2.45-1.38-3.56 1.84.63 3.37 1.91 4.33 3.56zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2 0 .68.06 1.34.14 2H4.26zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56-1.84-.63-3.37-1.9-4.33-3.56zm2.95-8H5.08c.96-1.66 2.49-2.93 4.33-3.56C8.81 5.55 8.35 6.75 8.03 8zM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96zM14.34 14H9.66c-.09-.66-.16-1.32-.16-2 0-.68.07-1.35.16-2h4.68c.09.65.16 1.32.16 2 0 .68-.07 1.34-.16 2zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95c-.96 1.65-2.49 2.93-4.33 3.56zM16.36 14c.08-.66.14-1.32.14-2 0-.68-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2h-3.38z" />
  </svg>
);
export const HealExpIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
  </svg>
);
export const ElementDamageIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z" />
  </svg>
);

// 类型定义
interface Property {
  type: string;
  baseValue: number;
  extraValue: number;
  totalValue: number;
  isFlat: boolean;
  decimal: number;
  calculation?: {
    characterBase?: {
      HP: number;
      Attack: number;
      Defence: number;
      Speed: number;
    };
    lightConeBase?: {
      HP: number;
      Attack: number;
      Defence: number;
    };
    relicFlat?: number;
    relicPercent?: number;
    setBonus?: number;
    totalPercent?: number;
    base?: number;
    relicAdd?: number;
    totalAdd?: number;
  };
}
interface Relic {
  slot: number;
  level: number;
  rarity: number;
  setName: string;
  setId?: number;
  type?: string;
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
    setCountMap?: Map<number, number>;
  };
}

// 修复后：严格对齐星铁游戏内属性名称、排序、显示规则
export const STAT_MAP: Record<string, { 
  icon: React.ReactNode; 
  name: string; 
  type: string; 
  maxValue: number; 
  isFlat?: boolean; 
}> = { 
  // 游戏内优先显示的基础属性
  HP: { icon: <HpIcon />, name: '生命值', type: 'hp', maxValue: 11000, isFlat: true }, 
  Attack: { icon: <AtkIcon />, name: '攻击力', type: 'atk', maxValue: 4250, isFlat: true }, 
  Defence: { icon: <DefIcon />, name: '防御力', type: 'def', maxValue: 4250, isFlat: true }, 
  Speed: { icon: <SpeedIcon />, name: '速度', type: 'speed', maxValue: 200, isFlat: true }, 
  SpeedDelta: { icon: <SpeedIcon />, name: '速度', type: 'speed', maxValue: 200, isFlat: true }, 
  
  // 核心双爆属性
  CriticalChance: { icon: <CritRateIcon />, name: '暴击率', type: 'crit_rate', maxValue: 100 }, 
  CriticalDamage: { icon: <CritDmgIcon />, name: '暴击伤害', type: 'crit_dmg', maxValue: 250 }, 
  
  // 功能性属性（严格对齐游戏内顺序）
  BreakDamageAddedRatio: { icon: <BreakDamageIcon />, name: '击破特攻', type: 'break_damage', maxValue: 275 }, 
  SPRatioBase: { icon: <EnergyRechargeIcon />, name: '能量恢复效率', type: 'energy_recharge', maxValue: 150 }, 
  StatusResistance: { icon: <StatusResistanceIcon />, name: '效果抵抗', type: 'status_resistance', maxValue: 100 }, 
  StatusProbability: { icon: <StatusProbabilityIcon />, name: '效果命中', type: 'status_probability', maxValue: 100 }, 
  
  // 属性增伤
  QuantumAddedRatio: { icon: <ElementDamageIcon />, name: '量子属性伤害提高', type: 'quantum_damage', maxValue: 100 }, 
  FireAddedRatio: { icon: <ElementDamageIcon />, name: '火属性伤害提高', type: 'fire_damage', maxValue: 100 }, 
  IceAddedRatio: { icon: <ElementDamageIcon />, name: '冰属性伤害提高', type: 'ice_damage', maxValue: 100 }, 
  ThunderAddedRatio: { icon: <ElementDamageIcon />, name: '雷属性伤害提高', type: 'thunder_damage', maxValue: 100 }, 
  WindAddedRatio: { icon: <ElementDamageIcon />, name: '风属性伤害提高', type: 'wind_damage', maxValue: 100 }, 
  ImaginaryAddedRatio: { icon: <ElementDamageIcon />, name: '虚数属性伤害提高', type: 'imaginary_damage', maxValue: 100 }, 
  PhysicalAddedRatio: { icon: <ElementDamageIcon />, name: '物理属性伤害提高', type: 'physical_damage', maxValue: 100 }, 
  
  // 次要属性（排序靠后，不优先显示）
  HPDelta: { icon: <HpIcon />, name: '固定生命值', type: 'hp', maxValue: 10000, isFlat: true }, 
  HPAddedRatio: { icon: <HpIcon />, name: '生命值百分比', type: 'hp', maxValue: 100 }, 
  AttackDelta: { icon: <AtkIcon />, name: '固定攻击力', type: 'atk', maxValue: 2000, isFlat: true }, 
  AttackAddedRatio: { icon: <AtkIcon />, name: '攻击力百分比', type: 'atk', maxValue: 100 }, 
  DefenceDelta: { icon: <DefIcon />, name: '固定防御力', type: 'def', maxValue: 2000, isFlat: true }, 
  DefenceAddedRatio: { icon: <DefIcon />, name: '防御力百分比', type: 'def', maxValue: 100 }, 
  HealExp: { icon: <HealExpIcon />, name: '治疗量加成', type: 'heal_exp', maxValue: 100 }, 
 };

// 主组件
const HsrCard: React.FC<HsrCardProps> = ({ selectedAvatar }) => {
  if (!selectedAvatar) return null;
  const { equipment, relicList, properties } = selectedAvatar;
  
  // 模态框状态
  const [showModal, setShowModal] = useState(false);
  const [lightConeImage, setLightConeImage] = useState('');
  const [selectedStat, setSelectedStat] = useState<Property | null>(null);
  const [statDetailPosition, setStatDetailPosition] = useState({ x: 0, y: 0 });
  
  // 处理光锥图片点击
  const handleLightConeClick = (imageUrl: string) => {
    setLightConeImage(imageUrl);
    setShowModal(true);
  };
  
  // 关闭模态框
  const closeModal = () => {
    setShowModal(false);
  };
  
  // 处理属性条点击
  const handleStatClick = (prop: Property, event: React.MouseEvent) => {
    const target = event.currentTarget as HTMLElement;
    const container = target.closest('.hsr-card-container') as HTMLElement;
    if (container) {
      const targetRect = target.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      // 计算相对于容器的位置
      setStatDetailPosition({
        x: targetRect.right - containerRect.left + 10,
        y: targetRect.top - containerRect.top
      });
    }
    setSelectedStat(prop);
  };
  
  // 关闭属性详情气泡
  const closeStatDetail = () => {
    setSelectedStat(null);
  };
  
  // 添加点击外部区域关闭 tooltip 的功能
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (selectedStat) {
        const tooltip = document.querySelector('.stat-detail-tooltip');
        if (tooltip && !tooltip.contains(event.target as Node)) {
          closeStatDetail();
        }
      }
    };
    
    // 添加事件监听器
    document.addEventListener('mousedown', handleClickOutside);
    
    // 清理函数
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [selectedStat]);
  
  // 处理遗器数据
  const parsedRelics: Relic[] = relicList ? parseHsrRelics(relicList) : [];

  return (
    <div className="hsr-card-container">
      {/* 中栏：属性面板 */}
      <div className="stats-panel">
        <h4 className="stats-panel-title">基础属性</h4>
        <div className="stats-list">
          {/* 动态渲染角色属性，严格对齐游戏内顺序和格式 */}
          {properties && Array.isArray(properties) && properties.sort((a, b) => {
            // 游戏内面板固定属性顺序，1:1对齐
            const order = [
              'HP', 'Attack', 'Defence', 'Speed',
              'CriticalChance', 'CriticalDamage', 'BreakDamageAddedRatio',
              'SPRatioBase', 'StatusResistance', 'StatusProbability',
              'QuantumAddedRatio', 'FireAddedRatio', 'IceAddedRatio',
              'ThunderAddedRatio', 'WindAddedRatio', 'ImaginaryAddedRatio',
              'PhysicalAddedRatio', 'HealExp'
            ];
            return (order.indexOf(a.type) - order.indexOf(b.type));
          }).filter(prop => {
            // 只显示游戏内面板中有的属性
            const visibleTypes = [
              'HP', 'Attack', 'Defence', 'Speed',
              'CriticalChance', 'CriticalDamage', 'BreakDamageAddedRatio',
              'SPRatioBase', 'StatusResistance', 'StatusProbability',
              'QuantumAddedRatio', 'FireAddedRatio', 'IceAddedRatio',
              'ThunderAddedRatio', 'WindAddedRatio', 'ImaginaryAddedRatio',
              'PhysicalAddedRatio', 'HealExp'
            ];
            return visibleTypes.includes(prop.type);
          }).map((prop, index) => {
            const statInfo = STAT_MAP[prop.type] || {
              icon: <AtkIcon />,
              name: prop.type,
              type: 'unknown',
              maxValue: 100
            };

            // 数值格式化，严格控制小数位数，使用丢弃尾数的方式
            const formatValue = (value: number, decimal: number) => {
              const factor = Math.pow(10, decimal);
              return (Math.floor(value * factor) / factor).toFixed(decimal);
            };
            
            let displayTotal, displayBase, displayExtra, progressWidth;
            if (prop.isFlat) {
              // 固定值属性（生命/攻击/防御/速度）
              displayTotal = formatValue(prop.totalValue, prop.decimal);
              displayBase = formatValue(prop.baseValue, prop.decimal);
              displayExtra = (prop.extraValue > 0 ? '+' : '') + formatValue(prop.extraValue, prop.decimal);
              progressWidth = Math.min((prop.totalValue / statInfo.maxValue) * 100, 100);
            } else {
              // 百分比属性（暴击/暴伤/增伤等）
              displayTotal = formatValue(prop.totalValue * 100, prop.decimal) + '%';
              displayBase = formatValue(prop.baseValue * 100, prop.decimal) + '%';
              displayExtra = (prop.extraValue > 0 ? '+' : '') + formatValue(prop.extraValue * 100, prop.decimal) + '%';
              progressWidth = Math.min((prop.totalValue * 100 / statInfo.maxValue) * 100, 100);
            }
            
            return (
                <div 
                  key={`${prop.type}-${index}`} 
                  className="stat-row-hsr" 
                  data-stat-type={statInfo.type}
                  onClick={(e) => handleStatClick(prop, e)}
                  style={{ cursor: 'pointer' }}
                >
                <div className="stat-info-hsr">
                  <span className="stat-icon-hsr">{statInfo.icon}</span>
                  <span className="stat-name-hsr">{statInfo.name}</span>
                </div>
                <div className="stat-guide-line"></div>
                {/* 完全对齐游戏内的数值显示：总数值在上，白字+绿字在下 */}
                <div className="stat-value-wrapper-hsr">
                  <span className="stat-total-hsr">{displayTotal}</span>
                  <div className="stat-base-add-hsr">
                    <span className="stat-base-hsr">{displayBase}</span>
                    <span className="stat-add-hsr">{displayExtra}</span>
                  </div>
                </div>
                {/* 进度条 */}
                <div className="stat-progress-bar" style={{ width: `${progressWidth}%` }}></div>
              </div>
            );
          })}
        </div>

        {/* 光锥卡片修复 */}
        {equipment && (
          <div className="weapon-card-hsr">
            <div className="weapon-header-hsr">
              <div className="weapon-icon-hsr">
                {equipment.tid && (
                  <img 
                    src={getHsrLightConeIcon(equipment.tid)}
                    alt="光锥图标"
                    onError={(e) => (e.target as HTMLImageElement).style.display = 'none'}
                    onClick={() => handleLightConeClick(getHsrLightConeIcon(equipment.tid))}
                    style={{ cursor: 'pointer' }}
                  />
                )}
              </div>
              <div className="weapon-name-info-hsr">
                <h3 className="weapon-name-hsr">
                  {equipment._flat?.name
                    ? translateHash(equipment._flat.name, 'zh-cn', 'starrail')
                    : '光锥'}
                </h3>
                {/* 光锥星级修复：5星光锥固定5星，从_flat.rankLevel获取 */}
                <div className="weapon-star-hsr">
                  {Array.from({ length: equipment._flat?.rankLevel || 5 }).map((_, i) => (
                    <span key={i} className="star-icon">★</span>
                  ))}
                </div>
                <div className="weapon-meta-hsr">
                  <span>Lv. {equipment.level || 0} / 80</span>
                  <span>叠影：{equipment.rank || 0} 阶</span>
                </div>
              </div>
            </div>
            {equipment._flat?.props && (
              <div className="weapon-stats-hsr">
                {equipment._flat.props.map((prop: any, index: number) => {
                  const statInfo = STAT_MAP[prop.type] || { 
                    icon: <AtkIcon />, 
                    name: '属性', 
                    type: 'unknown',
                    isFlat: true
                  };
                  // 光锥基础属性正常显示，不再跳过Base属性
                  const displayType = prop.type.replace('Base', '');
                  const displayStat = STAT_MAP[displayType] || statInfo;
                  const formatValue = (value: number, decimal: number) => {
                    const factor = Math.pow(10, decimal);
                    return (Math.floor(value * factor) / factor).toFixed(decimal);
                  };
                  const displayValue = displayStat.isFlat 
                    ? formatValue(prop.value, 0) 
                    : formatValue(prop.value * 100, 1) + '%';
                  
                  return (
                    <div 
                      key={index} 
                      className="weapon-stat-item-hsr" 
                      data-stat-type={displayStat.type}
                    >
                      <div className="weapon-stat-info-hsr">
                        <span className="stat-icon-hsr">{displayStat.icon}</span>
                        <span className="stat-name-hsr">{displayStat.name}</span>
                      </div>
                      <span className="weapon-stat-value-hsr">{displayValue}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
      
      {/* 光锥大图模态框 */}
      {showModal && (
        <div className="light-cone-modal" onClick={closeModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <img src={lightConeImage} alt="光锥大图" className="light-cone-large" />
          </div>
        </div>
      )}
      
      {/* 属性详情气泡 */}
      {selectedStat && (
        <div 
          className="stat-detail-tooltip"
          style={{
            position: 'absolute',
            left: `${statDetailPosition.x}px`,
            top: `${statDetailPosition.y}px`,
            zIndex: 1000
          }}
          onClick={closeStatDetail}
        >
          <div className="tooltip-content" onClick={(e) => e.stopPropagation()}>
            <h3>{STAT_MAP[selectedStat.type]?.name || selectedStat.type}</h3>
            <div className="stat-detail-formula">
              {selectedStat.isFlat ? (
                <>
                  {selectedStat.calculation && (
                    <>
                      <div className="formula-highlight">
                        <span className="stat-total-value" title="总数值">{Math.floor(selectedStat.totalValue)}</span> = 
                        (<span className="stat-white-value" title="角色基础值">{Math.floor(selectedStat.calculation.characterBase?.[selectedStat.type as keyof typeof selectedStat.calculation.characterBase] || 0)}</span> + 
                        <span className="stat-white-value" title="光锥基础值">{Math.floor(selectedStat.calculation.lightConeBase?.[selectedStat.type as keyof typeof selectedStat.calculation.lightConeBase] || 0)}</span>) × 
                        (1 + <span className="stat-green-value" title="遗器百分比加成">{((selectedStat.calculation.relicPercent || 0) * 100).toFixed(1)}%</span> + 
                        <span className="stat-green-value" title="套装百分比加成">{((selectedStat.calculation.setBonus || 0) * 100).toFixed(1)}%</span>) + 
                        <span className="stat-green-value" title="遗器固定值加成">{Math.floor(selectedStat.calculation.relicFlat || 0)}</span>
                      </div>
                    </>
                  )}
                </>
              ) : (
                <>
                  {selectedStat.calculation && (
                    <>
                      <div className="formula-highlight">
                        <span className="stat-total-value" title="总数值">{(selectedStat.totalValue * 100).toFixed(1)}%</span> = 
                        <span className="stat-white-value" title="基础值">{(selectedStat.baseValue * 100).toFixed(1)}%</span> + 
                        <span className="stat-green-value" title="遗器加成">{((selectedStat.calculation.relicAdd || 0) * 100).toFixed(1)}%</span> + 
                        <span className="stat-green-value" title="套装加成">{((selectedStat.calculation.setBonus || 0) * 100).toFixed(1)}%</span>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HsrCard;