import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { Award, Users } from 'lucide-react';
import { STAGE_OPTIONS, type Lead } from '../types';
import { formatDisplayDate, splitMultiValue } from '../services/sheetsApi';

interface AdminAnalyticsProps {
  leads: Lead[];
  staffMembers: string[];
}

const CHART_COLORS = ['#0E1E33', '#C99543', '#1B304B', '#D97724', '#4A6B8A'];

export const AdminAnalytics: React.FC<AdminAnalyticsProps> = ({
  leads,
  staffMembers,
}) => {
  const analytics = useMemo(() => {
    const dailyMap = new Map<string, number>();
    const sourceMap = new Map<string, number>();
    const stageMap = new Map<string, number>();
    const cpMap = new Map<
      string,
      { label: string; firm: string; total: number; called: number; booked: number; shops: number; offices: number }
    >();
    const staffMap = new Map<
      string,
      { name: string; total: number; called: number; visit: number; booked: number }
    >();

    for (const st of STAGE_OPTIONS) stageMap.set(st, 0);
    for (const m of staffMembers) {
      staffMap.set(m, { name: m, total: 0, called: 0, visit: 0, booked: 0 });
    }

    let shopCount = 0;
    let officeCount = 0;
    let bookedCount = 0;
    let calledCount = 0;

    for (const lead of leads) {
      if (lead.Date) {
        dailyMap.set(lead.Date, (dailyMap.get(lead.Date) || 0) + 1);
      }
      if (lead['Called Back']) calledCount += 1;
      const stage = lead.Stage || 'New';
      stageMap.set(stage, (stageMap.get(stage) || 0) + 1);
      if (stage === 'Booked') bookedCount += 1;

      const interests = splitMultiValue(lead['Interested In']).map((s) => s.toLowerCase());
      const wantsShop = interests.some((i) => i.includes('shop'));
      const wantsOffice = interests.some((i) => i.includes('office'));
      if (wantsShop) shopCount += 1;
      if (wantsOffice) officeCount += 1;

      for (const src of splitMultiValue(lead.Source)) {
        sourceMap.set(src, (sourceMap.get(src) || 0) + 1);
      }

      if (lead['CP Name'] || lead['CP Firm']) {
        const key = (lead['CP Firm'] || lead['CP Name']).trim().toLowerCase();
        const current = cpMap.get(key) || {
          label: lead['CP Name'] || lead['CP Firm'],
          firm: lead['CP Firm'] || 'Independent',
          total: 0,
          called: 0,
          booked: 0,
          shops: 0,
          offices: 0,
        };
        current.total += 1;
        if (lead['Called Back']) current.called += 1;
        if (stage === 'Booked') current.booked += 1;
        if (wantsShop) current.shops += 1;
        if (wantsOffice) current.offices += 1;
        cpMap.set(key, current);
      }

      const assigned = lead['Assigned To'] || 'Unassigned';
      const staffRow = staffMap.get(assigned) || {
        name: assigned,
        total: 0,
        called: 0,
        visit: 0,
        booked: 0,
      };
      staffRow.total += 1;
      if (lead['Called Back']) staffRow.called += 1;
      if (stage === 'Site Visit Scheduled') staffRow.visit += 1;
      if (stage === 'Booked') staffRow.booked += 1;
      staffMap.set(assigned, staffRow);
    }

    const dailyTrend = Array.from(dailyMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-14)
      .map(([date, count]) => ({
        date: formatDisplayDate(date).replace(/ \d{4}$/, ''),
        count,
      }));

    const sourceData = Array.from(sourceMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    const demandData = [
      { name: 'Shop', count: shopCount },
      { name: 'Office', count: officeCount },
    ];

    const stageData = STAGE_OPTIONS.map((stage) => ({
      name: stage,
      count: stageMap.get(stage) || 0,
    }));

    const cpLeaderboard = Array.from(cpMap.values()).sort((a, b) => b.total - a.total);
    const staffPerformance = Array.from(staffMap.values())
      .filter((s) => s.total > 0 || staffMembers.includes(s.name))
      .sort((a, b) => b.total - a.total);

    return {
      dailyTrend,
      sourceData,
      demandData,
      stageData,
      cpLeaderboard,
      staffPerformance,
      shopCount,
      officeCount,
      bookedCount,
      calledCount,
    };
  }, [leads, staffMembers]);

  const callRate =
    leads.length > 0 ? Math.round((analytics.calledCount / leads.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Top KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <div className="rounded-2xl border border-[#E1E5EC] bg-white p-4 sm:p-5">
          <p className="text-[11px] font-semibold text-[#526071]">Total Inquiries</p>
          <p className="font-display mt-1 text-3xl font-bold text-[#0E1E33] tabular-nums">
            {leads.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E1E5EC] bg-white p-4 sm:p-5">
          <p className="text-[11px] font-semibold text-[#526071]">Call Follow-Up Rate</p>
          <p className="font-display mt-1 text-3xl font-bold text-[#0F6A4A] tabular-nums">
            {callRate}%
          </p>
        </div>
        <div className="rounded-2xl border border-[#E1E5EC] bg-white p-4 sm:p-5">
          <p className="text-[11px] font-semibold text-[#526071]">Active CP Firms</p>
          <p className="font-display mt-1 text-3xl font-bold text-[#C99543] tabular-nums">
            {analytics.cpLeaderboard.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E1E5EC] bg-white p-4 sm:p-5">
          <p className="text-[11px] font-semibold text-[#526071]">Booked Deals</p>
          <p className="font-display mt-1 text-3xl font-bold text-[#0E1E33] tabular-nums">
            {analytics.bookedCount}
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Daily Trend */}
        <section className="rounded-2xl border border-[#E1E5EC] bg-white p-5">
          <h3 className="font-display text-2xl font-bold text-[#0E1E33]">
            Daily Inquiry Trend
          </h3>
          <p className="text-xs text-[#526071]">Latest 14 recorded dates</p>
          <div className="mt-4 h-60 w-full">
            {analytics.dailyTrend.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-[#6B778C]">
                No inquiry dates recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.dailyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EDF0F4" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#526071' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#526071' }} width={28} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 10,
                      border: '1px solid #E1E5EC',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="count" name="Inquiries" fill="#0E1E33" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Unit Demand: Shop vs Office */}
        <section className="rounded-2xl border border-[#E1E5EC] bg-white p-5">
          <h3 className="font-display text-2xl font-bold text-[#0E1E33]">
            Shop vs. Office Demand
          </h3>
          <p className="text-xs text-[#526071]">Based on customer property preferences</p>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.demandData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDF0F4" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#0E1726', fontWeight: 600 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#526071' }} width={28} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #E1E5EC',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" name="Leads" radius={[8, 8, 0, 0]}>
                  <Cell fill="#0E1E33" />
                  <Cell fill="#C99543" />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Source Breakdown */}
        <section className="rounded-2xl border border-[#E1E5EC] bg-white p-5">
          <h3 className="font-display text-2xl font-bold text-[#0E1E33]">
            Inquiry Sources
          </h3>
          <p className="text-xs text-[#526071]">Which channels drive the most leads</p>
          <div className="mt-4 h-64 w-full">
            {analytics.sourceData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-[#6B778C]">
                No source data recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.sourceData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#EDF0F4" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#526071' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={96}
                    tick={{ fontSize: 11, fill: '#0E1726' }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 10,
                      border: '1px solid #E1E5EC',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="count" name="Leads" radius={[0, 6, 6, 0]}>
                    {analytics.sourceData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Pipeline Stage Distribution */}
        <section className="rounded-2xl border border-[#E1E5EC] bg-white p-5">
          <h3 className="font-display text-2xl font-bold text-[#0E1E33]">
            Pipeline Stages
          </h3>
          <p className="text-xs text-[#526071]">Current lead progression overview</p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.stageData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#EDF0F4" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#526071' }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={120}
                  tick={{ fontSize: 11, fill: '#0E1726' }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #E1E5EC',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" name="Leads" fill="#C99543" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Channel Partner Leaderboard */}
      <section className="overflow-hidden rounded-2xl border border-[#E1E5EC] bg-white">
        <div className="flex items-center gap-2.5 border-b border-[#EDF0F4] px-5 py-4">
          <Award className="h-5 w-5 text-[#C99543]" aria-hidden="true" />
          <div>
            <h3 className="font-display text-2xl font-bold text-[#0E1E33]">
              Channel Partner Leaderboard
            </h3>
            <p className="text-xs text-[#526071]">
              Top broker firms and partners ranked by total inquiries
            </p>
          </div>
        </div>

        {analytics.cpLeaderboard.length === 0 ? (
          <p className="px-5 py-10 text-center text-xs text-[#6B778C]">
            No Channel Partner inquiries recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E1E5EC] bg-[#F4F5F7] text-[11px] font-semibold text-[#526071]">
                <tr>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">Partner / Firm</th>
                  <th className="px-4 py-3 text-right">Leads</th>
                  <th className="px-4 py-3 text-right">Shop / Office</th>
                  <th className="px-4 py-3 text-right">Called Back</th>
                  <th className="px-4 py-3 text-right">Booked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F4]">
                {analytics.cpLeaderboard.map((cp, idx) => (
                  <tr key={`${cp.label}-${cp.firm}`} className="hover:bg-[#F4F5F7]/60">
                    <td className="px-4 py-3 font-bold text-[#C99543] tabular-nums">
                      #{idx + 1}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#0E1726]">{cp.firm}</div>
                      <div className="text-[11px] text-[#6B778C]">{cp.label}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-[#0E1E33] tabular-nums">
                      {cp.total}
                    </td>
                    <td className="px-4 py-3 text-right text-[#526071] tabular-nums">
                      {cp.shops} / {cp.offices}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-[#0F6A4A] tabular-nums">
                      {cp.called}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-[#0E1E33] tabular-nums">
                      {cp.booked}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Staff Performance */}
      <section className="overflow-hidden rounded-2xl border border-[#E1E5EC] bg-white">
        <div className="flex items-center gap-2.5 border-b border-[#EDF0F4] px-5 py-4">
          <Users className="h-5 w-5 text-[#0E1E33]" aria-hidden="true" />
          <div>
            <h3 className="font-display text-2xl font-bold text-[#0E1E33]">
              Staff Performance
            </h3>
            <p className="text-xs text-[#526071]">
              Follow-up activity grouped by assigned marketing executive
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E1E5EC] bg-[#F4F5F7] text-[11px] font-semibold text-[#526071]">
              <tr>
                <th className="px-4 py-3">Executive</th>
                <th className="px-4 py-3 text-right">Assigned</th>
                <th className="px-4 py-3 text-right">Called Back</th>
                <th className="px-4 py-3 text-right">Site Visits</th>
                <th className="px-4 py-3 text-right">Booked</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF0F4]">
              {analytics.staffPerformance.map((st) => (
                <tr key={st.name} className="hover:bg-[#F4F5F7]/60">
                  <td className="px-4 py-3 font-semibold text-[#0E1726]">{st.name}</td>
                  <td className="px-4 py-3 text-right font-bold text-[#0E1E33] tabular-nums">
                    {st.total}
                  </td>
                  <td className="px-4 py-3 text-right text-[#0F6A4A] tabular-nums">
                    {st.called}
                  </td>
                  <td className="px-4 py-3 text-right text-[#1D4ED8] tabular-nums">
                    {st.visit}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-[#0E1E33] tabular-nums">
                    {st.booked}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
