import React, { useEffect, useRef } from 'react';
import { Chart, registerables } from 'chart.js';
import type { GachaRecord } from '../types';
import { GachaService } from '../api/gachaService';

// 注册 Chart.js 组件
Chart.register(...registerables);

interface GachaStatsChartProps {
  records: GachaRecord[];
}

export const GachaStatsChart: React.FC<GachaStatsChartProps> = ({ records }) => {
  const rarityChartRef = useRef<HTMLCanvasElement>(null);
  const pityChartRef = useRef<HTMLCanvasElement>(null);
  const timeChartRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    if (records.length === 0) return;
    
    const analysis = GachaService.analyzeRecords(records);
    
    // 销毁现有图表
    const destroyCharts = () => {
      if (rarityChartRef.current) {
        const chart = Chart.getChart(rarityChartRef.current);
        if (chart) chart.destroy();
      }
      if (pityChartRef.current) {
        const chart = Chart.getChart(pityChartRef.current);
        if (chart) chart.destroy();
      }
      if (timeChartRef.current) {
        const chart = Chart.getChart(timeChartRef.current);
        if (chart) chart.destroy();
      }
    };
    
    // 创建稀有度分布图表
    if (rarityChartRef.current) {
      new Chart(rarityChartRef.current, {
        type: 'pie',
        data: {
          labels: ['5星', '4星', '3星'],
          datasets: [{
            data: [
              analysis.rarity.fiveStar,
              analysis.rarity.fourStar,
              analysis.rarity.threeStar
            ],
            backgroundColor: [
              '#FFD700',
              '#9370DB',
              '#808080'
            ],
            borderWidth: 1
          }]
        },
        options: {
          responsive: true,
          plugins: {
            legend: {
              position: 'bottom'
            },
            title: {
              display: true,
              text: '抽卡稀有度分布'
            }
          }
        }
      });
    }
    
    // 创建保底分布图表
    if (pityChartRef.current) {
      const pityData = Object.entries(analysis.pityStats).map(([key, value]) => ({
        pity: parseInt(key),
        count: value
      })).sort((a, b) => a.pity - b.pity);
      
      new Chart(pityChartRef.current, {
        type: 'bar',
        data: {
          labels: pityData.map(item => item.pity),
          datasets: [{
            label: '保底次数',
            data: pityData.map(item => item.count),
            backgroundColor: '#4CAF50',
            borderWidth: 1
          }]
        },
        options: {
          responsive: true,
          plugins: {
            title: {
              display: true,
              text: '5星保底分布'
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: {
                precision: 0
              }
            },
            x: {
              title: {
                display: true,
                text: '保底次数'
              }
            }
          }
        }
      });
    }
    
    // 创建时间分布图表
    if (timeChartRef.current) {
      const monthlyData = Object.entries(analysis.timeStats.monthly)
        .sort(([dateA], [dateB]) => dateA.localeCompare(dateB));
      
      new Chart(timeChartRef.current, {
        type: 'line',
        data: {
          labels: monthlyData.map(([date]) => date),
          datasets: [{
            label: '抽卡次数',
            data: monthlyData.map(([, count]) => count),
            borderColor: '#2196F3',
            backgroundColor: 'rgba(33, 150, 243, 0.1)',
            tension: 0.4,
            fill: true
          }]
        },
        options: {
          responsive: true,
          plugins: {
            title: {
              display: true,
              text: '抽卡时间分布'
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: {
                precision: 0
              }
            }
          }
        }
      });
    }
    
    // 清理函数
    return () => {
      destroyCharts();
    };
  }, [records]);
  
  if (records.length === 0) {
    return <div className="gacha-stats-chart">暂无抽卡记录</div>;
  }
  
  const summary = GachaService.getRecordsSummary(records);
  
  return (
    <div className="gacha-stats-chart">
      <div className="gacha-summary">
        <div className="summary-item">
          <span className="summary-label">总抽卡次数:</span>
          <span className="summary-value">{summary.total}</span>
        </div>
        <div className="summary-item">
          <span className="summary-label">5星数量:</span>
          <span className="summary-value">{summary.fiveStarCount}</span>
        </div>
        <div className="summary-item">
          <span className="summary-label">5星概率:</span>
          <span className="summary-value">{summary.fiveStarRate}%</span>
        </div>
        <div className="summary-item">
          <span className="summary-label">平均保底:</span>
          <span className="summary-value">{summary.averagePity}</span>
        </div>
      </div>
      
      <div className="charts-container">
        <div className="chart-item">
          <canvas ref={rarityChartRef}></canvas>
        </div>
        <div className="chart-item">
          <canvas ref={pityChartRef}></canvas>
        </div>
        <div className="chart-item">
          <canvas ref={timeChartRef}></canvas>
        </div>
      </div>
    </div>
  );
};
