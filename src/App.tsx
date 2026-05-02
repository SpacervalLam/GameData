import { useState, useEffect, useMemo, useCallback } from 'react';
import { GameType } from './types';
import { getPlayerData as fetchPlayerData, parseGachaUrl, getGachaRecords as fetchGachaRecords, clearExpiredCache, getPlayerAvatarUrl, getArtifactPropName, getArtifactPropType, parseHsrRelics, parseZzzDriveDisks } from './api/api';
import { GachaService } from './api/gachaService';
import GenshinCard from './components/GenshinCard';
import HsrCard, { AtkIcon, STAT_MAP } from './components/HsrCard';
import ZzzCard from './components/ZzzCard';
import { GachaStatsChart } from './components/GachaStatsChart';
import { GachaAnalyzer } from './components/GachaAnalyzer';
import { savePlayerData, getPlayerData as getStoredPlayerData, saveGachaRecords, getGachaRecords as getStoredGachaRecords } from './utils/storage';
import * as path from 'path';
import { getGachaConfig, generateProbabilityCurve } from './utils/gachaProbability';
import { getCharacterName, getCharacterEnglishName, getArtifactName, getCharacterElement, getSkillIconUrls, getConstellationIconUrls, getHsrRelicSetName, getHsrRelicIcon, getHsrAvatarCutin, getHsrAvatarIcon } from './utils/localization';

// 检查是否在 Electron 环境中
const isElectron = typeof window !== 'undefined' && (window as any).electron;




// 导入样式
import './App.css';
import './App.hsr.css';







// ========== 差异化CDN配置（核心修改：头像用原CDN，立绘用国内镜像） ==========
const IMAGE_CDN = {
  avatar: 'https://enka.network/ui', // 头像小图：用原海外CDN（稳定优先）
  splash: {
    primary: 'https://enka.mirrors.gg-services.cn/ui', // 立绘大图：国内镜像（速度优先）
    fallback: 'https://enka.network/ui' // 立绘兜底：原海外CDN
  }
};

// 工具函数：生成头像URL（根据游戏类型生成不同格式）
const getAvatarUrl = (avatarId: number | string, game: string = 'genshin') => {
  if (game === 'starrail') {
    // 回退到原方法
    const englishName = typeof avatarId === 'string' ? avatarId : getCharacterEnglishName(avatarId, game);
    if (englishName) {
      return `${IMAGE_CDN.avatar}/AvatarRoundIcon/${englishName}.png`;
    }
  }
  // 原神逻辑
  const englishName = typeof avatarId === 'string' ? avatarId : getCharacterEnglishName(avatarId, game);
  return englishName ? `${IMAGE_CDN.avatar}/UI_AvatarIcon_${englishName}.png` : DEFAULT_AVATAR;
};
// 工具函数：生成立绘URL（国内镜像优先，海外兜底）
const getSplashUrl = (englishName: string) => `${IMAGE_CDN.splash.primary}/UI_Gacha_AvatarImg_${englishName}.png`;
const getSplashFallbackUrl = (englishName: string) => `${IMAGE_CDN.splash.fallback}/UI_Gacha_AvatarImg_${englishName}.png`;
// 通用兜底图：原未知头像URL（保留原代码的稳定兜底）
const DEFAULT_AVATAR = `${IMAGE_CDN.avatar}/UI_AvatarIcon_Unknown.png`;

function App() {
  const [currentGame, setCurrentGame] = useState<GameType>(GameType.GENSHIN);
  // 按游戏类型缓存状态
  const [gameStates, setGameStates] = useState<Record<GameType, {
    uid: string;
    gachaUrl: string;
    playerData: any;
    gachaRecords: any[];
    gachaQueryMode: 'uid' | 'url';
  }>>({
    [GameType.GENSHIN]: {
      uid: '',
      gachaUrl: '',
      playerData: null,
      gachaRecords: [],
      gachaQueryMode: 'url'
    },
    [GameType.STARRAIL]: {
      uid: '',
      gachaUrl: '',
      playerData: null,
      gachaRecords: [],
      gachaQueryMode: 'url'
    },
    [GameType.ZENLESS]: {
      uid: '',
      gachaUrl: '',
      playerData: null,
      gachaRecords: [],
      gachaQueryMode: 'url'
    },
    [GameType.WUTHERING]: {
      uid: '',
      gachaUrl: '',
      playerData: null,
      gachaRecords: [],
      gachaQueryMode: 'url'
    },
    [GameType.ENDFIELD]: {
      uid: '',
      gachaUrl: '',
      playerData: null,
      gachaRecords: [],
      gachaQueryMode: 'url'
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // 从缓存中获取当前游戏的状态
  const currentGameState = gameStates[currentGame];
  const [uid, setUid] = useState(currentGameState.uid);
  const [gachaUrl, setGachaUrl] = useState(currentGameState.gachaUrl);
  const [playerData, setPlayerData] = useState(currentGameState.playerData);
  const [gachaRecords, setGachaRecords] = useState(currentGameState.gachaRecords);
  const [gachaQueryMode, setGachaQueryMode] = useState<'uid' | 'url'>(currentGameState.gachaQueryMode);

  const [selectedAvatarId, setSelectedAvatarId] = useState<number | null>(null);
  // ========== 优化3：新增立绘加载状态 ==========
  const [isSplashLoading, setIsSplashLoading] = useState(true);
  // 控制输入组件的显示状态
  const [inputsVisible, setInputsVisible] = useState(true);
  // 拖拽状态
  const [isDragging, setIsDragging] = useState(false);
  const [startY, setStartY] = useState(0);
  // 游戏图标路径
  const [gameIcons, setGameIcons] = useState<Record<GameType, string | null>>({
    [GameType.GENSHIN]: null,
    [GameType.STARRAIL]: null,
    [GameType.ZENLESS]: null,
    [GameType.WUTHERING]: null,
    [GameType.ENDFIELD]: null
  });
  // 游戏是否已找到的状态
  const [gamesFound, setGamesFound] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showGameSettings, setShowGameSettings] = useState(false);
  const [showGachaAlert, setShowGachaAlert] = useState(false);
  // 当前选中的设置页面
  const [selectedSettingsTab, setSelectedSettingsTab] = useState('basic');
  const [gamePath, setGamePath] = useState<string | null>(null);
  // 侧边栏是否收缩的状态
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  // 侧边栏拖动状态
  const [isSidebarDragging, setIsSidebarDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  
  // 从网络获取的大图URL
  const [bannerImageUrl, setBannerImageUrl] = useState<string | null>(null);
  // Banner 图片本地缓存
  const [bannerCache, setBannerCache] = useState<Record<string, string>>({});
  // 数据获取模式状态
  const [dataFetchMode, setDataFetchMode] = useState<boolean>(false);
  
  // 星穹铁道元数据状态
  const [hsrData, setHsrData] = useState({
    relics: null,
    ranks: null,
    tree: null,
    skills: null,
    avatars: null,
    weapons: null,
    loaded: false
  });

  // 绝区零元数据状态
  const [zzzData, setZzzData] = useState({
    avatars: null,
    weapons: null,
    equipments: null,
    properties: null,
    loaded: false
  });

  // 游戏大小
  const [gameSize, setGameSize] = useState('0 GB');

  // 加载星穹铁道元数据
  useEffect(() => {
    const loadHsrData = async () => {
      try {
        const [relicsRes, ranksRes, treeRes, skillsRes, avatarsRes, weaponsRes] = await Promise.all([
          fetch('/API-docs/store/hsr/relics.json'),
          fetch('/API-docs/store/hsr/ranks.json'),
          fetch('/API-docs/store/hsr/tree.json'),
          fetch('/API-docs/store/hsr/skills.json'),
          fetch('/API-docs/store/hsr/avatars.json'),
          fetch('/API-docs/store/hsr/weapons.json')
        ]);
        
        const [relics, ranks, tree, skills, avatars, weapons] = await Promise.all([
          relicsRes.json(),
          ranksRes.json(),
          treeRes.json(),
          skillsRes.json(),
          avatarsRes.json(),
          weaponsRes.json()
        ]);
        
        setHsrData({
          relics,
          ranks,
          tree,
          skills,
          avatars,
          weapons,
          loaded: true
        });
      } catch (error) {
        console.error('加载星穹铁道元数据失败:', error);
      }
    };
    
    loadHsrData();
  }, []);

  // 加载绝区零元数据
  useEffect(() => {
    const loadZzzData = async () => {
      try {
        const [avatarsRes, weaponsRes, equipmentsRes, propertiesRes] = await Promise.all([
          fetch('/API-docs/store/zzz/avatars.json'),
          fetch('/API-docs/store/zzz/weapons.json'),
          fetch('/API-docs/store/zzz/equipments.json'),
          fetch('/API-docs/store/zzz/property.json')
        ]);
        
        const [avatars, weapons, equipments, properties] = await Promise.all([
          avatarsRes.json(),
          weaponsRes.json(),
          equipmentsRes.json(),
          propertiesRes.json()
        ]);
        
        setZzzData({
          avatars,
          weapons,
          equipments,
          properties,
          loaded: true
        });
      } catch (error) {
        console.error('加载绝区零元数据失败:', error);
      }
    };
    
    loadZzzData();
  }, []);



  // ========== 预加载函数：同时预加载头像小图+立绘大图（核心修改） ==========
  const preloadAllImages = useCallback((avatarList: any[]) => {
    if (!avatarList || avatarList.length === 0) return;
    avatarList.forEach((avatar) => {
      const englishName = getCharacterEnglishName(avatar.avatarId);
      if (!englishName) return;
      // 1. 预加载头像小图（原CDN，小图，无压力）
      const avatarImg = new Image();
      avatarImg.src = getAvatarUrl(avatar.avatarId, currentGame);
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
  }, [currentGame]);

  // 加载存储的玩家数据
  useEffect(() => {
    const loadStoredPlayerData = async () => {
      if (uid) {
        const storedPlayerData = await getStoredPlayerData(uid, currentGame);
        if (storedPlayerData) {
          setPlayerData(storedPlayerData);
        }
      }
    };
    loadStoredPlayerData();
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
    } else if (playerData?.PlayerInfo?.ShowcaseDetail?.AvatarList?.length > 0) {
      // 绝区零数据结构
      const avatarList = playerData.PlayerInfo.ShowcaseDetail.AvatarList;
      preloadAllImages(avatarList);
      setSelectedAvatarId(avatarList[0].Id);
    }
  }, [playerData?.avatarInfoList, playerData?.detailInfo?.avatarDetailList, playerData?.PlayerInfo?.ShowcaseDetail?.AvatarList, preloadAllImages]);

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

  // 初始化时预加载所有游戏的banner缓存
  useEffect(() => {
    const preloadAllBanners = async () => {
      if ((window as any).myAPI) {
        try {
          const bannerPromises = [
            (async () => {
              const url = await (window as any).myAPI.fetchBanner();
              return { game: GameType.GENSHIN, url };
            })(),
            (async () => {
              const url = await (window as any).myAPI.fetchSrBanner();
              return { game: GameType.STARRAIL, url };
            })(),
            (async () => {
              const url = await (window as any).myAPI.fetchZzzBanner();
              return { game: GameType.ZENLESS, url };
            })(),
            (async () => {
              const url = await (window as any).myAPI.fetchWwBanner();
              return { game: GameType.WUTHERING, url };
            })(),
            (async () => {
              const url = await (window as any).myAPI.fetchEndfieldBanner();
              return { game: GameType.ENDFIELD, url };
            })()
          ];

          const results = await Promise.all(bannerPromises);
          const newBannerCache: Record<string, string> = {};
          results.forEach(result => {
            if (result.url) {
              newBannerCache[result.game] = result.url;
            }
          });
          setBannerCache(newBannerCache);
          // 设置当前游戏的banner
          if (newBannerCache[currentGame]) {
            setBannerImageUrl(newBannerCache[currentGame]);
          }
        } catch (error) {
          console.error('预加载banner失败:', error);
        }
      }
    };

    preloadAllBanners();
  }, []); // 只在初始化时执行一次

  // 当当前游戏变化时，直接从缓存中获取banner
  useEffect(() => {
    if (bannerCache[currentGame]) {
      setBannerImageUrl(bannerCache[currentGame]);
    }
  }, [currentGame, bannerCache]);

  // 加载游戏图标
  useEffect(() => {
    // 首先从本地存储加载游戏信息
    const loadGamesFromLocalStorage = () => {
      try {
        if (typeof localStorage !== 'undefined') {
          const storedGames = localStorage.getItem('gameCache');
          if (storedGames) {
            try {
              const games = JSON.parse(storedGames);
              const icons: Record<GameType, string | null> = {
                [GameType.GENSHIN]: null,
                [GameType.STARRAIL]: null,
                [GameType.ZENLESS]: null,
                [GameType.WUTHERING]: null,
                [GameType.ENDFIELD]: null
              };
              
              games.forEach((game: any) => {
                if (game.name === GAME_NAMES[GameType.GENSHIN]) {
                  icons[GameType.GENSHIN] = game.iconBase64 || null;
                }
                if (game.name === GAME_NAMES[GameType.STARRAIL]) {
                  icons[GameType.STARRAIL] = game.iconBase64 || null;
                }
                if (game.name === GAME_NAMES[GameType.ZENLESS]) {
                  icons[GameType.ZENLESS] = game.iconBase64 || null;
                }
                if (game.name === GAME_NAMES[GameType.WUTHERING]) {
                  icons[GameType.WUTHERING] = game.iconBase64 || null;
                }
                if (game.name === GAME_NAMES[GameType.ENDFIELD]) {
                  icons[GameType.ENDFIELD] = game.iconBase64 || null;
                }
              });
              
              setGameIcons(icons);
              
              // 更新当前游戏路径和大小
              let currentGamePath: string | null = null;
              let currentGameSize: string = '0 GB';
              games.forEach((game: any) => {
                if (game.name === GAME_NAMES[GameType.GENSHIN] && currentGame === GameType.GENSHIN) {
                  currentGamePath = game.installRoot || null;
                  if (game.size) {
                    currentGameSize = game.size;
                  }
                }
                if (game.name === GAME_NAMES[GameType.STARRAIL] && currentGame === GameType.STARRAIL) {
                  currentGamePath = game.installRoot || null;
                  if (game.size) {
                    currentGameSize = game.size;
                  }
                }
                if (game.name === GAME_NAMES[GameType.ZENLESS] && currentGame === GameType.ZENLESS) {
                  currentGamePath = game.installRoot || null;
                  if (game.size) {
                    currentGameSize = game.size;
                  }
                }
                if (game.name === GAME_NAMES[GameType.WUTHERING] && currentGame === GameType.WUTHERING) {
                  currentGamePath = game.installRoot || null;
                  if (game.size) {
                    currentGameSize = game.size;
                  }
                }
                if (game.name === GAME_NAMES[GameType.ENDFIELD] && currentGame === GameType.ENDFIELD) {
                  currentGamePath = game.installRoot || null;
                  if (game.size) {
                    currentGameSize = game.size;
                  }
                }
              });
              
              if (currentGamePath) {
                setGamePath(currentGamePath);
              }
              setGameSize(currentGameSize);
              
              // 从本地存储加载到游戏信息，立即设置 gamesFound 为 true，使按钮变为可点击状态
              setGamesFound(games.length > 0);
              
              // 本地存储中有数据，直接从Electron获取最新信息
              fetchGamesFromElectron();
            } catch (parseError) {
              console.error('解析本地存储游戏信息失败:', parseError);
              // 解析失败，设置 gamesFound 为 false
              setGamesFound(false);
              // 然后从Electron获取游戏信息
              fetchGamesFromElectron();
            }
          } else {
            // 本地存储中没有数据，设置 gamesFound 为 false
            setGamesFound(false);
            // 然后从Electron获取游戏信息
            fetchGamesFromElectron();
          }
        } else {
          // 本地存储不可用，设置 gamesFound 为 false
          setGamesFound(false);
          // 然后从Electron获取游戏信息
          fetchGamesFromElectron();
        }
      } catch (error) {
        console.error('加载本地存储游戏信息失败:', error);
        // 加载失败，设置 gamesFound 为 false
        setGamesFound(false);
        // 然后从Electron获取游戏信息
        fetchGamesFromElectron();
      }
    };
    
    // 首先从本地存储加载
    loadGamesFromLocalStorage();
  }, []); // 空依赖数组，确保只在应用启动时执行一次
  
  // 游戏名称常量
  const GAME_NAMES = {
    [GameType.GENSHIN]: '原神',
    [GameType.STARRAIL]: '崩坏：星穹铁道',
    [GameType.ZENLESS]: '绝区零',
    [GameType.WUTHERING]: '鸣潮',
    [GameType.ENDFIELD]: '明日方舟：终末地'
  };

  // 从后端获取游戏信息
  const fetchGamesFromElectron = useCallback(async () => {
    try {
      console.log('开始获取游戏信息');
      console.log('isElectron:', isElectron);
      console.log('window.electron:', (window as any).electron);
      console.log('window.myAPI:', (window as any).myAPI);
      
      let games = [];
      // 优先使用 myAPI
      if ((window as any).myAPI?.findGames) {
        console.log('使用 myAPI');
        games = await (window as any).myAPI.findGames();
      }
      else {
        console.log('没有找到可用的 API');
      }
      
      console.log('后端返回的游戏列表:', games);
      // 设置游戏找到状态
      setGamesFound(games.length > 0);
      // 更新游戏图标
      const icons: Record<GameType, string | null> = {
        [GameType.GENSHIN]: null,
        [GameType.STARRAIL]: null,
        [GameType.ZENLESS]: null,
        [GameType.WUTHERING]: null,
        [GameType.ENDFIELD]: null
      };
      
      // 查找当前游戏的路径
      let currentGamePath: string | null = null;
      let currentGameSize: string = '0 GB';
      games.forEach((game: any) => {
        // 这里的 game.name 必须与 main.cjs 中 GAME_RULES 的 name 严格一致
        if (game.name === GAME_NAMES[GameType.GENSHIN]) {
          icons[GameType.GENSHIN] = game.iconBase64 || null;
          if (currentGame === GameType.GENSHIN) {
            currentGamePath = game.installRoot || null;
            if (game.size) {
              currentGameSize = game.size;
            }
          }
        }
        if (game.name === GAME_NAMES[GameType.STARRAIL]) {
          icons[GameType.STARRAIL] = game.iconBase64 || null;
          if (currentGame === GameType.STARRAIL) {
            currentGamePath = game.installRoot || null;
            if (game.size) {
              currentGameSize = game.size;
            }
          }
        }
        if (game.name === GAME_NAMES[GameType.ZENLESS]) {
          icons[GameType.ZENLESS] = game.iconBase64 || null;
          if (currentGame === GameType.ZENLESS) {
            currentGamePath = game.installRoot || null;
            if (game.size) {
              currentGameSize = game.size;
            }
          }
        }
        if (game.name === GAME_NAMES[GameType.WUTHERING]) {
          icons[GameType.WUTHERING] = game.iconBase64 || null;
          if (currentGame === GameType.WUTHERING) {
            currentGamePath = game.installRoot || null;
            if (game.size) {
              currentGameSize = game.size;
            }
          }
        }
        if (game.name === GAME_NAMES[GameType.ENDFIELD]) {
          icons[GameType.ENDFIELD] = game.iconBase64 || null;
          if (currentGame === GameType.ENDFIELD) {
            currentGamePath = game.installRoot || null;
            if (game.size) {
              currentGameSize = game.size;
            }
          }
        }
      });
      
      console.log('匹配后的图标:', icons);
      console.log('当前游戏路径:', currentGamePath);
      console.log('当前游戏大小:', currentGameSize);
      setGameIcons(icons);
      
      // 更新当前游戏路径和大小
      if (currentGamePath) {
        setGamePath(currentGamePath);
      }
      setGameSize(currentGameSize);
      
      // 保存游戏信息到本地存储
      try {
        if (typeof localStorage !== 'undefined') {
          const gamesToCache = games.map((game: any) => {
            // 仅保留小尺寸图标（或压缩），避免 localStorage 超限
            const icon = game.iconBase64?.length < 100000 ? game.iconBase64 : null;
            return { ...game, iconBase64: icon };
          });
          localStorage.setItem('gameCache', JSON.stringify(gamesToCache));
        }
      } catch (error) {
        console.error('保存游戏信息到本地存储失败:', error);
      }
    } catch (error) {
      console.error('获取游戏信息失败:', error);
      // 兜底：不使用默认路径，保持为 null
      // 没找到就是未设置
    }
  }, [currentGame]);



  // 当playerData加载完成时，隐藏输入组件
  useEffect(() => {
    console.log('playerData 变化:', playerData);
    // 检查playerData是否真正包含可显示的数据
    const hasValidData = playerData && (
      playerData.playerInfo || 
      (currentGame === GameType.STARRAIL && playerData.detailInfo) || 
      (currentGame === GameType.ZENLESS && playerData.PlayerInfo)
    );
    console.log('hasValidData:', hasValidData);
    if (hasValidData) {
      console.log('playerData 加载完成，隐藏输入组件');
      setInputsVisible(false);
    }
  }, [playerData, currentGame]);

  // 监控 inputsVisible 状态变化
  useEffect(() => {
    console.log('inputsVisible 状态变化:', inputsVisible);
  }, [inputsVisible]);

  // 当输入组件隐藏时，自动收纳侧边栏
  useEffect(() => {
    // 当输入组件隐藏（玩家信息展示）时，自动收纳侧边栏
    if (!inputsVisible) {
      setSidebarCollapsed(true);
    }
  }, [inputsVisible]);
  
  // 当当前游戏变化时，从本地缓存更新游戏路径和大小，避免重新获取
  useEffect(() => {
    // 从本地存储中获取游戏信息，避免每次切换都调用IPC
    if (typeof localStorage !== 'undefined') {
      const storedGames = localStorage.getItem('gameCache');
      if (storedGames) {
        try {
          const games = JSON.parse(storedGames);
          // 查找当前游戏的路径和大小
          let currentGamePath: string | null = null;
          let currentGameSize: string = '0 GB';
          games.forEach((game: any) => {
            if (game.name === GAME_NAMES[currentGame]) {
              currentGamePath = game.installRoot || null;
              if (game.size) {
                currentGameSize = game.size;
              }
            }
          });
          
          if (currentGamePath) {
            setGamePath(currentGamePath);
          }
          setGameSize(currentGameSize);
        } catch (parseError) {
          console.error('解析本地存储游戏信息失败:', parseError);
        }
      }
    }
  }, [currentGame]);

  // 拖拽事件处理函数
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setStartY(e.clientY);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging) {
      const deltaY = e.clientY - startY;
      // 如果向下拖拽超过50px，显示输入组件
      if (deltaY > 50) {
        setInputsVisible(true);
      }
      // 如果向上拖拽超过50px，隐藏输入组件
      if (deltaY < -50) {
        setInputsVisible(false);
      }
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // 侧边栏拖动事件处理函数
  const handleSidebarMouseDown = (e: React.MouseEvent) => {
    setIsSidebarDragging(true);
    setStartX(e.clientX);
  };

  const handleSidebarMouseMove = (e: React.MouseEvent) => {
    if (isSidebarDragging) {
      const deltaX = e.clientX - startX;
      // 提高灵敏度，减小阈值到15px
      // 向右拖动超过15px，展开侧边栏
      if (deltaX > 15) {
        setSidebarCollapsed(false);
        // 不结束拖动状态，允许继续来回拖拽
        setStartX(e.clientX); // 重置起始位置
      }
      // 向左拖动超过15px，收缩侧边栏
      if (deltaX < -15) {
        setSidebarCollapsed(true);
        // 不结束拖动状态，允许继续来回拖拽
        setStartX(e.clientX); // 重置起始位置
      }
    }
  };

  const handleSidebarMouseUp = () => {
    setIsSidebarDragging(false);
  };

  const handleSidebarMouseLeave = () => {
    setIsSidebarDragging(false);
  };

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
  }, [selectedAvatarId]);

  // 处理玩家数据获取
  const handleGetPlayerData = useCallback(async () => {
    if (!uid) {
      setError('请输入玩家 UID');
      return;
    }
    
    setLoading(true);
    setError(null);
    setDataFetchMode(true);
    
    try {
      // 只获取完整数据
      const fullData = await fetchPlayerData(uid, currentGame);
      // 完整数据获取成功后更新
      setPlayerData(fullData);
      await savePlayerData(uid, currentGame, fullData);
      // 强制触发一次重渲染
      setTimeout(() => {
        setPlayerData({...fullData});
      }, 100);
      // 保持在数据获取模式，以便在获取数据后仍然能显示玩家信息
    } catch (err: any) {
      setError(err.message || '获取玩家数据失败');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [uid, currentGame]);

  // 处理抽卡记录获取
  const handleGetGachaRecords = useCallback(async () => {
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
    setDataFetchMode(true);
    
    try {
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
        
        // 使用新的 GachaService 方法从 URL 获取抽卡记录
        const gameTypeMap: Record<GameType, 'genshin' | 'starrail' | 'zenless'> = {
          [GameType.GENSHIN]: 'genshin',
          [GameType.STARRAIL]: 'starrail',
          [GameType.ZENLESS]: 'zenless',
          [GameType.WUTHERING]: 'starrail', // 鸣潮暂时使用 starrail 类型
          [GameType.ENDFIELD]: 'starrail' // 明日方舟：终末地暂时使用 starrail 类型
        };
        const records = await GachaService.getRecordsFromUrl(gachaUrl, gameTypeMap[currentGame], uid);
        setGachaRecords(records);
        await saveGachaRecords(uid, currentGame, records);
      } else {
        // 通过 UID 获取抽卡记录
        const gameTypeMap: Record<GameType, 'genshin' | 'starrail' | 'zenless'> = {
          [GameType.GENSHIN]: 'genshin',
          [GameType.STARRAIL]: 'starrail',
          [GameType.ZENLESS]: 'zenless',
          [GameType.WUTHERING]: 'starrail', // 鸣潮暂时使用 starrail 类型
          [GameType.ENDFIELD]: 'starrail' // 明日方舟：终末地暂时使用 starrail 类型
        };
        const gameType = gameTypeMap[currentGame];
        
        // 1. 先从本地存储获取数据并显示
        console.log('Getting gacha records from local storage');
        const localRecords = await getStoredGachaRecords(uid, currentGame);
        let hasData = localRecords.length > 0;
        if (hasData) {
          console.log(`Found ${localRecords.length} records in local storage`);
          setGachaRecords(localRecords);
        }
        
        // 2. 同时从本地文件系统获取最新数据
        console.log('Getting gacha records from local file system');
        try {
          const localFileRecords = await GachaService.getRecordsFromLocal(gameType, uid);
          console.log(`Found ${localFileRecords.length} records from local file system`);
          if (localFileRecords.length > 0) {
            setGachaRecords(localFileRecords);
            await saveGachaRecords(uid, currentGame, localFileRecords);
            console.log('Saved records to local storage');
            hasData = true;
          }
        } catch (error: any) {
          console.error('Error getting records from local file system:', error);
        }
        
        // 如果没有获取到任何数据，显示提示框
        if (!hasData) {
          setShowGachaAlert(true);
        }
      }
    } catch (err: any) {
      setError(err.message || '获取抽卡记录失败');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [uid, gachaUrl, gachaQueryMode, currentGame]);

  // 获取概率曲线数据
  const getProbabilityCurve = useCallback(() => {
    const config = getGachaConfig(currentGame);
    return generateProbabilityCurve(config);
  }, [currentGame]);

// 优化：将星铁和绝区零的复杂计算移到独立函数中
const calculateStarrailAvatar = (detail: any, hsrData: any, playerData: any) => {
  // ===================== 1. 初始化基础数据（严格对齐星铁公式）=====================
  // 基础属性结构：{ base: 基础白值, flat: 固定加成, percent: 百分比加成 }
  const baseStats = {
    HP: { base: 0, flat: 0, percent: 0 },
    Attack: { base: 0, flat: 0, percent: 0 },
    Defence: { base: 0, flat: 0, percent: 0 },
    Speed: { base: 0, flat: 0, percent: 0 },
  };

  // 百分比属性结构（基础值+额外加成）
  const percentStats = {
    CriticalChance: { base: 0.05, add: 0 }, // 全角色基础暴击率5%
    CriticalDamage: { base: 0.5, add: 0 },   // 全角色基础暴伤50%
    BreakDamageAddedRatio: { base: 0, add: 0 },
    StatusResistance: { base: 0, add: 0 },
    StatusProbability: { base: 0, add: 0 },
    SPRatioBase: { base: 1.0, add: 0 }, // 基础能量恢复100%
    HealExp: { base: 0, add: 0 },
    // 全元素增伤
    QuantumAddedRatio: { base: 0, add: 0 },
    FireAddedRatio: { base: 0, add: 0 },
    IceAddedRatio: { base: 0, add: 0 },
    ThunderAddedRatio: { base: 0, add: 0 },
    WindAddedRatio: { base: 0, add: 0 },
    ImaginaryAddedRatio: { base: 0, add: 0 },
    PhysicalAddedRatio: { base: 0, add: 0 },
  };

  // ===================== 2. 加载角色基础白值（从元数据，无修改）=====================
  const avatarData = hsrData.avatars ? hsrData.avatars[detail.avatarId] : null;
  const promotion = detail.promotion || 0;
  const level = detail.level || 80;
  let promoData = null;
  if (avatarData && avatarData.Promotion && avatarData.Promotion[promotion]) {
    promoData = avatarData.Promotion[promotion];
    baseStats.HP.base = promoData.HPBase + (promoData.HPAdd || 0) * (level - 1);
    baseStats.Attack.base = promoData.AttackBase + (promoData.AttackAdd || 0) * (level - 1);
    baseStats.Defence.base = promoData.DefenceBase + (promoData.DefenceAdd || 0) * (level - 1);
    baseStats.Speed.base = promoData.SpeedBase || 100;
  }

  // ===================== 3. 叠加光锥基础属性（移除触发型buff，仅保留常驻）=====================
  let lightConeTid = null;
  let lightConePromotion = 0;
  let lightConeLevel = 80;
  let weaponData = null;
  if (detail.equipment) {
    lightConeTid = detail.equipment.tid;
    lightConePromotion = detail.equipment.promotion || 0;
    lightConeLevel = detail.equipment.level || 80;
    weaponData = hsrData.weapons ? hsrData.weapons[lightConeTid] : null;
    
    // 光锥基础白值叠加（无修改）
    if (weaponData && weaponData.Promotion && weaponData.Promotion[lightConePromotion]) {
      const weaponPromo = weaponData.Promotion[lightConePromotion];
      baseStats.HP.base += weaponPromo.BaseHP + (weaponPromo.BaseHPAdd || 0) * (lightConeLevel - 1);
      baseStats.Attack.base += weaponPromo.BaseAttack + (weaponPromo.BaseAttackAdd || 0) * (lightConeLevel - 1);
      baseStats.Defence.base += weaponPromo.BaseDefence + (weaponPromo.BaseDefenceAdd || 0) * (lightConeLevel - 1);
    } else if (detail.equipment._flat && detail.equipment._flat.props) {
      // 从_flat中获取光锥属性
      detail.equipment._flat.props.forEach((prop: any) => {
        const { type, value } = prop;
        const val = Number(value) || 0;
        switch (type) {
          case 'BaseHP': baseStats.HP.base += val; break;
          case 'BaseAttack': baseStats.Attack.base += val; break;
          case 'BaseDefence': baseStats.Defence.base += val; break;
        }
      });
    }

    // 仅保留光锥无条件常驻加成，移除所有触发型buff
    const lightConeRank = detail.equipment.rank || 1;
    // 从weapons.json中读取光锥效果
    if (weaponData && weaponData.EquipmentSkill && weaponData.EquipmentSkill[lightConeRank] && weaponData.EquipmentSkill[lightConeRank].props) {
      const skillProps = weaponData.EquipmentSkill[lightConeRank].props;
      Object.entries(skillProps).forEach(([propType, value]) => {
        const val = Number(value) || 0;
        switch (propType) {
          case 'HPAddedRatio': baseStats.HP.percent += val; break;
          case 'AttackAddedRatio': baseStats.Attack.percent += val; break;
          case 'DefenceAddedRatio': baseStats.Defence.percent += val; break;
          case 'SpeedAddedRatio': baseStats.Speed.percent += val; break;
          case 'CriticalChanceBase': percentStats.CriticalChance.add += val; break;
          case 'CriticalDamageBase': percentStats.CriticalDamage.add += val; break;
          case 'BreakDamageAddedRatioBase': percentStats.BreakDamageAddedRatio.add += val; break;
          case 'SPRatioBase': percentStats.SPRatioBase.add += val; break;
          case 'StatusProbabilityBase': percentStats.StatusProbability.add += val; break;
          case 'StatusResistanceBase': percentStats.StatusResistance.add += val; break;
          case 'HealExpBase': percentStats.HealExp.add += val; break;
          case 'QuantumAddedRatio': percentStats.QuantumAddedRatio.add += val; break;
          case 'FireAddedRatio': percentStats.FireAddedRatio.add += val; break;
          case 'IceAddedRatio': percentStats.IceAddedRatio.add += val; break;
          case 'ThunderAddedRatio': percentStats.ThunderAddedRatio.add += val; break;
          case 'WindAddedRatio': percentStats.WindAddedRatio.add += val; break;
          case 'ImaginaryAddedRatio': percentStats.ImaginaryAddedRatio.add += val; break;
          case 'PhysicalAddedRatio': percentStats.PhysicalAddedRatio.add += val; break;
        }
      });
    }
  }

  // ===================== 4. 累加遗器属性（修复：补全属性映射，移除错误累加）=====================
  if (detail.relicList) {
    detail.relicList.forEach((relic: any) => {
      if (relic._flat && relic._flat.props) {
        relic._flat.props.forEach((prop: any) => {
          const { type, value } = prop;
          const val = Number(value) || 0;
          
          switch (type) {
            // 固定值属性
            case 'HPDelta': baseStats.HP.flat += val; break;
            case 'AttackDelta': baseStats.Attack.flat += val; break;
            case 'DefenceDelta': baseStats.Defence.flat += val; break;
            case 'SpeedDelta': baseStats.Speed.flat += val; break;
            // 百分比属性
            case 'HPAddedRatio': baseStats.HP.percent += val; break;
            case 'AttackAddedRatio': baseStats.Attack.percent += val; break;
            case 'DefenceAddedRatio': baseStats.Defence.percent += val; break;
            case 'SpeedAddedRatio': baseStats.Speed.percent += val; break;
            // 暴击/暴伤
            case 'CriticalChance':
            case 'CriticalChanceBase': percentStats.CriticalChance.add += val; break;
            case 'CriticalDamage':
            case 'CriticalDamageBase': percentStats.CriticalDamage.add += val; break;
            // 功能性属性
            case 'BreakDamageAddedRatio':
            case 'BreakDamageAddedRatioBase': percentStats.BreakDamageAddedRatio.add += val; break;
            case 'StatusResistance': percentStats.StatusResistance.add += val; break;
            case 'StatusProbability': percentStats.StatusProbability.add += val; break;
            case 'SPRatioBase': percentStats.SPRatioBase.add += val; break;
            case 'HealExp':
            case 'HealExpBase': percentStats.HealExp.add += val; break;
            // 全元素增伤
            case 'QuantumAddedRatio': percentStats.QuantumAddedRatio.add += val; break;
            case 'FireAddedRatio': percentStats.FireAddedRatio.add += val; break;
            case 'IceAddedRatio': percentStats.IceAddedRatio.add += val; break;
            case 'ThunderAddedRatio': percentStats.ThunderAddedRatio.add += val; break;
            case 'WindAddedRatio': percentStats.WindAddedRatio.add += val; break;
            case 'ImaginaryAddedRatio': percentStats.ImaginaryAddedRatio.add += val; break;
            case 'PhysicalAddedRatio': percentStats.PhysicalAddedRatio.add += val; break;
          }
        });
      }
    });
  }

  // ===================== 5. 累加行迹/星魂属性（修复：补全全属性映射，无遗漏）=====================
  // 行迹属性（全属性覆盖，无遗漏）
  if (detail.skillTreeList) {
    detail.skillTreeList.forEach(skillTree => {
      const pointId = skillTree.pointId;
      const level = skillTree.level;
      const treeInfo = hsrData.tree ? hsrData.tree[pointId] : null;
      if (treeInfo && treeInfo[level] && treeInfo[level].props) {
        Object.entries(treeInfo[level].props).forEach(([propType, value]) => {
          const val = Number(value) || 0;
          switch (propType) {
            case 'HPAddedRatio': baseStats.HP.percent += val; break;
            case 'AttackAddedRatio': baseStats.Attack.percent += val; break;
            case 'DefenceAddedRatio': baseStats.Defence.percent += val; break;
            case 'SpeedDelta': baseStats.Speed.flat += val; break;
            case 'SpeedAddedRatio': baseStats.Speed.percent += val; break;
            case 'CriticalChanceBase': percentStats.CriticalChance.add += val; break;
            case 'CriticalDamageBase': percentStats.CriticalDamage.add += val; break;
            case 'BreakDamageAddedRatioBase': percentStats.BreakDamageAddedRatio.add += val; break;
            case 'StatusProbabilityBase': percentStats.StatusProbability.add += val; break;
            case 'StatusResistanceBase': percentStats.StatusResistance.add += val; break;
            case 'HealExpBase': percentStats.HealExp.add += val; break;
            case 'SPRatioBase': percentStats.SPRatioBase.add += val; break;
            // 全元素增伤覆盖
            case 'QuantumAddedRatio': percentStats.QuantumAddedRatio.add += val; break;
            case 'FireAddedRatio': percentStats.FireAddedRatio.add += val; break;
            case 'IceAddedRatio': percentStats.IceAddedRatio.add += val; break;
            case 'ThunderAddedRatio': percentStats.ThunderAddedRatio.add += val; break;
            case 'WindAddedRatio': percentStats.WindAddedRatio.add += val; break;
            case 'ImaginaryAddedRatio': percentStats.ImaginaryAddedRatio.add += val; break;
            case 'PhysicalAddedRatio': percentStats.PhysicalAddedRatio.add += val; break;
          }
        });
      }
    });
  }

  // 星魂属性（仅添加无条件常驻面板加成，触发型一律不计入）
  const rank = detail.rank || 0;
  // 从ranks.json中读取星魂效果
  if (hsrData.ranks && hsrData.ranks[detail.avatarId]) {
    const rankData = hsrData.ranks[detail.avatarId];
    for (let i = 1; i <= rank; i++) {
      if (rankData[i] && rankData[i].props) {
        Object.entries(rankData[i].props).forEach(([propType, value]) => {
          const val = Number(value) || 0;
          switch (propType) {
            case 'HPAddedRatio': baseStats.HP.percent += val; break;
            case 'AttackAddedRatio': baseStats.Attack.percent += val; break;
            case 'DefenceAddedRatio': baseStats.Defence.percent += val; break;
            case 'SpeedAddedRatio': baseStats.Speed.percent += val; break;
            case 'CriticalChanceBase': percentStats.CriticalChance.add += val; break;
            case 'CriticalDamageBase': percentStats.CriticalDamage.add += val; break;
            case 'BreakDamageAddedRatioBase': percentStats.BreakDamageAddedRatio.add += val; break;
            case 'SPRatioBase': percentStats.SPRatioBase.add += val; break;
            case 'StatusProbabilityBase': percentStats.StatusProbability.add += val; break;
            case 'StatusResistanceBase': percentStats.StatusResistance.add += val; break;
            case 'HealExpBase': percentStats.HealExp.add += val; break;
            case 'QuantumAddedRatio': percentStats.QuantumAddedRatio.add += val; break;
            case 'FireAddedRatio': percentStats.FireAddedRatio.add += val; break;
            case 'IceAddedRatio': percentStats.IceAddedRatio.add += val; break;
            case 'ThunderAddedRatio': percentStats.ThunderAddedRatio.add += val; break;
            case 'WindAddedRatio': percentStats.WindAddedRatio.add += val; break;
            case 'ImaginaryAddedRatio': percentStats.ImaginaryAddedRatio.add += val; break;
            case 'PhysicalAddedRatio': percentStats.PhysicalAddedRatio.add += val; break;
          }
        });
      }
    }
  }

  // ===================== 6. 计算套装数量 ======================
  // 修复：使用tid查找对应的遗器，获取SetID
  const setCountMap = new Map<number, number>();
  if (detail.relicList) {
    detail.relicList.forEach((relic: any) => {
      let setId = undefined;
      if (relic.tid && hsrData.relics?.Items) {
        const relicItem = hsrData.relics.Items[relic.tid.toString()];
        if (relicItem) {
          setId = relicItem.SetID;
        }
      }
      if (setId !== undefined) {
        setCountMap.set(setId, (setCountMap.get(setId) || 0) + 1);
      }
    });
  }

  // ===================== 7. 套装效果处理 ======================
  const setBonus = {
    HP: 0, Attack: 0, Defence: 0, Speed: 0,
    CriticalChance: 0, CriticalDamage: 0, BreakDamage: 0,
    EnergyRecharge: 0, StatusProbability: 0, StatusResistance: 0, HealExp: 0,
    // 元素增伤统一存储，无重复累加
    QuantumAddedRatio: 0, FireAddedRatio: 0, IceAddedRatio: 0,
    ThunderAddedRatio: 0, WindAddedRatio: 0, ImaginaryAddedRatio: 0, PhysicalAddedRatio: 0
  };

  // 遍历套装，仅处理2/4件套无条件常驻效果，移除所有特殊战斗内逻辑
  setCountMap.forEach((count, setId) => {
    // 检查setId是否为undefined
    if (setId === undefined) {
      return;
    }
    const setIdStr = setId.toString();
    const setData = hsrData.relics?.Sets ? hsrData.relics.Sets[setIdStr] : null;
    if (!setData || !setData.SetSkills) return;

    // 2件套效果
    if (count >= 2 && setData.SetSkills['2']?.props) {
      Object.entries(setData.SetSkills['2'].props).forEach(([propType, value]) => {
        const val = Number(value) || 0;
        // 【修复】switch无重复case，无穿透，每个case带break
        switch (propType) {
          case 'HPAddedRatio': setBonus.HP += val; break;
          case 'AttackAddedRatio': setBonus.Attack += val; break;
          case 'DefenceAddedRatio': setBonus.Defence += val; break;
          case 'SpeedAddedRatio': setBonus.Speed += val; break;
          case 'CriticalChanceBase': setBonus.CriticalChance += val; break;
          case 'CriticalDamageBase': setBonus.CriticalDamage += val; break;
          case 'BreakDamageAddedRatioBase': setBonus.BreakDamage += val; break;
          case 'SPRatioBase': setBonus.EnergyRecharge += val; break;
          case 'StatusProbabilityBase': setBonus.StatusProbability += val; break;
          case 'StatusResistanceBase': setBonus.StatusResistance += val; break;
          case 'HealExpBase': setBonus.HealExp += val; break;
          case 'HealRatioBase': setBonus.HealExp += val; break;
          // 元素增伤直接赋值到setBonus，无重复累加
          case 'QuantumAddedRatio': setBonus.QuantumAddedRatio += val; break;
          case 'FireAddedRatio': setBonus.FireAddedRatio += val; break;
          case 'IceAddedRatio': setBonus.IceAddedRatio += val; break;
          case 'ThunderAddedRatio': setBonus.ThunderAddedRatio += val; break;
          case 'WindAddedRatio': setBonus.WindAddedRatio += val; break;
          case 'ImaginaryAddedRatio': setBonus.ImaginaryAddedRatio += val; break;
          case 'PhysicalAddedRatio': setBonus.PhysicalAddedRatio += val; break;
        }
      });
    }

    // 4件套效果
    if (count >= 4 && setData.SetSkills['4']?.props) {
      Object.entries(setData.SetSkills['4'].props).forEach(([propType, value]) => {
        const val = Number(value) || 0;
        switch (propType) {
          case 'HPAddedRatio': setBonus.HP += val; break;
          case 'AttackAddedRatio': setBonus.Attack += val; break;
          case 'DefenceAddedRatio': setBonus.Defence += val; break;
          case 'SpeedAddedRatio': setBonus.Speed += val; break;
          case 'CriticalChanceBase': setBonus.CriticalChance += val; break;
          case 'CriticalDamageBase': setBonus.CriticalDamage += val; break;
          case 'BreakDamageAddedRatioBase': setBonus.BreakDamage += val; break;
          case 'SPRatioBase': setBonus.EnergyRecharge += val; break;
          case 'StatusProbabilityBase': setBonus.StatusProbability += val; break;
          case 'StatusResistanceBase': setBonus.StatusResistance += val; break;
          case 'HealExpBase': setBonus.HealExp += val; break;
          case 'HealRatioBase': setBonus.HealExp += val; break;
          case 'QuantumAddedRatio': setBonus.QuantumAddedRatio += val; break;
          case 'FireAddedRatio': setBonus.FireAddedRatio += val; break;
          case 'IceAddedRatio': setBonus.IceAddedRatio += val; break;
          case 'ThunderAddedRatio': setBonus.ThunderAddedRatio += val; break;
          case 'WindAddedRatio': setBonus.WindAddedRatio += val; break;
          case 'ImaginaryAddedRatio': setBonus.ImaginaryAddedRatio += val; break;
          case 'PhysicalAddedRatio': setBonus.PhysicalAddedRatio += val; break;
        }
      });
    }
  });

  // ===================== 8. 计算最终属性（严格遵循星铁官方公式）=====================
  // 基础属性最终公式：最终值 = 基础白值 × (1 + 自身百分比 + 套装百分比) + 固定值
  const finalStats = {
    HP: baseStats.HP.base * (1 + baseStats.HP.percent + setBonus.HP) + baseStats.HP.flat,
    Attack: baseStats.Attack.base * (1 + baseStats.Attack.percent + setBonus.Attack) + baseStats.Attack.flat,
    Defence: baseStats.Defence.base * (1 + baseStats.Defence.percent + setBonus.Defence) + baseStats.Defence.flat,
    Speed: baseStats.Speed.base * (1 + baseStats.Speed.percent + setBonus.Speed) + baseStats.Speed.flat,
  };

  // 百分比属性最终公式：最终值 = 基础值 + 自身加成 + 套装加成
  const finalPercentStats = {
    CriticalChance: percentStats.CriticalChance.base + percentStats.CriticalChance.add + setBonus.CriticalChance,
    CriticalDamage: percentStats.CriticalDamage.base + percentStats.CriticalDamage.add + setBonus.CriticalDamage,
    BreakDamageAddedRatio: percentStats.BreakDamageAddedRatio.base + percentStats.BreakDamageAddedRatio.add + setBonus.BreakDamage,
    StatusResistance: percentStats.StatusResistance.base + percentStats.StatusResistance.add + setBonus.StatusResistance,
    StatusProbability: percentStats.StatusProbability.base + percentStats.StatusProbability.add + setBonus.StatusProbability,
    SPRatioBase: percentStats.SPRatioBase.base + percentStats.SPRatioBase.add + setBonus.EnergyRecharge,
    HealExp: percentStats.HealExp.base + percentStats.HealExp.add + setBonus.HealExp,
    // 元素增伤最终值
    QuantumAddedRatio: percentStats.QuantumAddedRatio.base + percentStats.QuantumAddedRatio.add + setBonus.QuantumAddedRatio,
    FireAddedRatio: percentStats.FireAddedRatio.base + percentStats.FireAddedRatio.add + setBonus.FireAddedRatio,
    IceAddedRatio: percentStats.IceAddedRatio.base + percentStats.IceAddedRatio.add + setBonus.IceAddedRatio,
    ThunderAddedRatio: percentStats.ThunderAddedRatio.base + percentStats.ThunderAddedRatio.add + setBonus.ThunderAddedRatio,
    WindAddedRatio: percentStats.WindAddedRatio.base + percentStats.WindAddedRatio.add + setBonus.WindAddedRatio,
    ImaginaryAddedRatio: percentStats.ImaginaryAddedRatio.base + percentStats.ImaginaryAddedRatio.add + setBonus.ImaginaryAddedRatio,
    PhysicalAddedRatio: percentStats.PhysicalAddedRatio.base + percentStats.PhysicalAddedRatio.add + setBonus.PhysicalAddedRatio,
  };

  // ===================== 9. 构建最终属性数组（对齐游戏显示格式）=====================
  const properties = [];
  // 基础属性渲染
  Object.entries(finalStats).forEach(([type, totalValue]) => {
    const base = baseStats[type as keyof typeof baseStats].base;
    const flat = baseStats[type as keyof typeof baseStats].flat;
    const percent = baseStats[type as keyof typeof baseStats].percent + (setBonus[type as keyof typeof setBonus] || 0);
    const extraValue = base * percent + flat; // 绿字总值
    
    // 基础属性：生命、攻击、防御保留到个位，速度保留到个位
    let extraValueFinal, totalValueFinal, decimal;
    if (type === 'Speed') {
      // 速度保留到个位（丢弃小数部分）
      extraValueFinal = Math.floor(extraValue);
      totalValueFinal = Math.floor(totalValue);
      decimal = 0;
    } else {
      // 生命、攻击、防御保留到个位（丢弃小数部分）
      extraValueFinal = Math.floor(extraValue);
      totalValueFinal = Math.floor(totalValue);
      decimal = 0;
    }
    
    // 获取光锥基础数据
    const weaponPromo = detail.equipment && weaponData && weaponData.Promotion && weaponData.Promotion[lightConePromotion] ? weaponData.Promotion[lightConePromotion] : null;
    
    properties.push({
      type,
      baseValue: base,
      extraValue: extraValueFinal,
      totalValue: totalValueFinal,
      isFlat: true,
      decimal: decimal,
      // 添加详细计算数据
      calculation: {
        characterBase: promoData ? {
          HP: promoData.HPBase + (promoData.HPAdd || 0) * (level - 1),
          Attack: promoData.AttackBase + (promoData.AttackAdd || 0) * (level - 1),
          Defence: promoData.DefenceBase + (promoData.DefenceAdd || 0) * (level - 1),
          Speed: promoData.SpeedBase || 100
        } : null,
        lightConeBase: detail.equipment && weaponPromo ? {
          HP: weaponPromo.BaseHP + (weaponPromo.BaseHPAdd || 0) * (lightConeLevel - 1),
          Attack: weaponPromo.BaseAttack + (weaponPromo.BaseAttackAdd || 0) * (lightConeLevel - 1),
          Defence: weaponPromo.BaseDefence + (weaponPromo.BaseDefenceAdd || 0) * (lightConeLevel - 1)
        } : null,
        relicFlat: baseStats[type as keyof typeof baseStats].flat,
        relicPercent: baseStats[type as keyof typeof baseStats].percent,
        setBonus: setBonus[type as keyof typeof setBonus] || 0,
        totalPercent: percent
      }
    });
  });

  // 百分比属性渲染（仅显示有数值的）
  Object.entries(finalPercentStats).forEach(([type, totalValue]) => {
    if (totalValue <= 0 && type !== 'SPRatioBase') return;
    
    const base = percentStats[type as keyof typeof percentStats].base;
    const add = percentStats[type as keyof typeof percentStats].add + (setBonus[type as keyof typeof setBonus] || 0);
    
    // 百分比属性：保留到0.1%（丢弃更小的小数部分）
    const extraValueFinal = Math.floor(add * 1000) / 1000;
    const totalValueFinal = Math.floor(totalValue * 1000) / 1000;
    
    properties.push({
      type,
      baseValue: base,
      extraValue: add,
      totalValue: totalValue,
      isFlat: false,
      decimal: 1,
      // 添加详细计算数据
      calculation: {
        base: base,
        relicAdd: percentStats[type as keyof typeof percentStats].add - (setBonus[type as keyof typeof setBonus] || 0),
        setBonus: setBonus[type as keyof typeof setBonus] || 0,
        totalAdd: add
      }
    });
  });

  return {
    avatarId: detail.avatarId,
    level: detail.level,
    rank: detail.rank || 0,
    equipment: detail.equipment,
    relicList: detail.relicList,
    properties: properties,
    avatarDetailList: [detail],
    detailInfo: playerData.detailInfo,
    setCountMap: setCountMap,
    // 调试用中间值，上线可删除
    debug: { baseStats, setBonus, finalStats, finalPercentStats }
  };
};

const calculateZenlessAvatar = (detail: any, playerData: any) => {
  // 构建属性数组
  const properties = [];
  
  // 基础属性
  properties.push(
    { name: '等级', value: detail.Level },
    { name: '突破等级', value: detail.PromotionLevel },
    { name: '心境等级', value: detail.TalentLevel }
  );
  
  // 技能等级
  const skillLevels = detail.SkillLevelList.map((skill: any) => {
    const skillNames = ['基础攻击', '特殊攻击', '闪避', '终极技能', '核心技能', '辅助技能'];
    return {
      name: skillNames[skill.Index] || `技能 ${skill.Index}`,
      level: skill.Level
    };
  });
  
  // 驱动盘
  const driveDisks = detail.EquippedList.map((disk: any) => ({
    id: disk.Equipment.Id,
    name: `驱动盘 ${disk.Slot}`,
    level: disk.Equipment.Level,
    rarity: disk.Equipment.BreakLevel
  }));
  
  // 武器
  const weapon = detail.Weapon ? {
    id: detail.Weapon.Id,
    name: '武器',
    level: detail.Weapon.Level,
    breakLevel: detail.Weapon.BreakLevel
  } : null;
  
  return {
    avatarId: detail.Id,
    level: detail.Level,
    talentLevel: detail.TalentLevel,
    promotionLevel: detail.PromotionLevel,
    weapon: weapon,
    driveDisks: driveDisks,
    skillLevels: skillLevels,
    properties: properties,
    avatarList: [detail],
    playerInfo: playerData.PlayerInfo
  };
};

const selectedAvatar = useMemo(() => {
  if (!selectedAvatarId) return null;
  
  if (currentGame === GameType.STARRAIL && playerData?.detailInfo?.avatarDetailList && hsrData.loaded) {
    // 处理星铁数据结构
    const detail = playerData.detailInfo.avatarDetailList.find(
      (item: any) => item.avatarId === selectedAvatarId
    );
    if (detail) {
      return calculateStarrailAvatar(detail, hsrData, playerData);
    }
  } else if (currentGame === GameType.ZENLESS && playerData?.PlayerInfo?.ShowcaseDetail?.AvatarList && zzzData.loaded) {
    // 处理绝区零数据结构
    const detail = playerData.PlayerInfo.ShowcaseDetail.AvatarList.find(
      (item: any) => item.Id === selectedAvatarId
    );
    if (detail) {
      return calculateZenlessAvatar(detail, playerData);
    }
  } else if (playerData?.avatarInfoList) {
    // 原神数据结构保持不变
    return playerData.avatarInfoList.find(
      (avatar: any) => avatar.avatarId === selectedAvatarId
    );
  }
  
  return null;
}, [playerData?.avatarInfoList, playerData?.detailInfo, playerData?.PlayerInfo, selectedAvatarId, currentGame, hsrData.loaded, zzzData.loaded]);
  // 缓存立绘URL（和原优化一致，仅替换工具函数）
  const avatarSplashUrl = useMemo(() => {
    if (!selectedAvatar) return '';
    if (currentGame === GameType.STARRAIL) {
      // 使用星铁立绘URL
      return getHsrAvatarCutin(selectedAvatar.avatarId);
    } else if (currentGame === GameType.ZENLESS) {
      // 绝区零使用默认头像作为立绘
      return getAvatarUrl(selectedAvatar.avatarId, currentGame);
    } else {
      // 其他游戏使用原有逻辑
      const englishName = getCharacterEnglishName(selectedAvatar.avatarId, currentGame);
      if (!englishName) return '';
      return getSplashUrl(englishName); // 用立绘专属URL
    }
  }, [selectedAvatar, currentGame]);

  // 缓存立绘加载中的占位图（用原头像URL，和原优化一致）
  const avatarPlaceholderUrl = useMemo(() => {
    if (!selectedAvatar) return DEFAULT_AVATAR;
    if (currentGame === GameType.STARRAIL) {
      // 使用星铁头像URL，传递完整的playerData作为apiData
      return getHsrAvatarIcon(selectedAvatar.avatarId, playerData);
    } else {
      // 其他游戏使用原有逻辑
      return getAvatarUrl(selectedAvatar.avatarId, currentGame);
    }
  }, [selectedAvatar, currentGame, playerData]);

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
    if (!selectedAvatar) return [];
    return getConstellationIconUrls(selectedAvatar.avatarId, currentGame);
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
    return getCharacterName(selectedAvatar.avatarId, currentGame);
  }, [selectedAvatar, currentGame]);

  // 智能定位本地游戏启动器和图标的函数
  const findGameLauncher = (gameType: GameType) => {
    // 前端无法直接访问文件系统，不返回默认路径
    // 没找到就是未设置，让后端的 IPC 来处理
    return null;
  };

  // 启动游戏的函数
  const launchGame = async () => {
    console.log(`启动游戏: ${currentGame}`);
    
    if (isElectron) {
      // 在Electron环境中，使用IPC启动游戏
      try {
        const result = await (window as any).myAPI.launchGame(currentGame);
        console.log('启动游戏结果:', result);
        if (!result.success) {
          alert(`启动游戏失败: ${result.message}`);
          // 启动失败，将按钮置为不可点击状态
          setGamesFound(false);
          // 启动查询流程
          fetchGamesFromElectron();
        }
      } catch (error) {
        console.error('启动游戏失败:', error);
        alert('启动游戏失败，请检查游戏是否已安装');
        // 启动失败，将按钮置为不可点击状态
        setGamesFound(false);
        // 启动查询流程
        fetchGamesFromElectron();
      }
    } else {
      // 在浏览器环境中，提示用户
      console.log('未找到游戏启动器');
      alert('未找到游戏启动器，请检查游戏是否已安装，或在Electron环境中运行以自动启动');
    }
  };

  // 打开游戏目录选择对话框
  const openGameDirectoryDialog = async () => {
    console.log('打开游戏目录选择对话框');
    
    if (isElectron) {
      try {
        const result = await (window as any).myAPI.openGameDirectoryDialog(currentGame);
        console.log('选择游戏目录结果:', result);
        if (result.success) {
          alert(`游戏目录已更新: ${result.path}`);
          // 更新游戏路径
          setGamePath(result.path);
          // 更新游戏大小
          if (result.size) {
            setGameSize(result.size);
          }
          // 更新游戏图标
          if (result.iconBase64) {
            setGameIcons(prevIcons => ({
              ...prevIcons,
              [currentGame]: result.iconBase64
            }));
          }
          // 重新查找游戏
          fetchGamesFromElectron();
        } else {
          console.log('用户取消选择');
        }
      } catch (error) {
        console.error('打开游戏目录选择对话框失败:', error);
        alert('打开游戏目录选择对话框失败');
      }
    } else {
      // 在浏览器环境中，提示用户
      alert('请在Electron环境中运行以使用此功能');
    }
  };

  // 打开游戏所在目录
  const openDirectory = () => {
    if (gamePath && (window as any).electron?.shell) {
      (window as any).electron.shell.openPath(gamePath)
        .then((result) => {
          // Electron的shell.openPath()在成功时返回空字符串，失败时返回错误信息
          if (result !== '') {
            console.error('打开目录失败:', result);
          }
        })
        .catch((error) => {
          console.error('打开目录失败:', error);
        });
    } else if (gamePath) {
      // 在浏览器环境中，提示用户
      alert('请在Electron环境中运行以使用此功能');
    }
  };

  return (
    <div className="app">
      <div className="launcher-container">
        {/* 左侧游戏选择 */}
        <div 
          className={`game-sidebar ${sidebarCollapsed ? 'collapsed' : ''} ${isSidebarDragging ? 'dragging' : ''}`}
          onDoubleClick={(e) => {
            // 双击任何区域都可以切换侧边栏状态
            setSidebarCollapsed(!sidebarCollapsed);
          }}
          onMouseDown={handleSidebarMouseDown}
          onMouseMove={handleSidebarMouseMove}
          onMouseUp={handleSidebarMouseUp}
          onMouseLeave={handleSidebarMouseLeave}
        >
          <div className="game-sidebar-header">
            {!sidebarCollapsed && <h1>GameDB</h1>}
          </div>
          <div className="game-list">
            <button 
              className={`game-item ${currentGame === GameType.GENSHIN ? 'active' : ''}`}
              onClick={() => {
                // 保存当前游戏的状态
                setGameStates(prev => ({
                  ...prev,
                  [currentGame]: {
                    uid,
                    gachaUrl,
                    playerData,
                    gachaRecords,
                    gachaQueryMode
                  }
                }));
                // 切换到新游戏并加载其状态
                setCurrentGame(GameType.GENSHIN);
                const newGameState = gameStates[GameType.GENSHIN];
                setUid(newGameState.uid);
                setGachaUrl(newGameState.gachaUrl);
                setPlayerData(newGameState.playerData);
                setGachaRecords(newGameState.gachaRecords);
                setGachaQueryMode(newGameState.gachaQueryMode);
                setInputsVisible(!newGameState.playerData);
              }}
            >
              <div className="game-icon genshin-icon">
                {gameIcons[GameType.GENSHIN] && (
                  <img 
                    src={gameIcons[GameType.GENSHIN]} 
                    alt="原神图标" 
                    style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '6px' }}
                    onError={(e) => {
                      console.error('原神图标加载失败:', e);
                      (e.target as HTMLImageElement).src = '';
                    }}
                  />
                )}
              </div>
              {!sidebarCollapsed && <span>原神</span>}
            </button>
            <button 
              className={`game-item ${currentGame === GameType.STARRAIL ? 'active' : ''}`}
              onClick={() => {
                // 保存当前游戏的状态
                setGameStates(prev => ({
                  ...prev,
                  [currentGame]: {
                    uid,
                    gachaUrl,
                    playerData,
                    gachaRecords,
                    gachaQueryMode
                  }
                }));
                // 切换到新游戏并加载其状态
                setCurrentGame(GameType.STARRAIL);
                const newGameState = gameStates[GameType.STARRAIL];
                setUid(newGameState.uid);
                setGachaUrl(newGameState.gachaUrl);
                setPlayerData(newGameState.playerData);
                setGachaRecords(newGameState.gachaRecords);
                setGachaQueryMode(newGameState.gachaQueryMode);
                setInputsVisible(!newGameState.playerData);
              }}
            >
              <div className="game-icon starrail-icon">
                {gameIcons[GameType.STARRAIL] && (
                  <img 
                    src={gameIcons[GameType.STARRAIL]} 
                    alt="星穹铁道图标" 
                    style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '6px' }}
                    onError={(e) => {
                      console.error('星穹铁道图标加载失败:', e);
                      (e.target as HTMLImageElement).src = '';
                    }}
                  />
                )}
              </div>
              {!sidebarCollapsed && <span>崩坏：星穹铁道</span>}
            </button>
            <button 
              className={`game-item ${currentGame === GameType.ZENLESS ? 'active' : ''}`}
              onClick={() => {
                // 保存当前游戏的状态
                setGameStates(prev => ({
                  ...prev,
                  [currentGame]: {
                    uid,
                    gachaUrl,
                    playerData,
                    gachaRecords,
                    gachaQueryMode
                  }
                }));
                // 切换到新游戏并加载其状态
                setCurrentGame(GameType.ZENLESS);
                const newGameState = gameStates[GameType.ZENLESS];
                setUid(newGameState.uid);
                setGachaUrl(newGameState.gachaUrl);
                setPlayerData(newGameState.playerData);
                setGachaRecords(newGameState.gachaRecords);
                setGachaQueryMode(newGameState.gachaQueryMode);
                setInputsVisible(!newGameState.playerData);
              }}
            >
              <div className="game-icon zenless-icon">
                {gameIcons[GameType.ZENLESS] && (
                  <img 
                    src={gameIcons[GameType.ZENLESS]} 
                    alt="绝区零图标" 
                    style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '6px' }}
                    onError={(e) => {
                      console.error('绝区零图标加载失败:', e);
                      (e.target as HTMLImageElement).src = '';
                    }}
                  />
                )}
              </div>
              {!sidebarCollapsed && <span>绝区零</span>}
            </button>
            <button 
              className={`game-item ${currentGame === GameType.WUTHERING ? 'active' : ''}`}
              onClick={() => {
                // 保存当前游戏的状态
                setGameStates(prev => ({
                  ...prev,
                  [currentGame]: {
                    uid,
                    gachaUrl,
                    playerData,
                    gachaRecords,
                    gachaQueryMode
                  }
                }));
                // 切换到新游戏并加载其状态
                setCurrentGame(GameType.WUTHERING);
                const newGameState = gameStates[GameType.WUTHERING];
                setUid(newGameState.uid);
                setGachaUrl(newGameState.gachaUrl);
                setPlayerData(newGameState.playerData);
                setGachaRecords(newGameState.gachaRecords);
                setGachaQueryMode(newGameState.gachaQueryMode);
                setInputsVisible(!newGameState.playerData);
                if (dataFetchMode) {
                  setDataFetchMode(false);
                }
              }}
            >
              <div className="game-icon wuthering-icon">
                {gameIcons[GameType.WUTHERING] && (
                  <img 
                    src={gameIcons[GameType.WUTHERING]} 
                    alt="鸣潮图标" 
                    style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '6px' }}
                    onError={(e) => {
                      console.error('鸣潮图标加载失败:', e);
                      (e.target as HTMLImageElement).src = '';
                    }}
                  />
                )}
              </div>
              {!sidebarCollapsed && <span>鸣潮</span>}
            </button>
            <button 
              className={`game-item ${currentGame === GameType.ENDFIELD ? 'active' : ''}`}
              onClick={() => {
                // 保存当前游戏的状态
                setGameStates(prev => ({
                  ...prev,
                  [currentGame]: {
                    uid,
                    gachaUrl,
                    playerData,
                    gachaRecords,
                    gachaQueryMode
                  }
                }));
                // 切换到新游戏并加载其状态
                setCurrentGame(GameType.ENDFIELD);
                const newGameState = gameStates[GameType.ENDFIELD];
                setUid(newGameState.uid);
                setGachaUrl(newGameState.gachaUrl);
                setPlayerData(newGameState.playerData);
                setGachaRecords(newGameState.gachaRecords);
                setGachaQueryMode(newGameState.gachaQueryMode);
                setInputsVisible(!newGameState.playerData);
                if (dataFetchMode) {
                  setDataFetchMode(false);
                }
              }}
            >
              <div className="game-icon endfield-icon">
                {gameIcons[GameType.ENDFIELD] && (
                  <img 
                    src={gameIcons[GameType.ENDFIELD]} 
                    alt="明日方舟：终末地图标" 
                    style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '6px' }}
                    onError={(e) => {
                      console.error('明日方舟：终末地图标加载失败:', e);
                      (e.target as HTMLImageElement).src = '';
                    }}
                  />
                )}
              </div>
              {!sidebarCollapsed && <span>明日方舟：终末地</span>}
            </button>
          </div>
        </div>

        {/* 右侧主内容 */}
        <div className="main-content">
          {/* 网络大图背景 */}
          {bannerImageUrl && (
            <div className="banner-image-container">
              <img 
                src={bannerImageUrl} 
                alt={
                  currentGame === GameType.STARRAIL ? "星穹铁道官网大图" : 
                  currentGame === GameType.ZENLESS ? "绝区零官网大图" : 
                  currentGame === GameType.WUTHERING ? "鸣潮官网大图" : 
                  currentGame === GameType.ENDFIELD ? "明日方舟：终末地官网大图" : "原神官网大图"
                } 
                className={`banner-image ${currentGame === GameType.STARRAIL ? 'banner-image-sr' : currentGame === GameType.ZENLESS ? 'banner-image-zzz' : currentGame === GameType.WUTHERING ? 'banner-image-ww' : currentGame === GameType.ENDFIELD ? 'banner-image-endfield' : 'banner-image-genshin'} ${dataFetchMode ? 'banner-overlay' : ''}`} 
              />
            </div>
          )}
          
          <div className="content-container">
            
            {/* 错误提示 */}
            {error && (
              <div className="error">
                {error}
              </div>
            )}
            
            {/* 数据获取组件 */}
            {dataFetchMode && (
              <div className="data-inputs">
                <div className="player-input">
                  <h4>玩家数据</h4>
                  <div className="input-group">
                    <label>玩家 UID：</label>
                    <input 
                      type="text" 
                      value={uid} 
                      onChange={(e) => setUid(e.target.value.replace(/[^0-9]/g, ''))}
                      onKeyPress={(e) => e.key === 'Enter' && handleGetPlayerData()}
                      placeholder="输入玩家 UID"
                    />
                    <button 
                      onClick={handleGetPlayerData} 
                      disabled={loading}
                    >
                      获取数据
                    </button>
                  </div>
                </div>
                
                <div className="gacha-input">
                  <h4>抽卡记录</h4>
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
                      onChange={(e) => setGachaUrl(e.target.value.replace(/[^a-zA-Z0-9]/g, ''))}
                      onKeyPress={(e) => e.key === 'Enter' && handleGetGachaRecords()}
                      placeholder="输入抽卡记录 URL"
                      style={{ flex: 1 }}
                      disabled={loading}
                    />
                    ) : (
                      <input 
                        type="text" 
                        value={uid} 
                        onChange={(e) => setUid(e.target.value.replace(/[^0-9]/g, ''))}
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
                      获取记录
                    </button>
                  </div>
                </div>
              </div>
            )}
            
            {/* 玩家数据展示 */}
            {loading && (
              <div className="player-data-loading">
                <div className="loading-spinner"></div>
                <span className="loading-text">加载中...</span>
              </div>
            )}
            {dataFetchMode && playerData && (playerData.playerInfo || (currentGame === GameType.STARRAIL && playerData.detailInfo) || (currentGame === GameType.ZENLESS && playerData.PlayerInfo)) && (
              <div 
                className={`player-data ${currentGame === GameType.STARRAIL ? 'player-data-hsr' : currentGame === GameType.ZENLESS ? 'player-data-zzz' : 'player-data-genshin'} ${isDragging ? 'dragging' : ''}`}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
              >
                <h2>玩家信息</h2>
                <div className="player-info-card">
                  <div className="player-avatar-container">
                    {/* 使用新的 getPlayerAvatarUrl 函数获取头像 URL */}
                    <img
                      src={getPlayerAvatarUrl(
                        currentGame === GameType.STARRAIL ? playerData.detailInfo : 
                        currentGame === GameType.ZENLESS ? playerData.PlayerInfo.SocialDetail.ProfileDetail : 
                        playerData.playerInfo, 
                        currentGame
                      )}
                      alt={`${(currentGame === GameType.STARRAIL ? playerData.detailInfo : 
                             currentGame === GameType.ZENLESS ? playerData.PlayerInfo.SocialDetail.ProfileDetail : 
                             playerData.playerInfo)?.nickname || '玩家'}的头像`}
                      className="player-avatar-img"
                      // 兜底：加载失败显示默认头像
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = 'https://enka.network/ui/UI_AvatarIcon_Unknown.png';
                      }}
                    />
                  </div>
                  <div className="player-info-content">
                    <h3 className="player-nickname">{(currentGame === GameType.STARRAIL ? playerData.detailInfo : 
                                         currentGame === GameType.ZENLESS ? playerData.PlayerInfo.SocialDetail.ProfileDetail : 
                                         playerData.playerInfo)?.nickname || '未知玩家'}</h3>
                    <div className="player-levels">
                      <span>等级 {(currentGame === GameType.STARRAIL ? playerData.detailInfo : 
                                 currentGame === GameType.ZENLESS ? playerData.PlayerInfo.SocialDetail.ProfileDetail : 
                                 playerData.playerInfo)?.level || 0}</span>
                      <span className="separator">•</span>
                      <span>{currentGame === GameType.STARRAIL ? '均衡等级' : 
                             currentGame === GameType.ZENLESS ? '世界等级' : '世界等级'} 
                             {(currentGame === GameType.STARRAIL ? playerData.detailInfo : 
                               currentGame === GameType.ZENLESS ? playerData.PlayerInfo.SocialDetail.ProfileDetail : 
                               playerData.playerInfo)?.worldLevel || 0}</span>
                    </div>
                    <p className="player-signature">{(currentGame === GameType.STARRAIL ? playerData.detailInfo : 
                                       currentGame === GameType.ZENLESS ? playerData.PlayerInfo.SocialDetail : 
                                       playerData.playerInfo)?.signature || 
                                       (currentGame === GameType.ZENLESS ? playerData.PlayerInfo.SocialDetail.Desc : '')}</p>
                  </div>
                </div>
                <div className="player-stats">
                  {/* 绝区零特有数据 */}
                  {currentGame === GameType.ZENLESS && playerData.PlayerInfo.SocialDetail.MedalList && (
                    playerData.PlayerInfo.SocialDetail.MedalList.map((medal: any, index: number) => (
                      <div key={index} className="stat-item">
                        <span className="stat-label">
                          {medal.MedalType === 1 ? '世御卫' : 
                           medal.MedalType === 2 ? '模拟战塔' : 
                           medal.MedalType === 3 ? '死斗' : 
                           medal.MedalType === 4 ? '模拟战塔-背水一战' : '勋章'}
                        </span>
                        <span className="stat-value">{medal.Value}</span>
                      </div>
                    ))
                  )}
                  
                  {/* 通用数据 */}
                  {((currentGame === GameType.STARRAIL || currentGame === GameType.GENSHIN) && 
                    (currentGame === GameType.STARRAIL ? playerData.detailInfo : playerData.playerInfo)?.finishAchievementNum) && (
                    <div className="stat-item">
                      <span className="stat-label">成就数</span>
                      <span className="stat-value">{(currentGame === GameType.STARRAIL ? playerData.detailInfo : playerData.playerInfo)?.finishAchievementNum}</span>
                    </div>
                  )}
                  {((currentGame === GameType.STARRAIL || currentGame === GameType.GENSHIN) && 
                    (currentGame === GameType.STARRAIL ? playerData.detailInfo : playerData.playerInfo)?.towerFloorIndex && 
                    (currentGame === GameType.STARRAIL ? playerData.detailInfo : playerData.playerInfo)?.towerLevelIndex) && (
                    <div className="stat-item">
                      <span className="stat-label">深境螺旋</span>
                      <span className="stat-value">{(currentGame === GameType.STARRAIL ? playerData.detailInfo : playerData.playerInfo)?.towerFloorIndex}-{(currentGame === GameType.STARRAIL ? playerData.detailInfo : playerData.playerInfo)?.towerLevelIndex}</span>
                    </div>
                  )}
                  {((currentGame === GameType.STARRAIL || currentGame === GameType.GENSHIN) && 
                    (currentGame === GameType.STARRAIL ? playerData.detailInfo : playerData.playerInfo)?.fetterCount) && (
                    <div className="stat-item">
                      <span className="stat-label">满好感度角色</span>
                      <span className="stat-value">{(currentGame === GameType.STARRAIL ? playerData.detailInfo : playerData.playerInfo)?.fetterCount}</span>
                    </div>
                  )}
                  {((currentGame === GameType.STARRAIL || currentGame === GameType.GENSHIN) && 
                    (currentGame === GameType.STARRAIL ? playerData.detailInfo : playerData.playerInfo)?.towerStarIndex) && (
                    <div className="stat-item">
                      <span className="stat-label">深境螺旋星数</span>
                      <span className="stat-value">{(currentGame === GameType.STARRAIL ? playerData.detailInfo : playerData.playerInfo)?.towerStarIndex}</span>
                    </div>
                  )}
                </div>
                
                {((playerData.avatarInfoList && playerData.avatarInfoList.length > 0) || (currentGame === GameType.STARRAIL && playerData.detailInfo?.avatarDetailList && playerData.detailInfo.avatarDetailList.length > 0) || (currentGame === GameType.ZENLESS && playerData.PlayerInfo?.ShowcaseDetail?.AvatarList && playerData.PlayerInfo.ShowcaseDetail.AvatarList.length > 0)) && (
                  <>
                    {/* 横向可滚动角色头像栏 */}
                    <div className="avatar-scroll-container">
                      {currentGame === GameType.STARRAIL && playerData.detailInfo?.avatarDetailList ? playerData.detailInfo.avatarDetailList.map((avatar: any) => {
                        const avatarLevel = avatar.level || 0;
                        const isSelected = avatar.avatarId === selectedAvatarId;
                        return (
                          <button
                            key={avatar.avatarId}
                            className={`avatar-scroll-btn ${isSelected ? 'active' : ''}`}
                            onClick={() => setSelectedAvatarId(avatar.avatarId)}
                            title={getCharacterName(avatar.avatarId, currentGame)}
                          >
                            <div className="avatar-scroll-img-wrapper">
                              <img 
                                src={currentGame === GameType.STARRAIL ? getHsrAvatarIcon(avatar.avatarId, playerData) : getAvatarUrl(avatar.avatarId, currentGame)}
                                alt={getCharacterName(avatar.avatarId, currentGame)} 
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src = DEFAULT_AVATAR;
                                }}
                              />
                            </div>
                            <span className="avatar-level-badge">Lv.{avatarLevel}</span>
                          </button>
                        );
                      }) : currentGame === GameType.ZENLESS && playerData.PlayerInfo?.ShowcaseDetail?.AvatarList ? playerData.PlayerInfo.ShowcaseDetail.AvatarList.map((avatar: any) => {
                        const avatarLevel = avatar.Level || 0;
                        const isSelected = avatar.Id === selectedAvatarId;
                        return (
                          <button
                            key={avatar.Id}
                            className={`avatar-scroll-btn ${isSelected ? 'active' : ''}`}
                            onClick={() => setSelectedAvatarId(avatar.Id)}
                            title={getCharacterName(avatar.Id, currentGame)}
                          >
                            <div className="avatar-scroll-img-wrapper">
                              <img 
                                src={getAvatarUrl(avatar.Id, currentGame)}
                                alt={getCharacterName(avatar.Id, currentGame)} 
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
                        return (
                          <button
                            key={avatar.avatarId}
                            className={`avatar-scroll-btn ${isSelected ? 'active' : ''}`}
                            onClick={() => setSelectedAvatarId(avatar.avatarId)}
                            title={getCharacterName(avatar.avatarId, currentGame)}
                          >
                            <div className="avatar-scroll-img-wrapper">
                              <img 
                                src={getAvatarUrl(avatar.avatarId, currentGame)}
                                alt={getCharacterName(avatar.avatarId, currentGame)} 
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
                                const englishName = getCharacterEnglishName(selectedAvatar.avatarId, currentGame);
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
                                <span className="character-level">Lv. {characterLevel} / {currentGame === GameType.STARRAIL ? 80 : 90}</span>
                              </div>
                              <div className="character-meta-row">

                              </div>
                              
                              {/* 命座和技能布局 */}
                              <div className="character-talents-container">
                                {/* 左侧命座 */}
                                <div className="constellations-section">
                                  {Array.from({ length: 6 }).map((_, index) => {
                                    let isUnlocked = false;
                                    if (currentGame === GameType.STARRAIL) {
                                      // 星铁使用 rank 字段
                                      isUnlocked = index < (selectedAvatar.rank || 0);
                                    } else {
                                      // 原神使用 talentIdList 的长度
                                      isUnlocked = index < (selectedAvatar.talentIdList?.length || 0);
                                    }
                                    return (
                                      <div key={`constellation-${index}`} className={`constellation-item ${isUnlocked ? 'constellation-unlocked' : 'constellation-locked'}`}>
                                        <div className="constellation-icon">
                                          {constellationIcons[index] ? (
                                            <img 
                                              src={constellationIcons[index]} 
                                              alt={`命座 ${index + 1}`}
                                              onError={(e) => (e.target as HTMLImageElement).style.display = 'none'}
                                            />
                                          ) : '⭐'}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                                
                                {/* 右侧技能 */}
                                {currentGame !== GameType.STARRAIL && (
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
                                )}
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
                            {currentGame === GameType.ZENLESS && (
                              <ZzzCard 
                                avatar={selectedAvatar} 
                                characterName={characterName} 
                                characterLevel={characterLevel} 
                                properties={selectedAvatar.properties} 
                                weapon={selectedAvatar.weapon} 
                                driveDisks={selectedAvatar.driveDisks} 
                                skillLevels={selectedAvatar.skillLevels} 
                              />
                            )}
                          </div>

                          {/* 右栏：圣遗物/遗器列表 */}
                          <div className="artifact-section">
                            {/* 原神模式：圣遗物 */}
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
                                      {artifact.flat.reliquaryMainstat?.statValue}{artifact.flat.reliquaryMainstat?.mainPropId?.includes('PERCENT') || artifact.flat.reliquaryMainstat?.mainPropId?.includes('CRITICAL') || artifact.flat.reliquaryMainstat?.mainPropId?.includes('CHARGE_EFFICIENCY') || artifact.flat.reliquaryMainstat?.mainPropId?.includes('ADD_HURT') ? '%' : ''}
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
                                        {substat.statValue}{substat.appendPropId?.includes('PERCENT') || substat.appendPropId?.includes('CRITICAL') || substat.appendPropId?.includes('CHARGE_EFFICIENCY') || substat.appendPropId?.includes('ADD_HURT') ? '%' : ''}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                            
                            {/* 星铁模式：遗器 */}
                            {currentGame === GameType.STARRAIL && selectedAvatar.relicList && (
                              <div className="artifact-section-hsr">
                                <h4 className="stats-panel-title">遗器</h4>
                                {/* 遗器套装信息 */}
                                {(() => {
                                  const setMap: Record<number, number> = {};
                                  selectedAvatar.relicList.forEach((relic: any) => {
                                    if (relic.setId) {
                                      setMap[relic.setId] = (setMap[relic.setId] || 0) + 1;
                                    }
                                  });
                                  const relicSetCount = Object.entries(setMap)
                                    .map(([setId, count]) => ({
                                      setId: Number(setId),
                                      name: getHsrRelicSetName(Number(setId), 'zh-cn'),
                                      count,
                                    }))
                                    .filter(item => item.count >= 2);
                                  return relicSetCount.length > 0 ? (
                                    <div className="artifact-set-info-hsr">
                                      <div className="set-name-hsr">
                                        {relicSetCount.map((set, index) => (
                                          <span key={index} className="set-item-hsr">
                                            {set.name}
                                          </span>
                                        ))}
                                      </div>
                                      <div className="set-count-hsr">
                                        {relicSetCount
                                          .map(set => {
                                            const displayCount = set.count === 1 ? '' : Math.floor(set.count / 2) * 2;
                                            return displayCount ? `${displayCount}件套` : '';
                                          })
                                          .filter(Boolean)
                                          .join(' + ')}
                                      </div>
                                    </div>
                                  ) : null;
                                })()}
                                {/* 遗器卡片列表 */}
                                <div className="artifacts-list">
                                  {parseHsrRelics(selectedAvatar.relicList).map((relic, index) => (
                                    <>
                                      <div key={index} className="artifact-card-hsr">
                                        <div className="artifact-header-hsr">
                                          <div className="artifact-icon-hsr">
                                            {relic.setId && relic.type && (
                                              <img 
                                                src={getHsrRelicIcon(relic.setId, relic.type.toString())}
                                                alt="遗器图标"
                                                onError={(e) => (e.target as HTMLImageElement).style.display = 'none'}
                                              />
                                            )}
                                          </div>
                                          <div className="artifact-main-info-hsr" data-stat-type={STAT_MAP[relic.mainProp.type]?.type || 'unknown'}>
                                            <div className="artifact-main-value-hsr">{relic.mainProp.value}</div>
                                            <div className="artifact-main-name-hsr">{relic.mainProp.name}</div>
                                          </div>
                                          <div className="artifact-meta-hsr">
                                            <div className="artifact-level-hsr">+{relic.level}</div>
                                            <div className="artifact-star-hsr">
                                              {Array.from({ length: relic.rarity || 0 }).map((_, i) => (
                                                <span key={i} className="star-icon">★</span>
                                              ))}
                                            </div>
                                          </div>
                                        </div>
                                        <div className="artifact-sub-stats-hsr">
                                          {relic.subProps.map((sub, subIndex) => (
                                            <div key={subIndex} className="sub-stat-item-hsr" data-stat-type={STAT_MAP[sub.type]?.type || 'unknown'}>
                                              <div className="sub-stat-info-hsr">
                                                <span className="sub-stat-icon-hsr">{STAT_MAP[sub.type]?.icon || <AtkIcon />}</span>
                                                <span className="sub-stat-name-hsr">{sub.name}</span>
                                              </div>
                                              <span className="sub-stat-value-hsr">{sub.value}</span>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                      {/* 在第四个遗器后添加分割线 */}
                                      {index === 3 && (
                                        <div className="artifact-divider"></div>
                                      )}
                                    </>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
            
            {/* 抽卡记录分析 */}
            {dataFetchMode && gachaRecords && gachaRecords.length > 0 && (
              <div className="gacha-analysis">
                <GachaAnalyzer currentGame={currentGame} uid={uid} externalRecords={gachaRecords} loading={loading} />
              </div>
            )}
          </div>

          {/* 右下角启动游戏按钮和菜单按钮 */}
          <div className="launch-button-container">
            {!dataFetchMode && (
              <button className={`launch-game-button ${!gamesFound ? 'disabled' : ''}`} onClick={launchGame} disabled={!gamesFound} title={!gamesFound ? '游戏目录查找中' : ''}>
                {gamesFound ? '启动游戏' : '正在查询目录'}
              </button>
            )}
            <button className="menu-button" onClick={() => setMenuOpen(!menuOpen)}>
              ☰
            </button>
          </div>
          
          {/* 菜单 */}
          {menuOpen && (
            <>
              {/* 点击外部关闭菜单的遮罩 */}
              <div 
                className="menu-overlay" 
                onClick={() => setMenuOpen(false)}
                style={{
                  position: 'fixed',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  zIndex: 98
                }}
              />
              <div className="game-menu" onClick={(e) => e.stopPropagation()}>
                <div className="menu-section">
                  <button className="menu-item" onClick={() => {
                    if (currentGame === GameType.WUTHERING || currentGame === GameType.ENDFIELD) {
                      alert('该游戏暂未实现数据查询功能');
                      setMenuOpen(false);
                    } else {
                      setDataFetchMode(!dataFetchMode);
                      setInputsVisible(!dataFetchMode);
                      setMenuOpen(false);
                    }
                  }} title={currentGame === GameType.WUTHERING || currentGame === GameType.ENDFIELD ? '该游戏暂未实现数据查询功能' : ''}>
                    {dataFetchMode ? '退出查询模式' : '游戏数据查询'}
                  </button>
                </div>
                <div className="menu-section">
                  <button className="menu-item" onClick={() => setShowGameSettings(true)}>
                    游戏设置
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      
      {/* 游戏设置模态框 */}
      {showGameSettings && (
        <div className="modal-overlay" onClick={() => setShowGameSettings(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>游戏设置</h3>
              <button className="modal-close" onClick={() => setShowGameSettings(false)}>×</button>
            </div>
            <div className="modal-body game-settings-modal">
              <div className="game-settings-sidebar">
                <button 
                  className={`sidebar-item ${selectedSettingsTab === 'basic' ? 'active' : ''}`}
                  onClick={() => setSelectedSettingsTab('basic')}
                >
                  基本信息
                </button>
                <button 
                  className={`sidebar-item ${selectedSettingsTab === 'advanced' ? 'active' : ''}`}
                  onClick={() => setSelectedSettingsTab('advanced')}
                >
                  高级设置
                </button>
                <button 
                  className={`sidebar-item ${selectedSettingsTab === 'logs' ? 'active' : ''}`}
                  onClick={() => setSelectedSettingsTab('logs')}
                >
                  日志信息
                </button>
              </div>
              <div className="game-settings-content">
                {selectedSettingsTab === 'basic' && (
                  <div className="settings-section">
                    <h4>基本信息</h4>
                    <div className="game-info-header">
                      <div className={`game-icon ${currentGame === GameType.GENSHIN ? 'genshin-icon' : currentGame === GameType.STARRAIL ? 'starrail-icon' : currentGame === GameType.ZENLESS ? 'zenless-icon' : 'wuthering-icon'}`}>
                        {gameIcons[currentGame] && (
                          <img 
                            src={gameIcons[currentGame]} 
                            alt={`${currentGame === GameType.GENSHIN ? '原神' : currentGame === GameType.STARRAIL ? '星穹铁道' : currentGame === GameType.ZENLESS ? '绝区零' : '鸣潮'}图标`} 
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            onError={(e) => {
                              console.error(`${currentGame === GameType.GENSHIN ? '原神' : currentGame === GameType.STARRAIL ? '星穹铁道' : currentGame === GameType.ZENLESS ? '绝区零' : '鸣潮'}图标加载失败:`, e);
                              (e.target as HTMLImageElement).src = '';
                            }}
                          />
                        )}
                      </div>
                      <h5>{currentGame === GameType.GENSHIN ? '原神' : currentGame === GameType.STARRAIL ? '崩坏：星穹铁道' : currentGame === GameType.ZENLESS ? '绝区零' : currentGame === GameType.WUTHERING ? '鸣潮' : '明日方舟：终末地'}</h5>
                    </div>
                    <div className="game-info-content">
                      <div className="game-stats">
                        <p>大小: {gameSize}</p>
                      </div>
                    </div>
                    <div className="game-directory-section">
                      <h4>游戏目录</h4>
                      <div className="directory-info">
                        <p>{gamePath ? gamePath : '未设置'}</p>
                        <button className="open-directory-btn" onClick={openDirectory} disabled={!gamePath}>
                          📁 打开所在目录
                        </button>
                      </div>
                      <div className="relocate-section">
                        <div className="relocate-info">
                          <h5>重新定位游戏</h5>
                          <p>请选择"{currentGame === GameType.GENSHIN ? 'YuanShen.exe' : currentGame === GameType.STARRAIL ? 'StarRail.exe' : currentGame === GameType.ZENLESS ? 'ZenlessZoneZero.exe' : currentGame === GameType.WUTHERING ? 'WutheringWaves.exe' : 'ArknightsEndfield.exe'}"所在的文件夹进行重新定位</p>
                        </div>
                        <button className="relocate-btn" onClick={openGameDirectoryDialog}>
                          重新定位
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                {selectedSettingsTab === 'logs' && (
                  <div className="settings-section logs-section">
                    <h4>日志信息</h4>
                    <div className="log-item">
                      <div className="log-content" onClick={() => {
                        if (window.electron?.shell) {
                          // 根据当前游戏类型打开对应日志目录
                          let logPath = '';
                          if (currentGame === GameType.GENSHIN) {
                            logPath = path.join(process.env.USERPROFILE || '', 'AppData', 'LocalLow', 'miHoYo', 'Genshin Impact', 'output_log.txt');
                          } else if (currentGame === GameType.STARRAIL) {
                            logPath = path.join(process.env.USERPROFILE || '', 'AppData', 'LocalLow', 'miHoYo', 'Star Rail', 'Player.log');
                          } else if (currentGame === GameType.ZENLESS) {
                            logPath = path.join(process.env.USERPROFILE || '', 'AppData', 'LocalLow', 'miHoYo', 'Zenless Zone Zero', 'Player.log');
                          } else if (currentGame === GameType.WUTHERING) {
                            logPath = path.join(process.env.USERPROFILE || '', 'AppData', 'LocalLow', 'Kuro Game', 'Wuthering Waves', 'Player.log');
                          }
                          
                          // 打开日志文件所在目录
                          const logDir = path.dirname(logPath);
                          window.electron.shell.openPath(logDir)
                            .then((result) => {
                              if (result !== '') {
                                console.error('打开日志目录失败:', result);
                              }
                            })
                            .catch((error) => {
                              console.error('打开日志目录失败:', error);
                            });
                        }
                      }}>
                        <span>查看客户端日志</span>
                      </div>
                    </div>
                    <div className="log-item">
                      <div className="log-content" onClick={() => {
                        if (window.electron?.shell) {
                          // 根据当前游戏类型打开对应崩溃日志目录
                          let crashLogPath = '';
                          if (currentGame === GameType.GENSHIN) {
                            crashLogPath = path.join(process.env.USERPROFILE || '', 'AppData', 'Local', 'CrashDumps');
                          } else if (currentGame === GameType.STARRAIL) {
                            crashLogPath = path.join(process.env.USERPROFILE || '', 'AppData', 'Local', 'CrashDumps');
                          } else if (currentGame === GameType.ZENLESS) {
                            crashLogPath = path.join(process.env.USERPROFILE || '', 'AppData', 'Local', 'CrashDumps');
                          } else if (currentGame === GameType.WUTHERING) {
                            crashLogPath = path.join(process.env.USERPROFILE || '', 'AppData', 'Local', 'CrashDumps');
                          }
                          
                          // 打开崩溃日志目录
                          window.electron.shell.openPath(crashLogPath)
                            .then((result) => {
                              if (result !== '') {
                                console.error('打开崩溃日志目录失败:', result);
                              }
                            })
                            .catch((error) => {
                              console.error('打开崩溃日志目录失败:', error);
                            });
                        }
                      }}>
                        <span>查看崩溃日志</span>
                      </div>
                    </div>
                  </div>
                )}
                {selectedSettingsTab === 'advanced' && (
                  <div className="settings-section advanced-section">
                    <h4>高级设置</h4>
                    <div className="advanced-content">
                      <p>高级设置功能正在开发中...</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* 抽卡记录提示模态框 */}
      {showGachaAlert && (
        <div className="modal-overlay" onClick={() => setShowGachaAlert(false)}>
          <div className="modal-content" style={{ width: '67.5%', maxWidth: '450px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header" style={{ justifyContent: 'center', padding: '1rem' }}>
              <h3>提示</h3>
            </div>
            <div className="modal-body">
              <p>要使用自动获取抽卡记录功能，需要在近期登录过游戏并打开抽卡界面的历史记录页签</p>
              <div className="modal-actions">
                <button 
                  className="input-group button" 
                  onClick={() => setShowGachaAlert(false)}
                >
                  取消
                </button>
                <button 
                  style={{ background: 'linear-gradient(135deg, #ffd700, #ffed4e)', color: '#1a1a2e', border: 'none', borderRadius: '8px', fontSize: '1rem', fontWeight: '600', cursor: 'pointer', transition: 'all 0.3s ease', boxShadow: '0 4px 15px rgba(255, 215, 0, 0.3)', padding: '0.75rem 1.5rem' }}
                  onClick={() => {
                    setShowGachaAlert(false);
                    launchGame();
                  }}
                >
                  启动游戏
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;