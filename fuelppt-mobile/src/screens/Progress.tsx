import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useColorScheme,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Polyline, Line, Rect, Text as SvgText } from 'react-native-svg';
import { useWeekProgress } from '../hooks/useProgress';
import { useSleepTrend } from '../hooks/useSleep';

// ── Simple chart primitives using react-native-svg ────────────────────────────

const CHART_W = 320;
const CHART_H = 140;
const PAD = { top: 12, right: 8, bottom: 28, left: 36 };
const innerW = CHART_W - PAD.left - PAD.right;
const innerH = CHART_H - PAD.top - PAD.bottom;

function normalize(values: number[]): number[] {
  const max = Math.max(...values, 1);
  return values.map((v) => v / max);
}

function LineChart({
  data,
  color,
  secondData,
  secondColor,
  labelColor,
  gridColor,
  labels,
}: {
  data: number[];
  color: string;
  secondData?: number[];
  secondColor?: string;
  labelColor: string;
  gridColor: string;
  labels?: string[];
}) {
  if (data.length < 2) return null;

  const allValues = [...data, ...(secondData ?? [])];
  const maxVal = Math.max(...allValues, 1);

  const toX = (i: number) => PAD.left + (i / (data.length - 1)) * innerW;
  const toY = (v: number) => PAD.top + innerH - (v / maxVal) * innerH;

  const points = data.map((v, i) => `${toX(i)},${toY(v)}`).join(' ');
  const points2 = secondData?.map((v, i) => `${toX(i)},${toY(v)}`).join(' ');

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxVal * t));

  return (
    <Svg width={CHART_W} height={CHART_H}>
      {/* Grid lines */}
      {ticks.map((t, i) => {
        const y = toY(t);
        return (
          <React.Fragment key={i}>
            <Line x1={PAD.left} y1={y} x2={PAD.left + innerW} y2={y} stroke={gridColor} strokeWidth={0.5} strokeDasharray="3,3" />
            <SvgText x={PAD.left - 4} y={y + 4} textAnchor="end" fontSize={9} fill={labelColor}>{t}</SvgText>
          </React.Fragment>
        );
      })}
      {/* Secondary line (e.g. target) */}
      {points2 && (
        <Polyline points={points2} fill="none" stroke={secondColor ?? gridColor} strokeWidth={1.5} strokeDasharray="4,3" />
      )}
      {/* Primary line */}
      <Polyline points={points} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      {/* X axis labels */}
      {data.map((_, i) => {
        if (data.length > 5 && i % 2 !== 0) return null;
        const label = labels?.[i] ?? String(i + 1);
        return (
          <SvgText key={i} x={toX(i)} y={CHART_H - 4} textAnchor="middle" fontSize={9} fill={labelColor}>{label}</SvgText>
        );
      })}
    </Svg>
  );
}

function BarChart({
  data,
  barColor,
  labelColor,
  gridColor,
  maxOverride,
}: {
  data: number[];
  barColor: string | ((v: number) => string);
  labelColor: string;
  gridColor: string;
  maxOverride?: number;
}) {
  if (data.length === 0) return null;

  const maxVal = maxOverride ?? Math.max(...data, 1);
  const barW = Math.max(8, Math.floor(innerW / data.length) - 6);
  const toX = (i: number) => PAD.left + (innerW / data.length) * i + (innerW / data.length - barW) / 2;
  const toH = (v: number) => (v / maxVal) * innerH;
  const toY = (v: number) => PAD.top + innerH - toH(v);

  const ticks = [0, 0.5, 1].map((t) => Math.round(maxVal * t));

  return (
    <Svg width={CHART_W} height={CHART_H}>
      {ticks.map((t, i) => {
        const y = toY(t);
        return (
          <React.Fragment key={i}>
            <Line x1={PAD.left} y1={y} x2={PAD.left + innerW} y2={y} stroke={gridColor} strokeWidth={0.5} strokeDasharray="3,3" />
            <SvgText x={PAD.left - 4} y={y + 4} textAnchor="end" fontSize={9} fill={labelColor}>{t}</SvgText>
          </React.Fragment>
        );
      })}
      {data.map((v, i) => {
        const fill = typeof barColor === 'function' ? barColor(v) : barColor;
        const h = toH(v);
        return (
          <Rect
            key={i}
            x={toX(i)}
            y={toY(v)}
            width={barW}
            height={Math.max(h, 1)}
            fill={fill}
            rx={3}
          />
        );
      })}
      {data.map((_, i) => (
        <SvgText key={i} x={toX(i) + barW / 2} y={CHART_H - 4} textAnchor="middle" fontSize={9} fill={labelColor}>{i + 1}</SvgText>
      ))}
    </Svg>
  );
}

// ── Screen ────────────────────────────────────────────────────────────────────

export function ProgressScreen() {
  const isDark = useColorScheme() === 'dark';
  const { data: weekData, isLoading } = useWeekProgress();
  const { data: sleepData } = useSleepTrend(7);

  const c = {
    bg: isDark ? '#000' : '#F2F2F7',
    card: isDark ? '#1C1C1E' : '#FFF',
    text: isDark ? '#FFF' : '#000',
    sub: isDark ? '#A1A1AA' : '#8E8E93',
    accent: '#1D9E75',
    grid: isDark ? '#2C2C2E' : '#E5E5EA',
  };

  const summaries: any[] = weekData?.summaries ?? [];
  const dayLabels = summaries.map((_: any, i: number) => {
    const d = new Date();
    d.setDate(d.getDate() - (summaries.length - 1 - i));
    return ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'][d.getDay()];
  });

  const caloriesArr = summaries.map((s: any) => s.total_calories ?? 0);
  const targetArr = summaries.map((s: any) => s.target_calories ?? weekData?.target_calories ?? 2000);
  const proteinArr = summaries.map((s: any) => s.total_protein ?? 0);
  const carbsArr = summaries.map((s: any) => s.total_carbs ?? 0);
  const fatArr = summaries.map((s: any) => s.total_fat ?? 0);

  const sleepHours = (sleepData ?? []).map((s: any) => s.hours ?? 0);

  const streak = weekData?.streak ?? 0;
  const avgCal = Math.round(weekData?.avg_calories ?? 0);
  const avgProt = Math.round(weekData?.avg_protein ?? 0);

  const streakMsg =
    streak >= 14 ? 'Consistência exemplar!' :
    streak >= 7 ? 'Boa sequência!' :
    streak >= 3 ? 'Continua assim!' : 'Começa hoje!';

  return (
    <SafeAreaView style={[s.container, { backgroundColor: c.bg }]} edges={['top']}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[s.title, { color: c.text }]}>Progresso</Text>

        {isLoading ? (
          <View style={s.center}><ActivityIndicator color={c.accent} /></View>
        ) : (
          <>
            {/* Streak */}
            <View style={[s.card, { backgroundColor: c.card }]}>
              <Label text="SEQUÊNCIA" color={c.sub} />
              <View style={s.streakRow}>
                <Text style={[s.streakNum, { color: c.accent }]}>{streak}</Text>
                <View>
                  <Text style={[s.streakDays, { color: c.text }]}>dias consecutivos</Text>
                  <Text style={[s.streakHint, { color: c.sub }]}>{streakMsg}</Text>
                </View>
              </View>
              <View style={[s.div, { backgroundColor: c.grid }]} />
              <View style={s.avgRow}>
                <View>
                  <Text style={[s.avgVal, { color: c.text }]}>{avgCal}</Text>
                  <Text style={[s.avgLbl, { color: c.sub }]}>kcal/dia média</Text>
                </View>
                <View>
                  <Text style={[s.avgVal, { color: c.text }]}>{avgProt}g</Text>
                  <Text style={[s.avgLbl, { color: c.sub }]}>proteína/dia média</Text>
                </View>
              </View>
            </View>

            {/* Calories */}
            {caloriesArr.length >= 2 && (
              <View style={[s.card, { backgroundColor: c.card }]}>
                <Label text="CALORIAS — 7 DIAS" color={c.sub} />
                <LineChart
                  data={caloriesArr}
                  color={c.accent}
                  secondData={targetArr}
                  secondColor={c.grid}
                  labelColor={c.sub}
                  gridColor={c.grid}
                  labels={dayLabels}
                />
                <View style={s.legend}>
                  <Dot color={c.accent} label="Consumidas" sub={c.sub} />
                  <Dot color={c.grid} label="Objetivo" sub={c.sub} dashed />
                </View>
              </View>
            )}

            {/* Macros */}
            {proteinArr.length >= 2 && (
              <View style={[s.card, { backgroundColor: c.card }]}>
                <Label text="MACROS — 7 DIAS" color={c.sub} />
                {/* Three separate lines rendered together */}
                <Svg width={CHART_W} height={CHART_H}>
                  {(() => {
                    const all = [...proteinArr, ...carbsArr, ...fatArr];
                    const maxVal = Math.max(...all, 1);
                    const toX = (i: number) => PAD.left + (i / (proteinArr.length - 1)) * innerW;
                    const toY = (v: number) => PAD.top + innerH - (v / maxVal) * innerH;
                    const mkPts = (arr: number[]) => arr.map((v, i) => `${toX(i)},${toY(v)}`).join(' ');
                    return (
                      <>
                        <Line x1={PAD.left} y1={PAD.top + innerH * 0.5} x2={PAD.left + innerW} y2={PAD.top + innerH * 0.5} stroke={c.grid} strokeWidth={0.5} strokeDasharray="3,3" />
                        <Polyline points={mkPts(fatArr)} fill="none" stroke="#34C759" strokeWidth={2} strokeLinecap="round" />
                        <Polyline points={mkPts(carbsArr)} fill="none" stroke="#FF9500" strokeWidth={2} strokeLinecap="round" />
                        <Polyline points={mkPts(proteinArr)} fill="none" stroke="#FF3B30" strokeWidth={2} strokeLinecap="round" />
                        {dayLabels.map((lbl, i) => (
                          <SvgText key={i} x={toX(i)} y={CHART_H - 4} textAnchor="middle" fontSize={9} fill={c.sub}>{lbl}</SvgText>
                        ))}
                      </>
                    );
                  })()}
                </Svg>
                <View style={s.legend}>
                  <Dot color="#FF3B30" label="Proteína" sub={c.sub} />
                  <Dot color="#FF9500" label="Hidratos" sub={c.sub} />
                  <Dot color="#34C759" label="Gordura" sub={c.sub} />
                </View>
              </View>
            )}

            {/* Sleep */}
            {sleepHours.length >= 2 ? (
              <View style={[s.card, { backgroundColor: c.card }]}>
                <Label text="SONO — 7 DIAS" color={c.sub} />
                <BarChart
                  data={sleepHours}
                  barColor={(v) => v >= 7 ? c.accent : v >= 6 ? '#FF9500' : '#FF3B30'}
                  labelColor={c.sub}
                  gridColor={c.grid}
                  maxOverride={10}
                />
                <View style={s.legend}>
                  <Dot color={c.accent} label="≥7h" sub={c.sub} />
                  <Dot color="#FF9500" label="6–7h" sub={c.sub} />
                  <Dot color="#FF3B30" label="<6h" sub={c.sub} />
                </View>
              </View>
            ) : (
              <View style={[s.card, { backgroundColor: c.card }]}>
                <Label text="SONO" color={c.sub} />
                <Text style={[s.empty, { color: c.sub }]}>
                  Ativa a sincronização com Apple Health para ver dados de sono.
                </Text>
              </View>
            )}

            {caloriesArr.length < 2 && (
              <View style={[s.card, { backgroundColor: c.card }]}>
                <Text style={[s.empty, { color: c.sub }]}>
                  Regista pelo menos 2 dias de refeições para ver os gráficos.
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Label({ text, color }: { text: string; color: string }) {
  return <Text style={[st.label, { color }]}>{text}</Text>;
}

function Dot({ color, label, sub, dashed }: { color: string; label: string; sub: string; dashed?: boolean }) {
  return (
    <View style={st.dotRow}>
      <View style={[st.dot, { backgroundColor: dashed ? 'transparent' : color, borderColor: color, borderWidth: dashed ? 1 : 0, borderStyle: dashed ? 'dashed' : 'solid' }]} />
      <Text style={[st.dotLabel, { color: sub }]}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 100 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 20, marginTop: 10 },
  center: { alignItems: 'center', paddingTop: 60 },
  card: {
    borderRadius: 16, padding: 20, marginBottom: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2,
  },
  streakRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 16 },
  streakNum: { fontSize: 64, fontWeight: '800', lineHeight: 70 },
  streakDays: { fontSize: 18, fontWeight: '600' },
  streakHint: { fontSize: 14, marginTop: 2 },
  div: { height: 1, marginBottom: 16 },
  avgRow: { flexDirection: 'row', gap: 32 },
  avgVal: { fontSize: 20, fontWeight: '700' },
  avgLbl: { fontSize: 12, marginTop: 2 },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginTop: 10 },
  empty: { fontSize: 14, lineHeight: 20 },
});

const st = StyleSheet.create({
  label: { fontSize: 11, fontWeight: '600', letterSpacing: 0.5, marginBottom: 12 },
  dotRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotLabel: { fontSize: 12 },
});
