import type { PhenomicMetrics } from '../types';

export interface LeafVisionOutput {
  metrics: PhenomicMetrics;
  segmentedMaskBlob: Blob;
  segmentedPreviewUrl: string;
  foregroundCoveragePct: number;
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : (d / max) * 100;
  const v = max * 100;
  return [h, s, v];
}

export async function extractLeafPhenomicsAndMask(
  fileOrBlob: Blob,
  frameHeightCm = 18.0
): Promise<LeafVisionOutput> {
  const bitmap = await createImageBitmap(fileOrBlob);
  const maxDim = 420;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(64, Math.round(bitmap.width * scale));
  const h = Math.max(64, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize image processing canvas.');
  }
  ctx.drawImage(bitmap, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  // Estimate background color from outer 6px frame border
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  let bgCount = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (x < 6 || x >= w - 6 || y < 6 || y >= h - 6) {
        const idx = (y * w + x) * 4;
        bgR += data[idx];
        bgG += data[idx + 1];
        bgB += data[idx + 2];
        bgCount++;
      }
    }
  }
  bgR /= Math.max(1, bgCount);
  bgG /= Math.max(1, bgCount);
  bgB /= Math.max(1, bgCount);

  // Foreground segmentation using color distance from border + Excess Green (ExG)
  const mask = new Uint8Array(w * h);
  const gray = new Uint8Array(w * h);
  let fgCount = 0;

  for (let i = 0; i < w * h; i++) {
    const idx = i * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    gray[i] = lum;

    const dist = Math.sqrt((r - bgR) ** 2 + (g - bgG) ** 2 + (b - bgB) ** 2);
    const exG = 2 * g - r - b;
    if (dist > 34 || (exG > 18 && dist > 18)) {
      mask[i] = 1;
      fgCount++;
    }
  }

  // Simple 3x3 morphological majority filter to remove background speckles
  const cleanMask = new Uint8Array(w * h);
  let cleanCount = 0;
  const fgXs: number[] = [];
  const fgYs: number[] = [];

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      let neighbors = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          neighbors += mask[(y + dy) * w + (x + dx)];
        }
      }
      if (neighbors >= 5) {
        cleanMask[y * w + x] = 1;
        cleanCount++;
        fgXs.push(x);
        fgYs.push(y);
      }
    }
  }

  const coveragePct = (cleanCount / (w * h)) * 100;
  if (coveragePct < 2.0 || coveragePct > 93.0) {
    throw new Error(
      coveragePct < 2.0
        ? 'Leaf contour segmentation failed: no distinct leaf foreground detected. Capture a single leaf against a plain contrasting background.'
        : 'Leaf contour segmentation failed: foreground fills entire frame without clear margins. Pull camera back slightly against a plain background.'
    );
  }

  // Compute PCA major & minor axes on segmented foreground coordinates
  let meanX = 0;
  let meanY = 0;
  for (let i = 0; i < cleanCount; i++) {
    meanX += fgXs[i];
    meanY += fgYs[i];
  }
  meanX /= cleanCount;
  meanY /= cleanCount;

  let cxx = 0;
  let cyy = 0;
  let cxy = 0;
  for (let i = 0; i < cleanCount; i++) {
    const dx = fgXs[i] - meanX;
    const dy = fgYs[i] - meanY;
    cxx += dx * dx;
    cyy += dy * dy;
    cxy += dx * dy;
  }
  cxx /= cleanCount;
  cyy /= cleanCount;
  cxy /= cleanCount;

  const theta = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);

  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;

  for (let i = 0; i < cleanCount; i++) {
    const dx = fgXs[i] - meanX;
    const dy = fgYs[i] - meanY;
    const u = dx * cosT + dy * sinT;
    const v = -dx * sinT + dy * cosT;
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }

  const pxMajor = Math.max(maxU - minU, maxV - minV);
  const pxMinor = Math.min(maxU - minU, maxV - minV);
  const cmPerPixel = frameHeightCm / h;
  const bladeLengthCm = Number(Math.max(1.0, pxMajor * cmPerPixel).toFixed(2));
  const bladeWidthCm = Number(Math.max(0.5, pxMinor * cmPerPixel).toFixed(2));
  const aspectRatio = Number((bladeLengthCm / Math.max(0.1, bladeWidthCm)).toFixed(3));

  // HSV statistics over segmented leaf pixels
  let hSum = 0;
  let sSum = 0;
  let vSum = 0;
  const hVals: number[] = [];
  const sVals: number[] = [];
  const vVals: number[] = [];

  for (let i = 0; i < w * h; i++) {
    if (cleanMask[i] === 1) {
      const idx = i * 4;
      const [hv, sv, vv] = rgbToHsv(data[idx], data[idx + 1], data[idx + 2]);
      hSum += hv;
      sSum += sv;
      vSum += vv;
      hVals.push(hv);
      sVals.push(sv);
      vVals.push(vv);
    }
  }

  const hMean = hSum / cleanCount;
  const sMean = sSum / cleanCount;
  const vMean = vSum / cleanCount;

  let hVar = 0;
  let sVar = 0;
  let vVar = 0;
  for (let i = 0; i < cleanCount; i++) {
    hVar += (hVals[i] - hMean) ** 2;
    sVar += (sVals[i] - sMean) ** 2;
    vVar += (vVals[i] - vMean) ** 2;
  }

  // 16-level quantized GLCM texture features (d=1 horizontal & vertical averaged)
  const LEVELS = 16;
  const glcm = new Float64Array(LEVELS * LEVELS);
  let pairCount = 0;

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const pos = y * w + x;
      if (cleanMask[pos] !== 1) continue;
      const q1 = Math.min(LEVELS - 1, Math.floor((gray[pos] / 256) * LEVELS));

      const right = pos + 1;
      if (cleanMask[right] === 1) {
        const q2 = Math.min(LEVELS - 1, Math.floor((gray[right] / 256) * LEVELS));
        glcm[q1 * LEVELS + q2] += 1;
        glcm[q2 * LEVELS + q1] += 1;
        pairCount += 2;
      }

      const down = pos + w;
      if (cleanMask[down] === 1) {
        const q3 = Math.min(LEVELS - 1, Math.floor((gray[down] / 256) * LEVELS));
        glcm[q1 * LEVELS + q3] += 1;
        glcm[q3 * LEVELS + q1] += 1;
        pairCount += 2;
      }
    }
  }

  let contrast = 0;
  let homogeneity = 0;
  let energy = 0;
  let muI = 0;
  let muJ = 0;

  if (pairCount > 0) {
    for (let i = 0; i < LEVELS; i++) {
      for (let j = 0; j < LEVELS; j++) {
        const p = glcm[i * LEVELS + j] / pairCount;
        if (p > 0) {
          contrast += (i - j) ** 2 * p;
          homogeneity += p / (1 + Math.abs(i - j));
          energy += p * p;
          muI += i * p;
          muJ += j * p;
        }
      }
    }
  }

  let sigI = 0;
  let sigJ = 0;
  if (pairCount > 0) {
    for (let i = 0; i < LEVELS; i++) {
      for (let j = 0; j < LEVELS; j++) {
        const p = glcm[i * LEVELS + j] / pairCount;
        if (p > 0) {
          sigI += (i - muI) ** 2 * p;
          sigJ += (j - muJ) ** 2 * p;
        }
      }
    }
  }

  let correlation = 0;
  const denom = Math.sqrt(sigI * sigJ);
  if (pairCount > 0 && denom > 1e-6) {
    for (let i = 0; i < LEVELS; i++) {
      for (let j = 0; j < LEVELS; j++) {
        const p = glcm[i * LEVELS + j] / pairCount;
        if (p > 0) {
          correlation += ((i - muI) * (j - muJ) * p) / denom;
        }
      }
    }
  }

  // Render segmented contour & PCA morphometric overlay image
  const overlayCanvas = document.createElement('canvas');
  overlayCanvas.width = w;
  overlayCanvas.height = h;
  const oCtx = overlayCanvas.getContext('2d')!;
  oCtx.drawImage(bitmap, 0, 0, w, h);
  const oData = oCtx.getImageData(0, 0, w, h);

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const pos = y * w + x;
      const idx = pos * 4;
      if (cleanMask[pos] === 0) {
        // Dim background subtly to emphasize segmented leaf mask
        oData.data[idx] = Math.round(oData.data[idx] * 0.25);
        oData.data[idx + 1] = Math.round(oData.data[idx + 1] * 0.28);
        oData.data[idx + 2] = Math.round(oData.data[idx + 2] * 0.32);
      } else {
        const isEdge =
          cleanMask[pos - 1] === 0 ||
          cleanMask[pos + 1] === 0 ||
          cleanMask[pos - w] === 0 ||
          cleanMask[pos + w] === 0;
        if (isEdge) {
          oData.data[idx] = 20;
          oData.data[idx + 1] = 184;
          oData.data[idx + 2] = 166; // Teal-500 contour outline
        }
      }
    }
  }
  oCtx.putImageData(oData, 0, 0);

  // Draw major & minor measurement axes
  const uIsMajor = maxU - minU >= maxV - minV;
  oCtx.lineWidth = 1.75;
  oCtx.setLineDash([4, 3]);

  // Major axis (cyan/teal)
  oCtx.strokeStyle = '#2dd4bf';
  oCtx.beginPath();
  if (uIsMajor) {
    oCtx.moveTo(meanX + minU * cosT, meanY + minU * sinT);
    oCtx.lineTo(meanX + maxU * cosT, meanY + maxU * sinT);
  } else {
    oCtx.moveTo(meanX - minV * sinT, meanY + minV * cosT);
    oCtx.lineTo(meanX - maxV * sinT, meanY + maxV * cosT);
  }
  oCtx.stroke();

  // Minor axis (amber)
  oCtx.strokeStyle = '#fbbf24';
  oCtx.beginPath();
  if (uIsMajor) {
    oCtx.moveTo(meanX - minV * sinT, meanY + minV * cosT);
    oCtx.lineTo(meanX - maxV * sinT, meanY + maxV * cosT);
  } else {
    oCtx.moveTo(meanX + minU * cosT, meanY + minU * sinT);
    oCtx.lineTo(meanX + maxU * cosT, meanY + maxU * sinT);
  }
  oCtx.stroke();

  const segmentedMaskBlob = await new Promise<Blob>((resolve, reject) => {
    overlayCanvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to generate segmented mask image.'));
    }, 'image/png');
  });

  const segmentedPreviewUrl = URL.createObjectURL(segmentedMaskBlob);

  return {
    metrics: {
      blade_length_cm: bladeLengthCm,
      blade_width_cm: bladeWidthCm,
      aspect_ratio: aspectRatio,
      hsv_color_profile: {
        hue_mean: Number(hMean.toFixed(1)),
        hue_std: Number(Math.sqrt(hVar / cleanCount).toFixed(1)),
        sat_mean: Number(sMean.toFixed(1)),
        sat_std: Number(Math.sqrt(sVar / cleanCount).toFixed(1)),
        val_mean: Number(vMean.toFixed(1)),
        val_std: Number(Math.sqrt(vVar / cleanCount).toFixed(1)),
      },
      glcm_vein_texture: {
        contrast: Number(contrast.toFixed(4)),
        homogeneity: Number(homogeneity.toFixed(4)),
        energy: Number(energy.toFixed(4)),
        correlation: Number(correlation.toFixed(4)),
      },
    },
    segmentedMaskBlob,
    segmentedPreviewUrl,
    foregroundCoveragePct: Number(coveragePct.toFixed(1)),
  };
}
