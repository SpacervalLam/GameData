import { useState, useEffect } from 'react';
import { GameType } from '../types';
import { GachaService } from '../api/gachaService';
import { saveGachaRecords, getGachaRecords } from '../utils/storage';
import { GachaStatsChart } from './GachaStatsChart';
import './GachaAnalyzer.css';

interface GachaAnalyzerProps {
  currentGame: GameType;
  uid: string;
  externalRecords?: any[];
  loading?: boolean;
}

export function GachaAnalyzer({ currentGame, uid, externalRecords, loading: externalLoading }: GachaAnalyzerProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gachaRecords, setGachaRecords] = useState<any[]>(externalRecords || []);
  const [analysis, setAnalysis] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<string>('all');
  const [expanded, setExpanded] = useState(false);
  const [show5StarOnly, setShow5StarOnly] = useState(false);
  const [showCount, setShowCount] = useState(50);

  // 卡池配置
  const poolConfig: Record<string, Record<string, string>> = {
    starrail: {
      '11': '角色活动跃迁',
      '12': '光锥活动跃迁',
      '1': '常驻跃迁',
      '2': '新手跃迁'
    },
    genshin: {
      '301': '角色活动祈愿',
      '302': '武器活动祈愿',
      '200': '常驻祈愿',
      '100': '新手祈愿'
    },
    zenless: {
      '2002': '独家频段',
      '3002': '音擎频段',
      '1001': '常驻频段',
      '5001': '邦布频段'
    }
  };

  // 加载抽卡记录
  const loadGachaRecords = async () => {
    if (!uid) return;

    setLoading(true);
    setError(null);

    try {
      // 先尝试从缓存加载
      const cachedRecords = await getGachaRecords(uid, currentGame);
      if (cachedRecords.length > 0) {
        setGachaRecords(cachedRecords);
        analyzeRecords(cachedRecords);
      }

      // 然后尝试从本地获取最新数据
      const gameTypeMap: Record<GameType, 'genshin' | 'starrail' | 'zenless'> = {
        [GameType.GENSHIN]: 'genshin',
        [GameType.STARRAIL]: 'starrail',
        [GameType.ZENLESS]: 'zenless',
        [GameType.WUTHERING]: 'starrail', // 鸣潮暂时使用 starrail 类型
        [GameType.ENDFIELD]: 'starrail' // 明日方舟：终末地暂时使用 starrail 类型
      };

      const records = await GachaService.getRecordsFromLocal(gameTypeMap[currentGame], uid);
      if (records.length > 0) {
        setGachaRecords(records);
        analyzeRecords(records);
        // 保存到缓存
        await saveGachaRecords(uid, currentGame, records);
      }
    } catch (err: any) {
      // 只有当不是"无法提取抽卡记录 URL"的错误时才显示错误信息
      if (err.message !== '无法提取抽卡记录 URL') {
        setError(err.message || '获取抽卡记录失败');
      }
    } finally {
      setLoading(false);
    }
  };

  // 分析抽卡记录
  const analyzeRecords = (records: any[]) => {
    if (records.length === 0) return;
    const analysisResult = GachaService.analyzeRecords(records);
    setAnalysis(analysisResult);
  };

  // 过滤抽卡记录
  const filteredLogs = (records: any[]) => {
    let filtered = records;
    if (show5StarOnly) {
      filtered = records.filter(log => log.rarity === 5);
    }
    return filtered.slice(0, showCount);
  };

  // 格式化时间
  const formatTime = (time: string) => {
    const date = new Date(time);
    return date.toLocaleString('zh-CN');
  };



  // 组件挂载时加载数据
  useEffect(() => {
    loadGachaRecords();
  }, [currentGame]);

  // 当记录变化时重新分析
  useEffect(() => {
    if (gachaRecords.length > 0) {
      analyzeRecords(gachaRecords);
    }
  }, [gachaRecords]);

  // 当外部传入的记录变化时更新内部状态
  useEffect(() => {
    if (externalRecords !== undefined) {
      setGachaRecords(externalRecords);
    }
  }, [externalRecords]);

  // 游戏类型映射
  const gameTypeMap: Record<GameType, 'genshin' | 'starrail' | 'zenless'> = {
    [GameType.GENSHIN]: 'genshin',
    [GameType.STARRAIL]: 'starrail',
    [GameType.ZENLESS]: 'zenless',
    [GameType.WUTHERING]: 'starrail', // 鸣潮暂时使用 starrail 类型
    [GameType.ENDFIELD]: 'starrail' // 明日方舟：终末地暂时使用 starrail 类型
  };

  // 按卡池分组记录
  const groupedLogs = gachaRecords.reduce((acc: Record<string, any[]>, log) => {
    const type = log.gacha_type || 'unknown';
    if (!acc[type]) {
      acc[type] = [];
    }
    acc[type].push(log);
    return acc;
  }, {} as Record<string, any[]>);

  // 对每个卡池的记录按时间倒序排列
  Object.keys(groupedLogs).forEach(poolId => {
    groupedLogs[poolId].sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
  });

  // 生成卡池条目
  const entries = Object.entries(groupedLogs).map(([poolId, logs]) => {
    const gameKey = gameTypeMap[currentGame];
    const poolName = poolConfig[gameKey]?.[poolId] || poolId;
    const poolAnalysis = GachaService.analyzeRecords(logs);
    return {
      poolId,
      poolName,
      logs,
      analysis: poolAnalysis
    };
  });

  // 检查是否有任何记录
  const hasAnyLogs = gachaRecords.length > 0;



  return (
    <div className="gacha-analyzer">


      {/* 错误提示 */}
      {error && (
        <div className="error">
          {error}
        </div>
      )}



      {/* 卡池标签页 */}
      {hasAnyLogs && (
        <div className="pool-tabs">
          <button 
            className={['tab-btn', activeTab === 'all' ? 'active' : ''].join(' ')}
            onClick={() => setActiveTab('all')}
          >
            全部
          </button>
          {entries.map(entry => (
            <button 
              key={entry.poolId}
              className={['tab-btn', activeTab === entry.poolId ? 'active' : ''].join(' ')}
              onClick={() => setActiveTab(entry.poolId)}
            >
              {entry.poolName}
            </button>
          ))}
        </div>
      )}

      {/* 全部卡池概览 */}
      {hasAnyLogs && activeTab === 'all' && analysis && (
        <div className="pool-section card">
          <h2>全部卡池</h2>
          <p className="overview">
                        总抽卡 {analysis.total} 次，五星 {analysis.rarity.fiveStar} 个
                      </p>
          <GachaStatsChart analysis={analysis} />
        </div>
      )}

      {/* 单个卡池详情 */}
      {hasAnyLogs && activeTab !== 'all' && (
        <>  
          {entries.map(entry => (
            entry.poolId === activeTab && (
              <div key={entry.poolId} className="pool-detail card">
                <h2>{entry.poolName}</h2>
                <p className="overview">
                  总抽卡 {entry.analysis.total} 次，五星 {entry.analysis.rarity.fiveStar} 个
                </p>
                
                {/* 五星详情 */}
                <div className="five-star-section">
                  <h3>五星详情</h3>
                  <div className="five-star-grid">
                    {entry.analysis.rarity.fiveStar > 0 ? (
                      Object.entries(entry.analysis.poolStats[entry.poolId] || {}).map(([key, value]: any) => {
                        if (key === 'fiveStar' && value > 0) {
                          // 这里需要从记录中提取具体的五星角色/武器
                          const fiveStarRecords = entry.logs.filter((log: any) => log.rarity === 5);
                          const fiveStarMap = new Map();
                          
                          fiveStarRecords.forEach((record: any) => {
                            if (!fiveStarMap.has(record.name)) {
                              fiveStarMap.set(record.name, {
                                count: 0,
                                pulls: []
                              });
                            }
                            const data = fiveStarMap.get(record.name);
                            data.count++;
                          });
                          
                          return Array.from(fiveStarMap.entries()).map(([name, data]: any) => {
                            // 根据游戏类型和物品类型获取头像 URL
                            let avatarUrl = '';
                            const gameKey = gameTypeMap[currentGame];
                            
                            // 从记录中获取物品的 item_id 和类型
                            const firstRecord = fiveStarRecords.find((record: any) => record.name === name);
                            const itemId = firstRecord?.item_id;
                            const itemType = firstRecord?.item_type || firstRecord?.type;
                            
                            if (gameKey === 'starrail' && itemId) {
                              // 星铁：区分角色和光锥
                              if (itemType && (itemType.includes('光锥') || itemType.includes('weapon'))) {
                                // 星铁光锥头像 - 使用正确的路径格式
                                avatarUrl = `https://enka.network/ui/hsr/SpriteOutput/LightConeFigures/${itemId}.png`;
                              } else {
                                // 星铁角色头像
                                avatarUrl = `https://enka.network/ui/hsr/SpriteOutput/AvatarRoundIcon/Avatar/${itemId}.png`;
                              }
                            } else if (gameKey === 'genshin' && itemId) {
                              // 原神：区分角色和武器
                              if (itemType && (itemType.includes('武器') || itemType.includes('weapon'))) {
                                // 原神武器头像
                                avatarUrl = `https://enka.network/ui/UI_EquipIcon_${itemId}.png`;
                              } else {
                                // 原神角色头像
                                avatarUrl = `https://enka.network/ui/UI_AvatarIcon_${itemId}.png`;
                              }
                            } else if (gameKey === 'zenless' && itemId) {
                              // 绝区零：区分角色和音擎
                              if (itemType && (itemType.includes('音擎') || itemType.includes('weapon'))) {
                                // 绝区零音擎头像
                                avatarUrl = `https://enka.network/ui/IconWeapon_${itemId}.png`;
                              } else {
                                // 绝区零角色头像
                                avatarUrl = `https://enka.network/ui/IconAgent_${itemId}.png`;
                              }
                            } else {
                              // 默认头像
                              avatarUrl = `https://enka.network/ui/UI_AvatarIcon_Unknown.png`;
                            }
                            
                            return (
                              <div key={name} className="five-star-card">
                                <div className="avatar">
                                  <img src={avatarUrl} alt={name} />
                                </div>
                                <div className="detail">
                                  <div className="name">{name}</div>
                                  <div className="stats">
                                    <span className="badge">
                                      {data.count} 次
                                    </span>
                                  </div>
                                </div>
                              </div>
                            );
                          });
                        }
                        return null;
                      })
                    ) : (
                      <div className="no-data">暂无五星记录</div>
                    )}
                  </div>
                </div>

                {/* 展开记录列表 */}
                <div className="expandable-section">
                  <div className="header" onClick={() => setExpanded(!expanded)}>
                    <span>展开记录列表 ({entry.logs.length} 条)</span>
                    <i className={expanded ? 'icon-chevron-down' : 'icon-chevron-right'}></i>
                  </div>
                  {expanded && (
                    <div className="content">
                      <div className="record-filter">
                        <label className="filter-item">
                          <input 
                            type="checkbox" 
                            checked={show5StarOnly} 
                            onChange={(e) => setShow5StarOnly(e.target.checked)}
                          />
                          只看五星
                        </label>
                        <button 
                          className="btn-sm" 
                          onClick={() => setShowCount(prev => prev + 50)}
                        >
                          加载更多
                        </button>
                      </div>
                      <div className="compact-records">
                        {(() => {
                          // 计算每个五星条目的保底次数
                          const filteredRecords = filteredLogs(entry.logs);
                          
                          // 基于原始完整记录计算五星之间的实际抽卡次数
                          const originalRecords = entry.logs;
                          const originalFiveStarIndices = originalRecords
                            .map((log: any, index: number) => ({ log, index }))
                            .filter(({ log }) => log.rarity === 5)
                            .map(({ index }) => index);
                          
                          // 创建原始记录ID到索引的映射
                          const originalIdToIndex = new Map();
                          originalRecords.forEach((log: any, index: number) => {
                            originalIdToIndex.set(log.id, index);
                          });
                          
                          // 为过滤后的记录计算抽卡次数
                          return filteredRecords.map((log: any, index: number) => {
                            let pityCount = '';
                            let pityClass = 'pity-normal';
                            if (log.rarity === 5 && index < filteredRecords.length - 1) {
                              // 找到当前五星在原始数组中的索引
                              const currentOriginalIndex = originalIdToIndex.get(log.id);
                              if (currentOriginalIndex !== undefined) {
                                // 找到当前五星在五星列表中的位置
                                const currentFiveStarIndex = originalFiveStarIndices.indexOf(currentOriginalIndex);
                                if (currentFiveStarIndex < originalFiveStarIndices.length - 1) {
                                  // 计算与下一个五星的间隔
                                  const nextFiveStarIndex = originalFiveStarIndices[currentFiveStarIndex + 1];
                                  const pityValue = nextFiveStarIndex - currentOriginalIndex;
                                  // 根据抽卡次数确定颜色类名
                                  if (pityValue <= 50) {
                                    pityClass = 'pity-green';
                                  } else if (pityValue <= 72) {
                                    pityClass = 'pity-yellow';
                                  } else {
                                    pityClass = 'pity-red';
                                  }
                                  pityCount = `${pityValue}抽`;
                                }
                              }
                            }
                            
                            return (
                              <div 
                                key={log.id} 
                                className={`record-item rank-${log.rarity}`}
                              >
                                <span className="time">{formatTime(log.time)}</span>
                                <span className="name">{log.name}</span>
                                {pityCount ? (
                                  <span className={`pity-count ${pityClass}`}>{pityCount}</span>
                                ) : (
                                  <span className="pity-count"></span>
                                )}
                                <span className="rank">★{log.rarity}</span>
                              </div>
                            );
                          });
                        })()}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )
          ))}
        </>
      )}

      {/* 无记录提示 */}
      {!hasAnyLogs && !loading && (
        <div className="no-records">
          <p>暂无抽卡记录</p>
          <p>点击「获取记录」按钮查询数据</p>
        </div>
      )}

      {/* 加载中提示 */}
      {(loading || externalLoading) && (
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <span className="loading-text">加载中...</span>
        </div>
      )}


    </div>
  );
}
