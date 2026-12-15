import { GoogleGenAI, Type } from '@google/genai';
import type { MangroveSpecies, PhenomicMetrics, CandidatePrediction } from '../src/types.ts';

export interface GeminiClassificationOutput {
  is_valid_leaf: boolean;
  predicted_scientific_name: string;
  confidence_score: number;
  top_candidates: CandidatePrediction[];
  botanical_reasoning: string;
}

export async function classifyMangroveLeafWithGemini(params: {
  imageBase64: string;
  mimeType: string;
  metrics: PhenomicMetrics;
  speciesCatalog: MangroveSpecies[];
}): Promise<GeminiClassificationOutput> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable AI leaf classification.');
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const speciesListText = params.speciesCatalog
    .map(
      (s) =>
        `- ${s.scientific_name} (${s.common_name}, Family: ${s.family}, Zonation: ${s.coastal_zonation}): Leaf shape="${s.leaf_shape}". Traits="${s.diagnostic_traits}"`
    )
    .join('\n');

  const phenomicSummary = `Extracted Computer Vision Foliar Phenomics:
- Blade Length: ${params.metrics.blade_length_cm} cm
- Blade Width: ${params.metrics.blade_width_cm} cm
- Aspect Ratio (L/W): ${params.metrics.aspect_ratio}
- HSV Color Profile: H_mean=${params.metrics.hsv_color_profile.hue_mean} deg (std ${params.metrics.hsv_color_profile.hue_std}), S_mean=${params.metrics.hsv_color_profile.sat_mean}%, V_mean=${params.metrics.hsv_color_profile.val_mean}%
- GLCM Vein Texture: contrast=${params.metrics.glcm_vein_texture.contrast}, homogeneity=${params.metrics.glcm_vein_texture.homogeneity}, energy=${params.metrics.glcm_vein_texture.energy}, correlation=${params.metrics.glcm_vein_texture.correlation}`;

  const prompt = `You are a mangrove plant taxonomist at Universiti Malaysia Terengganu (UMT) assisting field researchers at Setiu Wetlands and EcoCare Kertih.
Analyze the submitted leaf image and the extracted quantitative foliar phenomic metrics below.
Classify the specimen against this active MangroveSpecies database catalog:
${speciesListText}

${phenomicSummary}

Rules:
1. If the image does NOT depict a plant leaf or is severely blurred/obscured/unrecognizable, set is_valid_leaf=false and confidence_score below 40.
2. Choose predicted_scientific_name strictly from the scientific_name values listed in the catalog above.
3. Provide calibrated confidence_score (0 to 100). If features are ambiguous between closely related species (e.g., Rhizophora apiculata vs Rhizophora mucronata, or Bruguiera spp.), reflect genuine uncertainty below 60% so the < 60% low-confidence advisory is triggered appropriately.
4. Provide exactly 3 ranked top_candidates from the catalog with confidence percentages and brief morphological rationale.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: params.mimeType,
            data: params.imageBase64,
          },
        },
        { text: prompt },
      ],
    },
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          is_valid_leaf: {
            type: Type.BOOLEAN,
            description: 'True if image clearly shows a botanical leaf specimen suitable for taxonomy.',
          },
          predicted_scientific_name: {
            type: Type.STRING,
            description: 'Scientific binomial name matching one entry in the MangroveSpecies catalog.',
          },
          confidence_score: {
            type: Type.NUMBER,
            description: 'Calibrated prediction confidence percentage from 0 to 100.',
          },
          botanical_reasoning: {
            type: Type.STRING,
            description: 'Diagnostic botanical observations referencing leaf shape, apex, venation, and color.',
          },
          top_candidates: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                scientific_name: { type: Type.STRING },
                common_name: { type: Type.STRING },
                confidence: { type: Type.NUMBER },
                rationale: { type: Type.STRING },
              },
              required: ['scientific_name', 'common_name', 'confidence', 'rationale'],
            },
          },
        },
        required: [
          'is_valid_leaf',
          'predicted_scientific_name',
          'confidence_score',
          'botanical_reasoning',
          'top_candidates',
        ],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Empty response received from Gemini classification model.');
  }

  const parsed = JSON.parse(rawText) as GeminiClassificationOutput;
  return parsed;
}
