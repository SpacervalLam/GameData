import React from 'react';

interface ZzzCardProps {
  avatar: any;
  characterName: string;
  characterLevel: number;
  properties: any[];
  weapon: any;
  driveDisks: any[];
  skillLevels: any[];
}

const ZzzCard: React.FC<ZzzCardProps> = ({
  avatar,
  characterName,
  characterLevel,
  properties,
  weapon,
  driveDisks,
  skillLevels
}) => {
  return (
    <div className="zzz-card">
      <div className="zzz-card-header">
        <h3>{characterName}</h3>
        <span className="level">Lv.{characterLevel}</span>
      </div>
      
      <div className="zzz-card-body">
        {/* 属性面板 */}
        <div className="zzz-properties">
          <h4>属性</h4>
          <div className="zzz-properties-grid">
            {properties.map((prop, index) => (
              <div key={index} className="zzz-property-item">
                <span className="zzz-property-label">{prop.name}</span>
                <span className="zzz-property-value">{prop.value}</span>
              </div>
            ))}
          </div>
        </div>
        
        {/* 武器信息 */}
        {weapon && (
          <div className="zzz-weapon">
            <h4>武器</h4>
            <div className="zzz-weapon-info">
              <span className="zzz-weapon-name">{weapon.name}</span>
              <span className="zzz-weapon-level">Lv.{weapon.level}</span>
            </div>
          </div>
        )}
        
        {/* 驱动盘信息 */}
        {driveDisks && driveDisks.length > 0 && (
          <div className="zzz-drive-disks">
            <h4>驱动盘</h4>
            <div className="zzz-drive-disks-grid">
              {driveDisks.map((disk, index) => (
                <div key={index} className="zzz-drive-disk-item">
                  <span className="zzz-drive-disk-name">{disk.name}</span>
                  <span className="zzz-drive-disk-level">Lv.{disk.level}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        
        {/* 技能等级 */}
        {skillLevels && skillLevels.length > 0 && (
          <div className="zzz-skills">
            <h4>技能等级</h4>
            <div className="zzz-skills-grid">
              {skillLevels.map((skill, index) => (
                <div key={index} className="zzz-skill-item">
                  <span className="zzz-skill-name">{skill.name}</span>
                  <span className="zzz-skill-level">Lv.{skill.level}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ZzzCard;