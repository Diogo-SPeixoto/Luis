"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Point = { date: string; label: string; views: number };

// Série única (visualizações por dia): uma cor, sem legenda, linha de 2px,
// grade discreta e tooltip com cruz ao passar o mouse.
const LINE = "#2f5e48"; // forest-600
const GRID = "#ebe4d8";
const AXIS = "#6b716d";

export function ViewsChart({ data }: { data: Point[] }) {
  return (
    <div className="h-64 w-full" role="img" aria-label="Visualizações por dia nos últimos 30 dias">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <defs>
            <linearGradient id="viewsFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={LINE} stopOpacity={0.18} />
              <stop offset="100%" stopColor={LINE} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: AXIS }} interval="preserveStartEnd" minTickGap={24} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: AXIS }} width={44} />
          <Tooltip
            cursor={{ stroke: AXIS, strokeDasharray: "3 3" }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <div className="rounded-lg border border-line bg-white px-3 py-2 text-sm shadow-md">
                  <p className="text-xs text-muted">{(payload[0].payload as Point).label}</p>
                  <p className="font-semibold text-ink">{payload[0].value} visualizações</p>
                </div>
              ) : null
            }
          />
          <Area
            type="monotone"
            dataKey="views"
            stroke={LINE}
            strokeWidth={2}
            fill="url(#viewsFill)"
            isAnimationActive={false}
            activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
