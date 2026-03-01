import React from 'react';
import type { AvatarInfo } from '../types';
import { parseFightProps, getPlayerAvatarUrl } from '../api/enkaApi';

interface CharacterCardProps {
  character: AvatarInfo;
  game: string;
}

export const CharacterCard: React.FC<CharacterCardProps> = ({ character, game }) => {
  const attributes = parseFightProps(character.properties || character.attributes, game);
  
  return (
    <div className="character-card">
      <div className="character-header">
        <div className="character-avatar">
          <img 
            src={getPlayerAvatarUrl({ avatarId: character.id }, game)} 
            alt={character.name}
          />
        </div>
        <div className="character-info">
          <h3>{character.name}</h3>
          <div className="character-level">
            等级: {character.level}
            {game === 'starrail' && character.promotion && ` (突破 ${character.promotion})`}
          </div>
          {game === 'genshin' && (
            <div className="character-constellation">
              命之座: {character.constellation}
            </div>
          )}
          {game === 'starrail' && character.rank && (
            <div className="character-rank">
              星魂: {character.rank}
            </div>
          )}
        </div>
      </div>
      
      <div className="character-attributes">
        <h4>属性</h4>
        <div className="attributes-grid">
          {Object.entries(attributes).map(([key, value]) => (
            <div key={key} className="attribute-item">
              <span className="attribute-name">{key}</span>
              <span className="attribute-value">
                {typeof value === 'object' ? 
                  `${value.total.toFixed(1)}` : 
                  `${value.toFixed(1)}`}
              </span>
            </div>
          ))}
        </div>
      </div>
      
      {game === 'genshin' && character.artifacts && character.artifacts.length > 0 && (
        <div className="character-artifacts">
          <h4>圣遗物</h4>
          <div className="artifacts-list">
            {character.artifacts.map((artifact, index) => (
              <div key={index} className="artifact-item">
                <div className="artifact-name">{artifact.name}</div>
                <div className="artifact-set">{artifact.set}</div>
                <div className="artifact-level">+{artifact.level}</div>
                <div className="artifact-main-stat">{artifact.mainStat}</div>
              </div>
            ))}
          </div>
        </div>
      )}
      
      {game === 'starrail' && character.relicList && character.relicList.length > 0 && (
        <div className="character-relics">
          <h4>遗器</h4>
          <div className="relics-grid">
            {character.relicList.map((relic, index) => (
              <div key={index} className="relic-item">
                <div className="relic-slot">{relic.slot}</div>
                <div className="relic-set">{relic.setName}</div>
                <div className="relic-level">+{relic.level}</div>
                <div className="relic-main-prop">{relic.mainProp.name}: {relic.mainProp.value}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
