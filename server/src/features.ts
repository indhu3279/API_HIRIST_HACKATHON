import type { Router } from 'express';
import { getHistory } from './history/index.js';
import { jobsRouter } from './routes/jobs.js';
import { roadmapRouter } from './routes/roadmap.js';
import { createTransitionsRouter } from './transitions/index.js';

export const featureRouters: Router[] = [createTransitionsRouter(getHistory), jobsRouter, roadmapRouter];
