'use client';

import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { formatINR } from '@/lib/constants';

const OLIVE_CHART_COLORS = ['#455230', '#82906D', '#B5BF9F', '#303B22'];

interface MonthlyPoint {
  label: string;
  income: number;
  expenses: number;
  balance: number;
  fees?: number;
}

export function IncomeVsExpenseChart({ data }: { data: MonthlyPoint[] }) {
  return (
    <div className="dd-card p-5">
      <h4 className="text-sm font-semibold text-olive mb-4">Monthly Income vs Expenses</h4>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#D2D5C1" />
            <XAxis dataKey="label" tick={{ fill: '#6B725E', fontSize: 11 }} />
            <YAxis tick={{ fill: '#6B725E', fontSize: 11 }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
            <Tooltip
              formatter={(value: number) => formatINR(value)}
              contentStyle={{ backgroundColor: '#F8F8F0', borderColor: '#D2D5C1', borderRadius: 10 }}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="income" name="Income" fill="#455230" radius={[4, 4, 0, 0]} />
            <Bar dataKey="expenses" name="Expenses" fill="#B5BF9F" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function MonthlyBalanceChart({ data }: { data: MonthlyPoint[] }) {
  return (
    <div className="dd-card p-5">
      <h4 className="text-sm font-semibold text-olive mb-4">Net Monthly Balance Trend</h4>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#D2D5C1" />
            <XAxis dataKey="label" tick={{ fill: '#6B725E', fontSize: 11 }} />
            <YAxis tick={{ fill: '#6B725E', fontSize: 11 }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
            <Tooltip
              formatter={(value: number) => formatINR(value)}
              contentStyle={{ backgroundColor: '#F8F8F0', borderColor: '#D2D5C1', borderRadius: 10 }}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line
              type="monotone"
              dataKey="balance"
              name="Net Balance"
              stroke="#455230"
              strokeWidth={2.5}
              dot={{ fill: '#455230', r: 3.5 }}
            />
            {data.some((d) => d.fees !== undefined) && (
              <Line
                type="monotone"
                dataKey="fees"
                name="Fee Collection"
                stroke="#82906D"
                strokeWidth={2}
                dot={{ fill: '#82906D', r: 3 }}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function ExpenseBreakdownChart({ data }: { data: Array<{ name: string; value: number }> }) {
  if (!data.length) {
    return (
      <div className="dd-card p-5 flex flex-col items-center justify-center h-72 text-center">
        <h4 className="text-sm font-semibold text-olive mb-2">Expense Category Breakdown</h4>
        <p className="text-xs text-ink-secondary">No expense transactions recorded for this period.</p>
      </div>
    );
  }
  return (
    <div className="dd-card p-5">
      <h4 className="text-sm font-semibold text-olive mb-4">Expense Category Breakdown</h4>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={86}
              paddingAngle={3}
            >
              {data.map((_entry, index) => (
                <Cell key={index} fill={OLIVE_CHART_COLORS[index % OLIVE_CHART_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value: number) => formatINR(value)}
              contentStyle={{ backgroundColor: '#F8F8F0', borderColor: '#D2D5C1', borderRadius: 10 }}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function BranchComparisonChart({
  branches,
}: {
  branches: Array<{ name: string; feesCollected: number; pendingFees: number; totalExpenses: number }>;
}) {
  return (
    <div className="dd-card p-5">
      <h4 className="text-sm font-semibold text-olive mb-4">Branch Financial Comparison</h4>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={branches} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#D2D5C1" />
            <XAxis dataKey="name" tick={{ fill: '#6B725E', fontSize: 11 }} />
            <YAxis tick={{ fill: '#6B725E', fontSize: 11 }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
            <Tooltip
              formatter={(value: number) => formatINR(value)}
              contentStyle={{ backgroundColor: '#F8F8F0', borderColor: '#D2D5C1', borderRadius: 10 }}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="feesCollected" name="Fees Collected" fill="#455230" radius={[4, 4, 0, 0]} />
            <Bar dataKey="pendingFees" name="Pending Fees" fill="#82906D" radius={[4, 4, 0, 0]} />
            <Bar dataKey="totalExpenses" name="Expenses" fill="#B5BF9F" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
