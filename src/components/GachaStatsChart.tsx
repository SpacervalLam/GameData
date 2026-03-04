import React, { useEffect, useRef } from 'react';
import { Chart, registerables } from 'chart.js';
import type { GachaRecord } from '../types';
import { GachaService } from '../api/gachaService';

// 注册 Chart.js 组件
Chart.register(...registerables);

interface GachaStatsChartProps {
  analysis: any;
}

export const GachaStatsChart: React.FC<GachaStatsChartProps> = ({ analysis }) => {
  const rarityChartRef = useRef<HTMLCanvasElement>(null);
  const timeChartRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    if (!analysis) return;
    
    // 销毁现有图表
    const destroyCharts = () => {
      if (rarityChartRef.current) {
        const chart = Chart.getChart(rarityChartRef.current);
        if (chart) chart.destroy();
      }
      if (timeChartRef.current) {
        const chart = Chart.getChart(timeChartRef.current);
        if (chart) chart.destroy();
      }
    };
    
    // 先销毁旧图表
    destroyCharts();
    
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
              '#7b1fa2',
              '#1976d2'
            ],
            borderWidth: 1,
            borderColor: 'rgba(255, 255, 255, 0.1)'
          }]
        },
        options: {
          responsive: true,
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                color: '#a0aec0',
                font: {
                  size: 12
                }
              }
            },
            title: {
              display: true,
              text: '抽卡稀有度分布',
              color: '#ffffff',
              font: {
                size: 16,
                weight: 'bold'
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
            borderColor: '#667eea',
            backgroundColor: 'rgba(102, 126, 234, 0.1)',
            tension: 0.4,
            fill: true,
            pointBackgroundColor: '#667eea',
            pointBorderColor: '#ffffff',
            pointBorderWidth: 2,
            pointRadius: 4,
            pointHoverRadius: 6
          }]
        },
        options: {
          responsive: true,
          plugins: {
            title: {
              display: true,
              text: '抽卡时间分布',
              color: '#ffffff',
              font: {
                size: 16,
                weight: 'bold'
              }
            },
            legend: {
              labels: {
                color: '#a0aec0'
              }
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: {
                precision: 0,
                color: '#a0aec0'
              },
              grid: {
                color: 'rgba(255, 255, 255, 0.05)'
              }
            },
            x: {
              ticks: {
                color: '#a0aec0'
              },
              grid: {
                color: 'rgba(255, 255, 255, 0.05)'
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
  }, [analysis]);
  
  if (!analysis) {
    return <div className="gacha-stats-chart">暂无抽卡记录</div>;
  }
  
  return (
    <div className="gacha-stats-chart">
      <div className="charts-container">
        <div className="chart-item">
          <canvas ref={rarityChartRef}></canvas>
        </div>
        <div className="chart-item">
          <canvas ref={timeChartRef}></canvas>
        </div>
      </div>
    </div>
  );
};
