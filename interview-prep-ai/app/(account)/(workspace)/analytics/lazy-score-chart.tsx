"use client";

import dynamic from "next/dynamic";

const ScoreChart = dynamic(() => import("./score-chart"), {
  ssr: false,
  loading: () => <p role="status">Loading chart...</p>,
});

export default ScoreChart;
