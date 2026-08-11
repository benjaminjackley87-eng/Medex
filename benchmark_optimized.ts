import { performance } from 'perf_hooks';
import React, { useMemo } from 'react';

// Mock component with optimization
const DashboardViewOpt = ({ progress, sessions, rgaTopics, startSession }) => {
  const progressMap = new Map();
  for (let i = 0; i < progress.length; i++) {
    progressMap.set(progress[i].topic, progress[i]);
  }

  return rgaTopics.map((topic) => {
    const topicProgress = progressMap.get(topic.name);
    return topicProgress;
  });
};

const progress = Array.from({ length: 1000 }).map((_, i) => ({
  topic: `Topic ${i}`,
  questionsAttempted: 10,
  correctAnswers: 5,
  lastStudiedAt: Date.now(),
  masteryLevel: 50
}));

const rgaTopics = Array.from({ length: 500 }).map((_, i) => ({
  id: `id_${i}`,
  name: `Topic ${i}`,
  icon: null,
  color: 'bg-blue-500'
}));

const sessions = [];

const props = {
  progress,
  rgaTopics,
  sessions,
  startSession: () => {}
};

const runBenchmark = () => {
  const start = performance.now();
  for (let i = 0; i < 1000; i++) {
    DashboardViewOpt(props);
  }
  const end = performance.now();
  console.log(`Optimized time (1000 iterations): ${end - start} ms`);
};

runBenchmark();
