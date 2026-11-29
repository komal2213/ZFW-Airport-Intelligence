import express from 'express';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  buildGroundedContextSummary,
  computeDatasetAnalytics,
  parseUploadedCsvBatch,
  validateZfwDataset,
} from './server/dataProcessor.ts';
import {
  cleanedCsvAssetsExist,
  loadRealCleanedDatasetBundle,
} from './server/realCsvLoader.ts';
import type {
  AirportCode,
  DataStatus,
  MarketTier,
  MissingCriterionMode,
  ScoringWeights,
  ZfwDatasetPayload,
} from './src/types/intelligence.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const DEMO_DATA_PATH = path.resolve(process.cwd(), 'data', 'zfw_demo_dataset.json');

function loadDemoDatasetFromDisk(): ZfwDatasetPayload {
  const raw = fs.readFileSync(DEMO_DATA_PATH, 'utf-8');
  return JSON.parse(raw) as ZfwDatasetPayload;
}

function loadDefaultActiveDataset(): ZfwDatasetPayload {
  if (cleanedCsvAssetsExist()) {
    return loadRealCleanedDatasetBundle();
  }
  return loadDemoDatasetFromDisk();
}

let activeDataset: ZfwDatasetPayload = loadDefaultActiveDataset();

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_GEMINI_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseV2QueryOptions(query: express.Request['query']): {
  strictComparability: boolean;
  missingMode: MissingCriterionMode;
  weights?: ScoringWeights;
} {
  const strictComparability = query.strictComparability !== 'false';
  const missingMode: MissingCriterionMode =
    query.missingMode === 'renormalize_available' ? 'renormalize_available' : 'penalize_zero';

  const wScale = Number(query.wScale);
  const wRec = Number(query.wRecovery);
  const wMom = Number(query.wMomentum);
  const wMkt = Number(query.wMarket);
  const wRel = Number(query.wReliability);

  const hasValidWeights =
    [wScale, wRec, wMom, wMkt, wRel].every((n) => Number.isFinite(n) && n >= 0) &&
    wScale + wRec + wMom + wMkt + wRel > 0;

  return {
    strictComparability,
    missingMode,
    weights: hasValidWeights
      ? {
          scale: wScale,
          recovery: wRec,
          momentum: wMom,
          marketDepth: wMkt,
          reliability: wRel,
        }
      : undefined,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      datasetId: activeDataset.datasetMeta.datasetId,
      isDemoMode: activeDataset.datasetMeta.isDemoMode,
    });
  });

  app.get('/api/datasets/current', (req, res) => {
    const airportParam = typeof req.query.airport === 'string' ? req.query.airport : 'ALL';
    const yearParam =
      typeof req.query.year === 'string' && req.query.year !== 'ALL'
        ? Number(req.query.year)
        : 'ALL';
    const tierParam = typeof req.query.tier === 'string' ? req.query.tier : 'ALL';
    const statusParam = typeof req.query.status === 'string' ? req.query.status : 'ALL';
    const v2Opts = parseV2QueryOptions(req.query);

    const analytics = computeDatasetAnalytics(
      activeDataset,
      {
        airport: airportParam as 'ALL' | AirportCode,
        year: Number.isFinite(yearParam) ? (yearParam as number) : 'ALL',
        tier: tierParam as 'ALL' | MarketTier,
        status: statusParam as 'ALL' | DataStatus,
      },
      v2Opts
    );

    res.json({
      dataset: activeDataset,
      analytics,
    });
  });

  app.get('/api/datasets/schema', (_req, res) => {
    const template = loadDefaultActiveDataset();
    res.json({
      schemaVersion: template.datasetMeta.schemaVersion,
      pythonIntegrationGuide: {
        description:
          'Export cleaned pandas DataFrames into the ZFW Nexus JSON contract below and POST to /api/datasets/import or upload directly in the Data Quality module.',
        requiredTopLevelKeys: [
          'datasetMeta',
          'airportProfiles',
          'airportAnnualSeries',
          'destinationMarkets',
          'sourceRegistry',
          'recommendations',
          'methodologyNotes',
        ],
        allowedDataStatusValues: ['verified', 'estimated', 'missing', 'demo'],
      },
      sampleTemplate: template,
    });
  });

  app.post('/api/datasets/import', (req, res) => {
    const validation = validateZfwDataset(req.body);
    if (!validation.valid || !validation.dataset) {
      res.status(400).json({
        error: 'Dataset schema validation failed.',
        details: validation.errors,
      });
      return;
    }

    activeDataset = validation.dataset;
    const analytics = computeDatasetAnalytics(activeDataset);

    res.json({
      message: 'Cleaned dataset validated and activated.',
      dataset: activeDataset,
      analytics,
    });
  });

  app.post('/api/datasets/import-csv', (req, res) => {
    const files = req.body?.files;
    const parsed = parseUploadedCsvBatch(files, loadDefaultActiveDataset());
    if (!parsed.valid || !parsed.dataset) {
      res.status(400).json({
        error: 'CSV ingestion validation failed.',
        details: parsed.errors,
      });
      return;
    }

    activeDataset = parsed.dataset;
    const analytics = computeDatasetAnalytics(activeDataset);
    res.json({
      message: `Ingested ${files.length} CSV file(s) with missing values preserved.`,
      dataset: activeDataset,
      analytics,
    });
  });

  app.post('/api/datasets/reset', (_req, res) => {
    activeDataset = loadDefaultActiveDataset();
    const analytics = computeDatasetAnalytics(activeDataset);
    res.json({
      message: cleanedCsvAssetsExist()
        ? 'Restored integrated Unit 19 CLEANED CSV datasets.'
        : 'Restored baseline DEMO DATA placeholder dataset.',
      dataset: activeDataset,
      analytics,
    });
  });

  app.post('/api/intelligence/analyze', async (req, res) => {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    const focusModule =
      typeof req.body?.focusModule === 'string' ? req.body.focusModule.trim() : 'overview';

    if (!query || query.length < 4 || query.length > 2000) {
      res.status(400).json({
        error: 'Please provide an analytical question between 4 and 2,000 characters.',
      });
      return;
    }

    try {
      const ai = getGeminiClient();
      const analytics = computeDatasetAnalytics(activeDataset);
      const groundedContext = buildGroundedContextSummary(activeDataset, analytics);

      const systemInstruction = `You are the Senior Business Intelligence Advisor for Zafeer Fine Jewellery & Watches (ZFW), supporting an academic-grade airport expansion evaluation across UAE hubs (DXB, AUH, SHJ, RKT) and GCC/International corridors.

STRICT ANALYTICAL INTEGRITY RULES:
1. Ground every quantitative reference exclusively in the ACTIVE DATASET provided below. NEVER invent passenger numbers, growth percentages, revenue forecasts, ROI estimates, or customer figures.
2. Explicitly distinguish AUH 2023 (22.4M emirate-wide incl. Al Ain) from standalone airport figures, flag RKT 2022–2023 as derived, and note where SHJ route figures lack disclosed counts.
3. Frame recommendations in terms of evidence gates, retail format suitability (Flagship Maison, Curated Boutique, Seasonal GCC Capsule, or Defer), and data dependencies.
4. Structure your response cleanly with concise executive headings and bulleted evidence points.`;

      const prompt = `ACTIVE MODULE CONTEXT: ${focusModule}

${groundedContext}

EXECUTIVE / ACADEMIC INQUIRY:
${query}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.HIGH,
          },
        },
      });

      res.json({
        analysis: response.text ?? '',
        modelUsed: 'gemini-4-hydrogen',
        thinkingLevel: 'HIGH',
        isDemoMode: activeDataset.datasetMeta.isDemoMode,
        referenceYear: analytics.referenceYear,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      if (message === 'MISSING_GEMINI_API_KEY') {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Please verify your key in Settings > Secrets.',
        });
        return;
      }
      if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error:
            'Gemini API quota limit reached. You can check quota or attach a billing-enabled key in Settings > Secrets.',
        });
        return;
      }
      if (message.includes('403') || message.includes('400') || message.includes('API_KEY')) {
        res.status(403).json({
          error:
            'Gemini API authentication failed. Please check the API key configured in Settings > Secrets.',
        });
        return;
      }
      res.status(500).json({
        error: `Strategic intelligence engine error: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ZFW Nexus intelligence server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ZFW Nexus server:', err);
  process.exit(1);
});
