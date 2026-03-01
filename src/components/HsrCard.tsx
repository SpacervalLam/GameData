import React from 'react';
import { HSR_PROP_MAP, formatHsrValue, parseHsrRelics } from '../api/enkaApi';
import { getCharacterName } from '../utils/localization';

interface HsrCardProps {
  selectedAvatar: any;
}

const HsrCard: React.FC<HsrCardProps> = ({ selectedAvatar }) => {
  if (!selectedAvatar) return null;

  const { level, rank, equipment, relicList, detailInfo, properties } = selectedAvatar;
  
  // 处理遗器数据
  const parsedRelics = relicList ? parseHsrRelics(relicList) : [];

  return (
    <div className="avatar-detail-card">
      {/* 角色基础信息 */}
      <div className="avatar-detail-header">
        <h3 className="avatar-detail-name">
          {getCharacterName(selectedAvatar.avatarId)}
          <span className="avatar-detail-lv">Lv.{level || 0}</span>
        </h3>
        <div className="avatar-detail-meta">
          <span>星魂：{rank || 0}</span>
        </div>
      </div>

      {/* 详情主体布局 */}
      <div className="avatar-detail-content">
        {/* 中间：角色属性 */}
        <div className="avatar-detail-attrs">
          <h4>基础属性</h4>
          <div className="attrs-grid">
            <div className="attr-item">
              <span className="attr-name">世界等级</span>
              <div className="attr-value-group">
                <span className="attr-total">{detailInfo?.worldLevel || 0}</span>
              </div>
            </div>
            <div className="attr-item">
              <span className="attr-name">星魂</span>
              <div className="attr-value-group">
                <span className="attr-total">{rank || 0}</span>
              </div>
            </div>
            {/* 解析并显示星铁属性 */}
            {properties && Array.isArray(properties) && properties.map((prop: any, index: number) => {
              const key = HSR_PROP_MAP[prop.type] || prop.type;
              const total = (prop.value || 0) + (prop.added || 0);
              
              return (
                <div key={`${prop.type}-${index}`} className="attr-item">
                  <span className="attr-name">{key}</span>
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

        {/* 右侧：装备与圣遗物 */}
        <div className="avatar-detail-equip">
          <h4>光锥</h4>
          {equipment && (
            <div className="weapon-card">
              <div className="weapon-content">
                <div className="weapon-icon">
                  {/* 这里可以添加光锥图标 */}
                </div>
                <div className="weapon-info">
                  <h5>光锥</h5>
                  <p>等级：{equipment.level}</p>
                  <p>叠影：{equipment.rank} 阶</p>
                </div>
              </div>
            </div>
          )}
          
          <h4>遗器</h4>
          <div className="artifacts-grid">
            {parsedRelics.map((relic: any, index: number) => {
              return (
                <div key={index} className="artifact-card">
                  <div className="artifact-icon">
                    {/* 这里可以添加遗器图标 */}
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
                      {relic.subProps.map((sub: any, subIndex: number) => (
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