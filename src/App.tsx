import { useState, useEffect, useMemo, useCallback } from 'react';
import { GameType } from './types';
import { getPlayerData as fetchPlayerData, parseGachaUrl, getGachaRecords as fetchGachaRecords, clearExpiredCache, getPlayerAvatarUrl, getArtifactPropName, getArtifactPropType } from './api/enkaApi';
import GenshinCard from './components/GenshinCard';
import HsrCard from './components/HsrCard';
import { gachaService } from './api/gachaService';
import { savePlayerData, getPlayerData as getStoredPlayerData, saveGachaRecords, getGachaRecords as getStoredGachaRecords } from './utils/storage';
import { getGachaConfig, calculateGachaStats, generateProbabilityCurve } from './utils/gachaProbability';
import { getCharacterName, getCharacterEnglishName, getArtifactName, getCharacterElement, getSkillIconUrls, getConstellationIconUrls } from './utils/localization';
import './App.css';



// ========== 差异化CDN配置（核心修改：头像用原CDN，立绘用国内镜像） ==========
const IMAGE_CDN = {
  avatar: 'https://enka.network/ui', // 头像小图：用原海外CDN（稳定优先）
  splash: {
    primary: 'https://enka.mirrors.gg-services.cn/ui', // 立绘大图：国内镜像（速度优先）
    fallback: 'https://enka.network/ui' // 立绘兜底：原海外CDN
  }
};

// 工具函数：生成头像URL（复用原代码逻辑，稳定）
const getAvatarUrl = (englishName: string) => `${IMAGE_CDN.avatar}/UI_AvatarIcon_${englishName}.png`;
// 工具函数：生成立绘URL（国内镜像优先，海外兜底）
const getSplashUrl = (englishName: string) => `${IMAGE_CDN.splash.primary}/UI_Gacha_AvatarImg_${englishName}.png`;
const getSplashFallbackUrl = (englishName: string) => `${IMAGE_CDN.splash.fallback}/UI_Gacha_AvatarImg_${englishName}.png`;
// 通用兜底图：原未知头像URL（保留原代码的稳定兜底）
const DEFAULT_AVATAR = `${IMAGE_CDN.avatar}/UI_AvatarIcon_Unknown.png`;

function App() {
  const [currentGame, setCurrentGame] = useState<GameType>(GameType.GENSHIN);
  const [uid, setUid] = useState('');
  const [gachaUrl, setGachaUrl] = useState('');
  const [playerData, setPlayerData] = useState<any>(null);
  const [gachaRecords, setGachaRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gachaStats, setGachaStats] = useState<any>(null);
  const [gachaQueryMode, setGachaQueryMode] = useState<'uid' | 'url'>('url');

  const [selectedAvatarId, setSelectedAvatarId] = useState<number | null>(null);
  // ========== 优化3：新增立绘加载状态 ==========
  const [isSplashLoading, setIsSplashLoading] = useState(true);

  // ========== 预加载函数：同时预加载头像小图+立绘大图（核心修改） ==========
  const preloadAllImages = useCallback((avatarList: any[]) => {
    if (!avatarList || avatarList.length === 0) return;
    avatarList.forEach((avatar) => {
      const englishName = getCharacterEnglishName(avatar.avatarId);
      if (!englishName) return;
      // 1. 预加载头像小图（原CDN，小图，无压力）
      const avatarImg = new Image();
      avatarImg.src = getAvatarUrl(englishName);
      avatarImg.onerror = () => {
        avatarImg.src = DEFAULT_AVATAR; // 头像兜底到未知图
      };
      // 2. 预加载立绘大图（国内镜像+海外兜底，和原优化逻辑一致）
      const splashImg = new Image();
      splashImg.src = getSplashUrl(englishName);
      splashImg.onerror = () => {
        splashImg.src = getSplashFallbackUrl(englishName);
      };
    });
  }, []);

  // 加载存储的数据
  useEffect(() => {
    const loadStoredData = async () => {
      if (uid) {
        const storedPlayerData = await getStoredPlayerData(uid, currentGame);
        if (storedPlayerData) {
          setPlayerData(storedPlayerData);
        }
        
        const storedGachaRecords = await getStoredGachaRecords(uid, currentGame);
        if (storedGachaRecords.length > 0) {
          setGachaRecords(storedGachaRecords);
          setGachaStats(calculateGachaStats(storedGachaRecords));
        }
      }
    };
    loadStoredData();
  }, [uid, currentGame]);

  // 角色列表加载完成后，执行头像+立绘的预加载
  useEffect(() => {
    if (playerData?.avatarInfoList?.length > 0) {
      preloadAllImages(playerData.avatarInfoList);
      setSelectedAvatarId(playerData.avatarInfoList[0].avatarId);
    } else if (playerData?.detailInfo?.avatarDetailList?.length > 0) {
      // 星铁数据结构
      preloadAllImages(playerData.detailInfo.avatarDetailList);
      setSelectedAvatarId(playerData.detailInfo.avatarDetailList[0].avatarId);
    }
  }, [playerData?.avatarInfoList, playerData?.detailInfo?.avatarDetailList, preloadAllImages]);

  // ========== 优化3：切换角色时，重置加载状态 ==========
  useEffect(() => {
    if (selectedAvatarId) {
      setIsSplashLoading(true);
    }
  }, [selectedAvatarId]);

  // 定期清理过期缓存
  useEffect(() => {
    const interval = setInterval(() => {
      clearExpiredCache();
    }, 60000);
    return () => clearInterval(interval);
  }, []);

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
  }, [playerData]);

  // 处理玩家数据获取
  const handleGetPlayerData = async () => {
    if (!uid) {
      setError('请输入玩家 UID');
      return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
      // 同时发起两个请求：一个获取完整数据，一个只获取玩家信息
      const [fullDataPromise, infoDataPromise] = [
        fetchPlayerData(uid, currentGame, false),
        fetchPlayerData(uid, currentGame, true)
      ];
      
      // 用于存储最终数据
      let finalData: any = null;
      
      // 等待两个请求的结果
      const [fullData, infoData] = await Promise.allSettled([fullDataPromise, infoDataPromise]);
      
      // 检查infoData是否成功，优先显示info数据
      if (infoData.status === 'fulfilled' && infoData.value) {
        // 先显示info数据，提升用户体验
        setPlayerData(infoData.value);
      }
      
      // 检查fullData是否成功
      if (fullData.status === 'fulfilled' && fullData.value) {
        // 显示完整数据
        finalData = fullData.value;
        setPlayerData(finalData);
        await savePlayerData(uid, currentGame, finalData);
      } else if (infoData.status === 'fulfilled' && infoData.value) {
        // 如果fullData失败但infoData成功，使用infoData
        finalData = infoData.value;
        await savePlayerData(uid, currentGame, finalData);
      } else {
        // 两个请求都失败，抛出错误
        throw new Error('获取玩家数据失败');
      }
    } catch (err: any) {
      setError(err.message || '获取玩家数据失败');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // 处理抽卡记录获取
  const handleGetGachaRecords = async () => {
    if (gachaQueryMode === 'url' && !gachaUrl) {
      setError('请输入抽卡记录 URL');
      return;
    }
    
    if (gachaQueryMode === 'uid' && !uid) {
      setError('请输入玩家 UID');
      return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
      let records;
      if (gachaQueryMode === 'url') {
        // 检查 URL 是否匹配当前选择的游戏
        const isGenshinUrl = gachaUrl.includes('hk4e_cn');
        const isStarRailUrl = gachaUrl.includes('hkrpg_cn');
        const isZenlessUrl = gachaUrl.includes('nap_cn');
        
        // 验证 URL 与游戏类型是否匹配
        if ((currentGame === GameType.GENSHIN && !isGenshinUrl) ||
            (currentGame === GameType.STARRAIL && !isStarRailUrl) ||
            (currentGame === GameType.ZENLESS && !isZenlessUrl)) {
          throw new Error('抽卡记录 URL 与选择的游戏类型不匹配');
        }
        
        // 尝试使用 parseGachaUrl 解析
        const params = parseGachaUrl(gachaUrl);
        if (params) {
          records = await fetchGachaRecords(params);
        } else {
          // 如果解析失败，直接使用模拟数据
          records = await fetchGachaRecords({} as any);
        }
      } else {
        // 通过 UID 获取抽卡记录
        const gameTypeMap: Record<GameType, 'starrail' | 'zenless' | 'genshin'> = {
          [GameType.GENSHIN]: 'genshin',
          [GameType.STARRAIL]: 'starrail',
          [GameType.ZENLESS]: 'zenless',
          [GameType.WUTHERING]: 'genshin' // 鸣潮暂时使用原神的处理方式
        };
        records = await gachaService.fetchGachaRecordsByUid(uid, gameTypeMap[currentGame]);
      }
      
      setGachaRecords(records);
      setGachaStats(calculateGachaStats(records));
      await saveGachaRecords(uid, currentGame, records);
    } catch (err: any) {
      setError(err.message || '获取抽卡记录失败');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // 获取概率曲线数据
  const getProbabilityCurve = () => {
    const config = getGachaConfig(currentGame);
    return generateProbabilityCurve(config);
  };

  // ========== 优化4：useMemo缓存选中角色数据，避免重复计算 ==========
  const selectedAvatar = useMemo(() => {
    if (!selectedAvatarId) return null;
    
    if (currentGame === GameType.STARRAIL && playerData?.detailInfo?.avatarDetailList) {
      // 处理星铁数据结构
      const detail = playerData.detailInfo.avatarDetailList.find(
        (item: any) => item.avatarId === selectedAvatarId
      );
      if (detail) {
        return {
          avatarId: detail.avatarId,
          level: detail.level,
          rank: detail.rank,
          equipment: detail.equipment,
          relicList: detail.relicList,
          properties: detail.properties,
          avatarDetailList: [detail],
          detailInfo: playerData.detailInfo
        };
      }
    } else if (playerData?.avatarInfoList) {
      // 处理原神数据结构
      return playerData.avatarInfoList.find(
        (avatar: any) => avatar.avatarId === selectedAvatarId
      );
    }
    
    return null;
  }, [playerData?.avatarInfoList, playerData?.detailInfo?.avatarDetailList, selectedAvatarId, currentGame]);

  // 缓存立绘URL（和原优化一致，仅替换工具函数）
  const avatarSplashUrl = useMemo(() => {
    if (!selectedAvatar) return '';
    const englishName = getCharacterEnglishName(selectedAvatar.avatarId);
    if (!englishName) return '';
    return getSplashUrl(englishName); // 用立绘专属URL
  }, [selectedAvatar]);

  // 缓存立绘加载中的占位图（用原头像URL，和原优化一致）
  const avatarPlaceholderUrl = useMemo(() => {
    if (!selectedAvatar) return DEFAULT_AVATAR;
    const englishName = getCharacterEnglishName(selectedAvatar.avatarId);
    return englishName ? getAvatarUrl(englishName) : DEFAULT_AVATAR;
  }, [selectedAvatar]);

  // 选中角色的元素属性
  const characterElement = useMemo(() => {
    if (!selectedAvatar || currentGame !== GameType.GENSHIN) return 'electro';
    
    // 优先从playerInfo.showAvatarInfoList中获取energyType字段
    if (playerData?.playerInfo?.showAvatarInfoList) {
      const avatarInfo = playerData.playerInfo.showAvatarInfoList.find(
        (info: any) => info.avatarId === selectedAvatar.avatarId
      );
      if (avatarInfo && avatarInfo.energyType) {
        // energyType映射规则：1=火, 2=水, 3=草, 4=雷, 5=冰, 6=岩, 7=风
        const energyTypeMap: Record<number, 'pyro' | 'hydro' | 'dendro' | 'electro' | 'cryo' | 'geo' | 'anemo'> = {
          1: 'pyro',
          2: 'hydro',
          3: 'dendro',
          4: 'electro',
          5: 'cryo',
          6: 'geo',
          7: 'anemo'
        };
        return energyTypeMap[avatarInfo.energyType] || 'electro';
      }
    }
    
    // 兜底：使用characters.json中的数据
    return getCharacterElement(selectedAvatar.avatarId);
  }, [selectedAvatar, currentGame, playerData]);

  // 技能图标URL列表
  const skillIcons = useMemo(() => {
    if (!selectedAvatar || currentGame !== GameType.GENSHIN) return [];
    return getSkillIconUrls(selectedAvatar.avatarId);
  }, [selectedAvatar, currentGame]);

  // 命座图标URL列表
  const constellationIcons = useMemo(() => {
    if (!selectedAvatar || currentGame !== GameType.GENSHIN) return [];
    return getConstellationIconUrls(selectedAvatar.avatarId);
  }, [selectedAvatar, currentGame]);

  // 角色等级
  const characterLevel = useMemo(() => {
    if (!selectedAvatar) return 0;
    if (currentGame === GameType.GENSHIN) {
      return selectedAvatar.propMap?.[4001]?.val || 0;
    }
    return selectedAvatar.level || 0;
  }, [selectedAvatar, currentGame]);

  // 角色名
  const characterName = useMemo(() => {
    if (!selectedAvatar) return '';
    return getCharacterName(selectedAvatar.avatarId);
  }, [selectedAvatar]);

  return (
    <div className="app">
      <main className="main">
        <div className="content-container">
          {/* 游戏选择 */}
          <div className="game-selector">
            <label>选择游戏：</label>
            <select 
              value={currentGame} 
              onChange={(e) => setCurrentGame(e.target.value as GameType)}
            >
              <option value={GameType.GENSHIN}>原神</option>
              <option value={GameType.STARRAIL}>崩坏：星穹铁道</option>
              <option value={GameType.ZENLESS}>绝区零</option>
              <option value={GameType.WUTHERING}>鸣潮</option>
            </select>
          </div>
        
        {/* 玩家数据输入 */}
        <div className="player-input">
          <h2>玩家数据</h2>
          <div className="input-group">
            <label>玩家 UID：</label>
            <input 
              type="text" 
              value={uid} 
              onChange={(e) => setUid(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleGetPlayerData()}
              placeholder="输入玩家 UID"
            />
            <button 
              onClick={handleGetPlayerData} 
              disabled={loading}
              className={loading ? 'loading' : ''}
            >
              {loading ? (
                <span>
                  <div className="loading-spinner"></div>
                  获取中...
                </span>
              ) : '获取数据'}
            </button>
          </div>
          
        </div>
        
        {/* 抽卡记录输入 */}
        <div className="gacha-input">
          <h2>抽卡记录</h2>
          <div className="gacha-query-mode">
            <label className={`mode-option ${gachaQueryMode === 'url' ? 'active' : ''}`}>
              <input 
                type="radio" 
                name="gachaQueryMode" 
                value="url" 
                checked={gachaQueryMode === 'url'}
                onChange={() => setGachaQueryMode('url')}
              />
              通过 URL
            </label>
            <label className={`mode-option ${gachaQueryMode === 'uid' ? 'active' : ''}`}>
              <input 
                type="radio" 
                name="gachaQueryMode" 
                value="uid" 
                checked={gachaQueryMode === 'uid'}
                onChange={() => setGachaQueryMode('uid')}
              />
              通过 UID
            </label>
          </div>
          <div className="input-group">
            <label>{gachaQueryMode === 'url' ? '抽卡记录 URL：' : '玩家 UID：'}</label>
            {gachaQueryMode === 'url' ? (
              <input 
                type="text" 
                value={gachaUrl} 
                onChange={(e) => setGachaUrl(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleGetGachaRecords()}
                placeholder="输入抽卡记录 URL"
                style={{ flex: 1 }}
                disabled={loading}
              />
            ) : (
              <input 
                type="text" 
                value={uid} 
                onChange={(e) => setUid(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleGetGachaRecords()}
                placeholder="输入玩家 UID"
                style={{ flex: 1 }}
                disabled={loading}
              />
            )}
            <button 
              onClick={handleGetGachaRecords} 
              disabled={loading}
            >
              {loading ? '获取中...' : '获取记录'}
            </button>
          </div>
        </div>
        
        {/* 错误提示 */}
        {error && (
          <div className="error">
            {error}
          </div>
        )}
        
        {/* 玩家数据展示 */}
        {playerData && playerData.playerInfo && (
          <div className="player-data">
            <h2>玩家信息</h2>
            <div className="player-info-card">
              <div className="player-avatar-container">
                {/* 使用新的 getPlayerAvatarUrl 函数获取头像 URL */}
                <img
                  src={getPlayerAvatarUrl(playerData.playerInfo, currentGame)}
                  alt={`${playerData.playerInfo.nickname || '玩家'}的头像`}
                  className="player-avatar-img"
                  // 兜底：加载失败显示默认头像
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = 'https://enka.network/ui/UI_AvatarIcon_Unknown.png';
                  }}
                />
              </div>
              <div className="player-info-content">
                <h3 className="player-nickname">{playerData.playerInfo.nickname || '未知玩家'}</h3>
                <div className="player-levels">
                  <span>冒险等阶 {playerData.playerInfo.level || 0}</span>
                  <span className="separator">•</span>
                  <span>世界等级 {playerData.playerInfo.worldLevel || 0}</span>
                </div>
                <p className="player-signature">{playerData.playerInfo.signature || ''}</p>
              </div>
            </div>
            <div className="player-stats">
              {playerData.playerInfo.finishAchievementNum && (
                <div className="stat-item">
                  <span className="stat-label">成就数</span>
                  <span className="stat-value">{playerData.playerInfo.finishAchievementNum}</span>
                </div>
              )}
              {playerData.playerInfo.towerFloorIndex && playerData.playerInfo.towerLevelIndex && (
                <div className="stat-item">
                  <span className="stat-label">深境螺旋</span>
                  <span className="stat-value">{playerData.playerInfo.towerFloorIndex}-{playerData.playerInfo.towerLevelIndex}</span>
                </div>
              )}
              {playerData.playerInfo.fetterCount && (
                <div className="stat-item">
                  <span className="stat-label">满好感度角色</span>
                  <span className="stat-value">{playerData.playerInfo.fetterCount}</span>
                </div>
              )}
              {playerData.playerInfo.towerStarIndex && (
                <div className="stat-item">
                  <span className="stat-label">深境螺旋星数</span>
                  <span className="stat-value">{playerData.playerInfo.towerStarIndex}</span>
                </div>
              )}
            </div>
            
            {((playerData.avatarInfoList && playerData.avatarInfoList.length > 0) || (currentGame === GameType.STARRAIL && playerData.detailInfo?.avatarDetailList && playerData.detailInfo.avatarDetailList.length > 0)) && (
              <>
                {/* 横向可滚动角色头像栏 */}
                <div className="avatar-scroll-container">
                  {currentGame === GameType.STARRAIL && playerData.detailInfo?.avatarDetailList ? playerData.detailInfo.avatarDetailList.map((avatar: any) => {
                    const avatarLevel = avatar.level || 0;
                    const isSelected = avatar.avatarId === selectedAvatarId;
                    const englishName = getCharacterEnglishName(avatar.avatarId);
                    return (
                      <button
                        key={avatar.avatarId}
                        className={`avatar-scroll-btn ${isSelected ? 'active' : ''}`}
                        onClick={() => setSelectedAvatarId(avatar.avatarId)}
                        title={getCharacterName(avatar.avatarId)}
                      >
                        <div className="avatar-scroll-img-wrapper">
                          <img 
                            src={englishName ? getAvatarUrl(englishName) : DEFAULT_AVATAR}
                            alt={getCharacterName(avatar.avatarId)} 
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = DEFAULT_AVATAR;
                            }}
                          />
                        </div>
                        <span className="avatar-level-badge">Lv.{avatarLevel}</span>
                      </button>
                    );
                  }) : playerData.avatarInfoList.map((avatar: any) => {
                    const avatarLevel = avatar.propMap?.[4001]?.val || 0;
                    const isSelected = avatar.avatarId === selectedAvatarId;
                    const englishName = getCharacterEnglishName(avatar.avatarId);
                    return (
                      <button
                        key={avatar.avatarId}
                        className={`avatar-scroll-btn ${isSelected ? 'active' : ''}`}
                        onClick={() => setSelectedAvatarId(avatar.avatarId)}
                        title={getCharacterName(avatar.avatarId)}
                      >
                        <div className="avatar-scroll-img-wrapper">
                          <img 
                            src={englishName ? getAvatarUrl(englishName) : DEFAULT_AVATAR}
                            alt={getCharacterName(avatar.avatarId)} 
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = DEFAULT_AVATAR;
                            }}
                          />
                        </div>
                        <span className="avatar-level-badge">Lv.{avatarLevel}</span>
                      </button>
                    );
                  })}
                </div>

                {/* 选中角色的详情卡片 */}
                {selectedAvatar && (
                  <div className={`avatar-detail-card theme-${characterElement}`}>
                    <div className="avatar-detail-content-wrapper">
                      {/* 左栏：角色立绘+基础信息 */}
                      <div className="character-splash-section">
                        {/* 加载中占位 */}
                        <div className={`splash-loading-overlay ${isSplashLoading ? '' : 'hide'}`}>
                          <img 
                            src={avatarPlaceholderUrl} 
                            alt="角色占位图"
                            className="placeholder-img"
                          />
                        </div>
                        {/* 主立绘 */}
                        <img 
                          key={avatarSplashUrl}
                          src={avatarSplashUrl} 
                          alt={characterName}
                          className="character-main-splash"
                          onLoad={() => setIsSplashLoading(false)}
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            const englishName = getCharacterEnglishName(selectedAvatar.avatarId);
                            if (englishName && target.src.includes(IMAGE_CDN.splash.primary)) {
                              target.src = getSplashFallbackUrl(englishName);
                            } else {
                              target.style.display = 'none';
                              setIsSplashLoading(false);
                            }
                          }}
                        />
                        {/* 角色基础信息 */}
                        <div className="character-base-info">
                          <div className="character-name-row">
                            <h1 className="character-name">{characterName}</h1>
                            <span className="character-level">Lv. {characterLevel} / 90</span>
                          </div>
                          <div className="character-meta-row">
                            <span>好感度：{selectedAvatar.fetterInfo?.expLevel || 0}</span>
                          </div>
                          
                          {/* 命座和技能布局 */}
                          <div className="character-talents-container">
                            {/* 左侧命座 */}
                            <div className="constellations-section">
                              {Array.from({ length: 6 }).map((_, index) => {
                                const isUnlocked = index < (selectedAvatar.talentIdList?.length || 0);
                                return (
                                  <div key={`constellation-${index}`} className={`constellation-item ${!isUnlocked ? 'constellation-lock' : ''}`}>
                                    <div className="constellation-icon">
                                      {constellationIcons[index] ? (
                                        <img 
                                          src={constellationIcons[index]} 
                                          alt={`命座 ${index + 1}`}
                                          onError={(e) => (e.target as HTMLImageElement).style.display = 'none'}
                                        />
                                      ) : '⭐'}
                                      {!isUnlocked && (
                                        <div className="constellation-lock-overlay">🔒</div>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                            
                            {/* 右侧技能 */}
                            <div className="skills-section">
                              {selectedAvatar.skillLevelMap ? Object.values(selectedAvatar.skillLevelMap).slice(0, 3).map((level: any, index: number) => (
                                <div key={index} className="skill-item">
                                  <div className="skill-icon">
                                    {skillIcons[index] ? (
                                      <img 
                                        src={skillIcons[index]} 
                                        alt={`技能 ${index + 1}`}
                                        onError={(e) => (e.target as HTMLImageElement).style.display = 'none'}
                                      />
                                    ) : ['⚔️', '👁️', '✨'][index]}
                                  </div>
                                  <span className="skill-level">{level}</span>
                                </div>
                              )) : [
                                { icon: '⚔️', level: 8 },
                                { icon: '👁️', level: 10 },
                                { icon: '✨', level: 10 },
                              ].map((talent, index) => (
                                <div key={index} className="skill-item">
                                  <div className="skill-icon">
                                    {skillIcons[index] ? (
                                      <img 
                                        src={skillIcons[index]} 
                                        alt={`技能 ${index + 1}`}
                                        onError={(e) => (e.target as HTMLImageElement).style.display = 'none'}
                                      />
                                    ) : talent.icon}
                                  </div>
                                  <span className="skill-level">{talent.level}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* 中栏：武器+属性面板 */}
                      <div className="character-stats-section">
                        {currentGame === GameType.GENSHIN && (
                          <GenshinCard selectedAvatar={selectedAvatar} element={characterElement} />
                        )}
                        {currentGame === GameType.STARRAIL && (
                          <HsrCard selectedAvatar={selectedAvatar} />
                        )}
                      </div>

                      {/* 右栏：圣遗物列表 */}
                      <div className="artifact-section">
                        {currentGame === GameType.GENSHIN && selectedAvatar.equipList?.filter((item: any) => item.flat.itemType === 'ITEM_RELIQUARY').map((artifact: any) => (
                          <div key={artifact.itemId} className="artifact-card-new">
                            <div className="artifact-header-new">
                              <div className="artifact-icon-new">
                                <img 
                                  src={`https://enka.network/ui/${artifact.flat.icon}.png`} 
                                  alt={getArtifactName(artifact.itemId)}
                                  onError={(e) => (e.target as HTMLImageElement).style.display = 'none'}
                                />
                              </div>
                              <div className="artifact-main-stat" data-stat-type={artifact.flat.reliquaryMainstat?.mainPropId ? getArtifactPropType(artifact.flat.reliquaryMainstat.mainPropId) : 'unknown'}>
                                <div className="artifact-main-value">
                                  {artifact.flat.reliquaryMainstat?.statValue}{artifact.flat.reliquaryMainstat?.mainPropId?.includes('PERCENT') ? '%' : ''}
                                </div>
                                <div className="artifact-main-name">
                                  {artifact.flat.reliquaryMainstat?.mainPropId ? getArtifactPropName(artifact.flat.reliquaryMainstat.mainPropId) : ''}
                                </div>
                              </div>
                              <div className="artifact-level-star">
                                <div className="artifact-level-new">+{(artifact.reliquary?.level || 0) - 1}</div>
                                <div className="artifact-star-new">
                                  {Array.from({ length: artifact.flat.rankLevel || 0 }).map((_, i) => (
                                    <span key={i} className="star-icon">★</span>
                                  ))}
                                </div>
                              </div>
                            </div>
                            <div className="artifact-sub-stats">
                              {artifact.flat.reliquarySubstats?.map((substat: any, index: number) => (
                                <div key={index} className="sub-stat-item" data-stat-type={substat.appendPropId ? getArtifactPropType(substat.appendPropId) : 'unknown'}>
                                  <span className="sub-stat-icon">✦</span>
                                  <span className="sub-stat-name">{substat.appendPropId ? getArtifactPropName(substat.appendPropId) : ''}</span>
                                  <span className="sub-stat-value">
                                    {substat.statValue}{substat.appendPropId?.includes('PERCENT') ? '%' : ''}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
        
        {/* 抽卡记录分析 */}
        {gachaRecords.length > 0 && (
          <div className="gacha-analysis">
            <h2>抽卡分析</h2>
            
            {gachaStats && (
              <div className="gacha-stats">
                <h3>统计数据</h3>
                <div className="stats-grid">
                  <div className="stat-item">
                    <span className="stat-label">总抽数</span>
                    <span className="stat-value">{gachaStats.totalPulls}</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-label">5星数量</span>
                    <span className="stat-value">{gachaStats.fiveStars}</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-label">4星数量</span>
                    <span className="stat-value">{gachaStats.fourStars}</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-label">5星概率</span>
                    <span className="stat-value">{(gachaStats.fiveStarRate * 100).toFixed(2)}%</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-label">平均垫抽</span>
                    <span className="stat-value">{gachaStats.averagePity.toFixed(1)}</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-label">最大垫抽</span>
                    <span className="stat-value">{gachaStats.maxPity}</span>
                  </div>
                </div>
              </div>
            )}
            
            <h3>概率曲线</h3>
            <div className="probability-curve">
              <p>概率曲线数据已生成，可在控制台查看</p>
              <button onClick={() => console.log(getProbabilityCurve())}>
                查看概率曲线数据
              </button>
            </div>
          </div>
        )}
        </div>
      </main>
      
      <footer className="footer">
        <p>© 2026 GameDB</p>
      </footer>
    </div>
  );
}

export default App;