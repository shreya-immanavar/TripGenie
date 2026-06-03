import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

/**
 * ExpenseDonutChart
 * A premium custom SVG Donut Chart with glowing segments, hover scaling,
 * dynamic center tooltips, and a matched interactive legend.
 */
export function ExpenseDonutChart({ data }) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const radius = 60;
  const strokeWidth = 16;
  const circumference = 2 * Math.PI * radius;
  const cx = 100;
  const cy = 100;

  // Filter out items with 0 value to avoid rendering empty circles
  const chartItems = data.filter(item => item.value > 0);
  const chartTotal = chartItems.reduce((sum, item) => sum + item.value, 0);

  let accumulatedPercent = 0;

  return (
    <div className="relative flex flex-col items-center justify-center h-full">
      <div className="relative w-[200px] h-[200px]">
        <svg width="200" height="200" viewBox="0 0 200 200" className="transform -rotate-90">
          <defs>
            {chartItems.map((item, idx) => (
              <filter key={`glow-${idx}`} id={`glow-${idx}`} x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feComponentTransfer in="blur" result="glow1">
                  <feFuncA type="linear" slope="0.6" />
                </feComponentTransfer>
                <feMerge>
                  <feMergeNode in="glow1" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            ))}
          </defs>
          
          {/* Base Empty Circle */}
          {chartTotal === 0 && (
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="transparent"
              stroke="rgba(255, 255, 255, 0.05)"
              strokeWidth={strokeWidth}
            />
          )}

          {chartItems.map((item, idx) => {
            const percent = chartTotal > 0 ? item.value / chartTotal : 0;
            const strokeDashoffset = circumference - percent * circumference;
            const rotation = accumulatedPercent * 360;
            accumulatedPercent += percent;

            const isHovered = hoveredIdx === idx;

            return (
              <motion.circle
                key={item.label}
                cx={cx}
                cy={cy}
                r={radius}
                fill="transparent"
                stroke={item.color}
                strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                transform={`rotate(${rotation} ${cx} ${cy})`}
                strokeLinecap="round"
                className="transition-all duration-300 cursor-pointer"
                filter={isHovered ? `url(#glow-${idx})` : 'none'}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                layout
              />
            );
          })}
        </svg>

        {/* Center Text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center p-4">
          <AnimatePresence mode="wait">
            {hoveredIdx !== null ? (
              <motion.div
                key={`hovered-${hoveredIdx}`}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.15 }}
                className="flex flex-col items-center justify-center"
              >
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-0.5 truncate max-w-[130px]">
                  {chartItems[hoveredIdx].label}
                </span>
                <span className="text-lg font-extrabold text-white">
                  ₹{chartItems[hoveredIdx].value.toLocaleString()}
                </span>
                <span 
                  className="text-[10px] font-bold px-2 py-0.5 rounded mt-1 shadow-sm"
                  style={{
                    backgroundColor: `${chartItems[hoveredIdx].color}20`,
                    color: chartItems[hoveredIdx].color
                  }}
                >
                  {((chartItems[hoveredIdx].value / chartTotal) * 100).toFixed(1)}%
                </span>
              </motion.div>
            ) : (
              <motion.div
                key="total"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-center justify-center"
              >
                <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider mb-0.5">
                  Total Spent
                </span>
                <span className="text-xl font-extrabold text-white">
                  ₹{total.toLocaleString()}
                </span>
                <span className="text-[9px] text-gray-500 font-medium mt-0.5">
                  {chartItems.length} Categories
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Legend */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 mt-6 w-full max-w-sm">
        {data.map((item, idx) => {
          // Find matching index in filtered chart items
          const chartIdx = chartItems.findIndex(ci => ci.label === item.label);
          const isHovered = hoveredIdx === chartIdx && chartIdx !== -1;

          return (
            <div
              key={item.label}
              className={`flex items-center gap-2 p-1.5 rounded-xl border border-transparent transition-all cursor-pointer ${
                isHovered ? 'bg-white/5 border-white/5 scale-[1.03]' : 'hover:bg-white/5'
              }`}
              onMouseEnter={() => {
                if (chartIdx !== -1) setHoveredIdx(chartIdx);
              }}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ 
                  backgroundColor: item.color,
                  boxShadow: isHovered ? `0 0 8px ${item.color}` : 'none'
                }}
              />
              <div className="flex-1 min-w-0">
                <p className="text-[11px] text-gray-300 font-semibold truncate leading-tight">{item.label}</p>
                <p className="text-[10px] text-gray-500 font-bold">
                  ₹{item.value.toLocaleString()}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * ExpenseTrendChart
 * A premium custom SVG Line/Area Chart showing continuous timelines,
 * glowing accent areas, grid lines, and cursor-tracking HTML tooltip.
 */
export function ExpenseTrendChart({ data }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [hoverPos, setHoverPos] = useState({ x: 0, y: 0 });

  if (!data || data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-gray-500 text-sm h-full">
        <p className="italic">No expense timeline data available</p>
      </div>
    );
  }

  const width = 500;
  const height = 200;
  const padding = 32;

  const maxVal = Math.max(...data.map(d => d.value), 0) || 100;
  const minVal = 0;

  // Map to SVG coordinates
  const points = data.map((d, i) => {
    const x = padding + (i / (data.length - 1 || 1)) * (width - 2 * padding);
    const y = height - padding - ((d.value - minVal) / (maxVal - minVal)) * (height - 2 * padding);
    return { x, y, label: d.label, value: d.value };
  });

  // SVG Line path
  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

  // SVG Area path (closed loop)
  const areaPath = points.length > 0 
    ? `${linePath} L ${points[points.length - 1].x} ${height - padding} L ${points[0].x} ${height - padding} Z`
    : '';

  // Get closest point on mouse move
  const handleMouseMove = (e) => {
    const svgRect = e.currentTarget.getBoundingClientRect();
    const mouseX = ((e.clientX - svgRect.left) / svgRect.width) * width;
    
    let closestIdx = 0;
    let minDiff = Infinity;
    points.forEach((p, idx) => {
      const diff = Math.abs(p.x - mouseX);
      if (diff < minDiff) {
        minDiff = diff;
        closestIdx = idx;
      }
    });

    setHoveredIdx(closestIdx);
    setHoverPos({ x: points[closestIdx].x, y: points[closestIdx].y });
  };

  return (
    <div className="relative w-full h-full flex flex-col justify-between">
      <div 
        className="relative w-full flex-1"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <svg 
          viewBox={`0 0 ${width} ${height}`} 
          className="w-full h-full overflow-visible"
        >
          {/* Gradients */}
          <defs>
            <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#58a6ff" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#58a6ff" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="lineGradient" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#bb86fc" />
              <stop offset="50%" stopColor="#58a6ff" />
              <stop offset="100%" stopColor="#bb86fc" />
            </linearGradient>
            <filter id="glow-line" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* Gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
            const y = padding + pct * (height - 2 * padding);
            return (
              <line 
                key={idx} 
                x1={padding} 
                y1={y} 
                x2={width - padding} 
                y2={y} 
                stroke="rgba(255,255,255,0.05)" 
                strokeDasharray="4 4"
              />
            );
          })}

          {/* Area Path */}
          {areaPath && (
            <motion.path 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4 }}
              d={areaPath} 
              fill="url(#areaGradient)" 
            />
          )}

          {/* Line Path */}
          {linePath && (
            <motion.path 
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.7, ease: "easeOut" }}
              d={linePath} 
              fill="transparent" 
              stroke="url(#lineGradient)" 
              strokeWidth="2.5"
              filter="url(#glow-line)"
            />
          )}

          {/* Interactive Hover Guide Line */}
          {hoveredIdx !== null && (
            <line 
              x1={hoverPos.x} 
              y1={padding} 
              x2={hoverPos.x} 
              y2={height - padding} 
              stroke="rgba(88, 166, 255, 0.3)" 
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          )}

          {/* Data Points */}
          {points.map((p, idx) => {
            const isHovered = hoveredIdx === idx;
            return (
              <circle 
                key={idx}
                cx={p.x}
                cy={p.y}
                r={isHovered ? 5.5 : 3}
                fill={isHovered ? "#58a6ff" : "#bb86fc"}
                stroke="#0d1117"
                strokeWidth={isHovered ? 2 : 1}
                className="transition-all duration-150 cursor-pointer"
                style={{
                  boxShadow: isHovered ? '0 0 6px #58a6ff' : 'none'
                }}
              />
            );
          })}

          {/* X Axis Labels */}
          {data.length > 0 && [0, Math.floor((data.length - 1) / 2), data.length - 1].map((idx) => {
            if (idx < 0 || idx >= points.length) return null;
            const p = points[idx];
            return (
              <text 
                key={idx}
                x={p.x}
                y={height - 8}
                fill="#8b949e"
                fontSize="9"
                fontWeight="bold"
                textAnchor="middle"
              >
                {p.label}
              </text>
            );
          })}
        </svg>

        {/* Floating HTML Tooltip */}
        <AnimatePresence>
          {hoveredIdx !== null && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="absolute z-10 p-2.5 bg-black/90 border border-white/10 rounded-xl shadow-xl pointer-events-none text-xs"
              style={{ 
                left: `${(hoverPos.x / width) * 100}%`, 
                top: `${(hoverPos.y / height) * 100 - 68}%`,
                transform: 'translateX(-50%)',
                backdropFilter: 'blur(4px)'
              }}
            >
              <p className="text-[9px] text-gray-500 font-bold uppercase tracking-wider mb-0.5 whitespace-nowrap">
                {points[hoveredIdx].label}
              </p>
              <p className="text-xs font-black text-white whitespace-nowrap">
                ₹{points[hoveredIdx].value.toLocaleString()}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export function DestinationPopularityChart({ data }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [hoverPos, setHoverPos] = useState({ x: 0, y: 0 });

  const defaultData = [
    { label: 'Kyoto', value: 92, growth: '+120%', color: '#ff9f43' },
    { label: 'Bali', value: 85, growth: '+85%', color: '#58a6ff' },
    { label: 'Lisbon', value: 74, growth: '+64%', color: '#bb86fc' },
    { label: 'Paris', value: 68, growth: '+45%', color: '#4cd137' },
    { label: 'Rome', value: 58, growth: '+32%', color: '#00d2d3' },
  ];

  const chartData = data && data.length > 0 ? data : defaultData;

  const width = 500;
  const height = 200;
  const padding = 32;

  // Spacing for vertical bars
  const spacing = (width - 2 * padding) / (chartData.length || 1);
  const barWidth = Math.min(36, spacing * 0.6);

  return (
    <div className="relative w-full h-full flex flex-col justify-between min-h-[180px]">
      <div className="relative w-full flex-1">
        <svg 
          viewBox={`0 0 ${width} ${height}`} 
          className="w-full h-full overflow-visible"
        >
          {/* Gradients & Filters */}
          <defs>
            {chartData.map((item, idx) => (
              <linearGradient key={idx} id={`barGrad-${idx}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={item.color} />
                <stop offset="100%" stopColor={item.color} stopOpacity="0.15" />
              </linearGradient>
            ))}
            <filter id="glow-bar" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* Gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
            const y = padding + pct * (height - 2 * padding - 15);
            return (
              <line 
                key={idx} 
                x1={padding} 
                y1={y} 
                x2={width - padding} 
                y2={y} 
                stroke="rgba(255,255,255,0.05)" 
                strokeDasharray="4 4"
              />
            );
          })}

          {/* Vertical Bars */}
          {chartData.map((item, idx) => {
            const x = padding + idx * spacing + (spacing - barWidth) / 2;
            const maxBarHeight = height - 2 * padding - 20;
            const barHeight = Math.max(12, (item.value / 100) * maxBarHeight);
            const y = height - padding - barHeight;
            const isHovered = hoveredIdx === idx;

            return (
              <g key={idx}>
                {/* Background bar track */}
                <rect 
                  x={x}
                  y={padding}
                  width={barWidth}
                  height={maxBarHeight + 20}
                  rx="6"
                  ry="6"
                  fill="rgba(255,255,255,0.02)"
                  className="transition-all duration-300"
                />

                {/* Animated active bar */}
                <motion.rect 
                  initial={{ height: 0, y: height - padding }}
                  animate={{ height: barHeight, y: y }}
                  transition={{ duration: 0.8, delay: idx * 0.05, ease: "easeOut" }}
                  x={x}
                  width={barWidth}
                  rx="5"
                  ry="5"
                  fill={`url(#barGrad-${idx})`}
                  stroke={isHovered ? item.color : "transparent"}
                  strokeWidth="1.5"
                  filter={isHovered ? "url(#glow-bar)" : "none"}
                  className="cursor-pointer transition-all duration-200 hover:brightness-125"
                  onMouseEnter={(e) => {
                    setHoveredIdx(idx);
                    setHoverPos({ x: x + barWidth / 2, y: y });
                  }}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
              </g>
            );
          })}

          {/* X Axis Center Labels */}
          {chartData.map((item, idx) => {
            const x = padding + idx * spacing + spacing / 2;
            const label = item.label.split(',')[0];
            return (
              <text 
                key={idx}
                x={x}
                y={height - 8}
                fill={hoveredIdx === idx ? "#white" : "#8b949e"}
                fontSize="9"
                fontWeight="bold"
                textAnchor="middle"
                className="transition-colors duration-150"
              >
                {label}
              </text>
            );
          })}
        </svg>

        {/* Floating Tooltip */}
        <AnimatePresence>
          {hoveredIdx !== null && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="absolute z-10 p-2.5 bg-black/95 border border-white/10 rounded-xl shadow-xl pointer-events-none text-xs"
              style={{ 
                left: `${(hoverPos.x / width) * 100}%`, 
                top: `${(hoverPos.y / height) * 100 - 30}%`,
                transform: 'translate(-50%, -100%)',
                backdropFilter: 'blur(4px)',
                borderLeft: `3px solid ${chartData[hoveredIdx].color}`
              }}
            >
              <p className="text-[9px] text-gray-500 font-bold uppercase tracking-wider mb-0.5 whitespace-nowrap">
                {chartData[hoveredIdx].label}
              </p>
              <p className="text-xs font-black text-white whitespace-nowrap">
                {chartData[hoveredIdx].growth}
              </p>
              <p className="text-[9px] text-gray-400 font-medium">
                {chartData[hoveredIdx].value}% Popularity
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

