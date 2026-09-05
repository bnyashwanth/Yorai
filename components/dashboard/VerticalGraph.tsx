"use client";

import React from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  type ChartData,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export const options = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: "top" as const,
    },
    title: {
      display: true,
      text: "Holdings Distribution",
    },
  },
};

export default function VerticalGraph({ data }: { data: ChartData<"bar"> }) {
  return (
    <div className="mt-8 h-80 w-full border border-[#eee] rounded-md p-4">
      <Bar options={options} data={data} />
    </div>
  );
}