import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Upload,
  MapPin,
  AlertTriangle,
  BookmarkCheck,
  RefreshCw,
  CheckCircle2,
  SlidersHorizontal,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { extractLeafPhenomicsAndMask } from '../lib/leafVision';
import type { AuthUser, SpecimenScan } from '../types';

interface ScannerWorkspaceProps {
  user: AuthUser | null;
  onOpenAuth: () => void;
  scansHistory: SpecimenScan[];
  onScanSaved: () => void;
}

const SAMPLE_LEAVES = [
  {
    label: 'Rhizophora apiculata',
    sub: 'Seaward · Mucronate apex',
    path: '/src/assets/images/leaf_rhizophora_apiculata_1797255534981.jpg',
  },
  {
    label: 'Avicennia rumphiana',
    sub: 'Seaward · Obovate-elliptic',
    path: '/src/assets/images/leaf_avicennia_rumphiana_1797255533188.jpg',
  },
  {
    label: 'Bruguiera cylindrica',
    sub: 'Mid-Zone · Slender acute',
    path: '/src/assets/images/leaf_bruguiera_cylindrica_1797255533613.jpg',
  },
  {
    label: 'Ceriops zippeliana',
    sub: 'Mid-Zone · Rounded obovate',
    path: '/src/assets/images/leaf_ceriops_zippeliana_1797255533803.jpg',
  },
];

export const ScannerWorkspace: React.FC<ScannerWorkspaceProps> = ({
  user,
  onOpenAuth,
  scansHistory,
  onScanSaved,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [selectedFile, setSelectedFile] = useState<Blob | null>(null);
  const [originalPreviewUrl, setOriginalPreviewUrl] = useState<string | null>(null);
  const [segmentedPreviewUrl, setSegmentedPreviewUrl] = useState<string | null>(null);

  const [frameScaleCm, setFrameScaleCm] = useState<number>(18.0);
  const [latitude, setLatitude] = useState<string>('');
  const [longitude, setLongitude] = useState<string>('');
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [rootObservation, setRootObservation] = useState<string>('');

  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultScan, setResultScan] = useState<SpecimenScan | null>(null);
  const [isPersisted, setIsPersisted] = useState(false);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live camera API is unavailable in this browser. Use gallery image upload below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setCameraError('Camera permission was denied or no camera was detected. Please upload a leaf photo from device storage.');
      setCameraActive(false);
    }
  };

  const captureFromCamera = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 960;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (blob) {
          stopCamera();
          void runClassificationPipeline(blob);
        }
      },
      'image/jpeg',
      0.92
    );
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setError('Unsupported file format. Accepted formats are JPEG and PNG up to 10 MB.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image exceeds the 10 MB maximum file size limit.');
      return;
    }
    void runClassificationPipeline(file);
    e.target.value = '';
  };

  const handleLoadSample = async (samplePath: string) => {
    setError(null);
    try {
      const res = await fetch(samplePath);
      if (!res.ok) throw new Error('Could not load sample herbarium specimen.');
      const blob = await res.blob();
      await runClassificationPipeline(blob);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const requestGpsLocation = () => {
    setGpsStatus('Acquiring GPS coordinates...');
    if (!navigator.geolocation) {
      setGpsStatus('Browser geolocation unavailable; enter coordinates manually if needed.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setGpsStatus('WGS84 coordinates captured.');
      },
      () => {
        setGpsStatus('Location permission denied; optional manual entry remains available.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const runClassificationPipeline = async (blob: Blob) => {
    setProcessing(true);
    setError(null);
    setResultScan(null);
    setIsPersisted(false);
    setSelectedFile(blob);

    const origUrl = URL.createObjectURL(blob);
    setOriginalPreviewUrl(origUrl);
    setSegmentedPreviewUrl(null);

    try {
      // Step 1: Real CV leaf contour segmentation & 5-parameter foliar phenomics extraction
      const vision = await extractLeafPhenomicsAndMask(blob, frameScaleCm);
      setSegmentedPreviewUrl(vision.segmentedPreviewUrl);

      // Step 2: Send leaf + segmented mask + phenomic vector to Express -> Gemini Vision classifier
      const formData = new FormData();
      formData.append('leafImage', blob, 'specimen.jpg');
      formData.append('segmentedMask', vision.segmentedMaskBlob, 'mask.png');
      formData.append('phenomicMetrics', JSON.stringify(vision.metrics));
      if (latitude.trim()) formData.append('latitude', latitude.trim());
      if (longitude.trim()) formData.append('longitude', longitude.trim());
      if (rootObservation.trim()) formData.append('rootObservation', rootObservation.trim());
      formData.append('saveToHistory', user ? 'true' : 'false');

      const data = await apiRequest<{ scan: SpecimenScan; persisted: boolean }>('/api/scans/classify', {
        method: 'POST',
        body: formData,
      });

      setResultScan(data.scan);
      setIsPersisted(data.persisted);
      if (data.persisted) {
        onScanSaved();
      }
    } catch (err: any) {
      setError(err.message || 'Classification pipeline failed.');
    } finally {
      setProcessing(false);
    }
  };

  const handleSaveTransientScan = async () => {
    if (!resultScan) return;
    if (!user) {
      onOpenAuth();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const data = await apiRequest<{ scan: SpecimenScan }>('/api/scans/save', {
        method: 'POST',
        body: JSON.stringify({
          ...resultScan,
          latitude: latitude.trim() ? Number(latitude.trim()) : resultScan.latitude,
          longitude: longitude.trim() ? Number(longitude.trim()) : resultScan.longitude,
          root_observation: rootObservation.trim() || resultScan.root_observation,
        }),
      });
      setResultScan(data.scan);
      setIsPersisted(true);
      onScanSaved();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Above-the-fold Hero & Scanner Acquisition Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
          <div>
            <p className="text-xs font-medium text-teal-800">
              Setiu Wetlands & EcoCare Kertih · Coastal Field Taxonomy
            </p>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              AI Mangrove Leaf Classification & Foliar Phenomics
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 max-w-2xl">
              Capture a single mangrove leaf against a plain background or upload from device storage. The system segments the leaf contour, computes five quantitative phenomic traits, and predicts the species with confidence calibration.
            </p>
          </div>

          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={cameraActive ? captureFromCamera : startCamera}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer"
              >
                <Camera className="h-4 w-4" />
                {cameraActive ? 'Capture Leaf Frame' : 'Open Live Camera'}
              </button>

              {cameraActive && (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel Camera
                </button>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                Upload JPEG / PNG
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png"
                onChange={handleFileSelected}
                className="hidden"
              />
            </div>

            {cameraActive && (
              <div className="overflow-hidden rounded-md border border-slate-300 bg-slate-950">
                <video ref={videoRef} autoPlay playsInline muted className="w-full max-h-72 object-contain" />
              </div>
            )}

            {cameraError && (
              <div className="rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                {cameraError}
              </div>
            )}

            {/* Field Metadata & Calibration Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-slate-100 pt-4">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
                  Frame Height (cm)
                </label>
                <input
                  type="number"
                  min={5}
                  max={60}
                  step={0.5}
                  value={frameScaleCm}
                  onChange={(e) => setFrameScaleCm(Number(e.target.value) || 18)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs tabular-nums focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Root Morphology Note</label>
                <input
                  type="text"
                  value={rootObservation}
                  onChange={(e) => setRootObservation(e.target.value)}
                  placeholder="e.g. arching stilt roots"
                  className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">GPS Coordinates (Optional)</label>
                <div className="mt-1 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={latitude && longitude ? `${latitude}, ${longitude}` : ''}
                    readOnly
                    placeholder="Not tagged"
                    className="w-full rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-700"
                  />
                  <button
                    type="button"
                    onClick={requestGpsLocation}
                    title="Tag GPS coordinates"
                    className="inline-flex shrink-0 items-center justify-center rounded-md border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <MapPin className="h-4 w-4" />
                  </button>
                </div>
                {gpsStatus && <p className="mt-1 text-[11px] text-slate-500">{gpsStatus}</p>}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col justify-between rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="relative h-52 lg:h-full min-h-[210px] bg-slate-100">
            <img
              src="/src/assets/images/hero_setiu_mangrove_1797255534739.jpg"
              alt="Coastal mangrove boardwalk and Rhizophora stilt roots at Setiu Wetlands, Terengganu"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
            <div className="absolute bottom-4 left-4 right-4 text-white">
              <p className="text-xs font-medium text-teal-200">Herbarium Quick-Test Samples</p>
              <p className="mt-0.5 text-xs text-slate-200">
                Select a calibrated Terengganu specimen below to test segmentation and AI classification:
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 border-t border-slate-200 bg-slate-50 p-3">
            {SAMPLE_LEAVES.map((sample) => (
              <button
                key={sample.label}
                type="button"
                disabled={processing}
                onClick={() => handleLoadSample(sample.path)}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-2 text-left transition-colors hover:border-teal-600 hover:bg-teal-50/40 disabled:opacity-50 cursor-pointer"
              >
                <p className="truncate text-xs font-semibold italic text-slate-900">{sample.label}</p>
                <p className="truncate text-[11px] text-slate-500">{sample.sub}</p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          <p className="font-semibold">Classification Notice</p>
          <p className="mt-0.5 text-xs">{error}</p>
        </div>
      )}

      {processing && (
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-3 text-sm font-medium text-slate-800">
            <RefreshCw className="h-4 w-4 animate-spin text-teal-700" />
            Segmenting leaf contour, computing HSV & GLCM phenomic vectors, and querying species taxonomy...
          </div>
        </div>
      )}

      {/* Classification & Foliar Phenomics Results Panel */}
      {(originalPreviewUrl || resultScan) && !processing && (
        <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Specimen Analysis Result {resultScan?.scan_id ? `· Scan #${resultScan.scan_id}` : '· Transient Session'}
              </p>
              {resultScan ? (
                <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h2 className="text-xl sm:text-2xl font-bold italic text-slate-900">
                    {resultScan.scientific_name}
                  </h2>
                  <span className="text-sm font-medium text-slate-600">
                    {resultScan.common_name} · {resultScan.coastal_zonation}
                  </span>
                </div>
              ) : (
                <h2 className="mt-1 text-lg font-semibold text-slate-900">Specimen Preview</h2>
              )}
            </div>

            {resultScan && (
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <span className="block text-[11px] font-medium text-slate-500">Confidence</span>
                  <span
                    className={`font-mono text-2xl font-bold tabular-nums ${
                      resultScan.is_low_confidence ? 'text-amber-700' : 'text-teal-800'
                    }`}
                  >
                    {resultScan.confidence_score.toFixed(1)}%
                  </span>
                </div>

                {!isPersisted ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveTransientScan}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                  >
                    <BookmarkCheck className="h-4 w-4" />
                    {user ? (saving ? 'Saving...' : 'Save to Scan History') : 'Sign In to Save'}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800">
                    <CheckCircle2 className="h-4 w-4" />
                    Saved to History
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Low-Confidence (< 60%) Advisory Notice (FR-CLF-04) */}
          {resultScan && resultScan.is_low_confidence === 1 && (
            <div className="rounded-md border border-amber-300 bg-amber-50 p-4">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-5 w-5 shrink-0 text-amber-700 mt-0.5" />
                <div className="space-y-2 text-xs text-amber-950">
                  <p className="font-semibold">
                    Low-Confidence Advisory (&lt; 60%): Verify morphological traits manually or recapture against a plain background.
                  </p>
                  {resultScan.top_candidates && resultScan.top_candidates.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                      {resultScan.top_candidates.slice(0, 3).map((cand, i) => (
                        <div key={i} className="rounded border border-amber-200 bg-white p-2.5">
                          <p className="font-semibold italic text-slate-900">
                            {i + 1}. {cand.scientific_name}
                          </p>
                          <p className="font-mono text-[11px] text-amber-800 tabular-nums">
                            {Number(cand.confidence).toFixed(1)}% · {cand.common_name}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-600">{cand.rationale}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Side-by-side Image + Segmented Contour Mask & 5-Parameter Foliar Phenomics */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 grid grid-cols-2 gap-3">
              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-700">Original Specimen</p>
                <div className="aspect-[4/3] overflow-hidden rounded-md border border-slate-200 bg-slate-100">
                  {originalPreviewUrl && (
                    <img
                      src={originalPreviewUrl}
                      alt="Uploaded mangrove leaf specimen"
                      className="h-full w-full object-contain"
                    />
                  )}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-700">Contour & PCA Mask</p>
                <div className="aspect-[4/3] overflow-hidden rounded-md border border-slate-200 bg-slate-900">
                  {segmentedPreviewUrl && (
                    <img
                      src={segmentedPreviewUrl}
                      alt="Segmented mangrove leaf contour with major and minor measurement axes"
                      className="h-full w-full object-contain"
                    />
                  )}
                </div>
              </div>
              {resultScan?.ai_notes && (
                <div className="col-span-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">Diagnostic Observation: </span>
                  {resultScan.ai_notes}
                </div>
              )}
            </div>

            {resultScan && (
              <div className="lg:col-span-7 overflow-x-auto">
                <p className="mb-2 text-xs font-semibold text-slate-700">
                  Five-Parameter Quantitative Foliar Phenomics Vector
                </p>
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="px-3 py-2 font-semibold">Phenomic Parameter</th>
                      <th className="px-3 py-2 font-semibold text-right">Extracted Value</th>
                      <th className="px-3 py-2 font-semibold">Analytical Method</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="px-3 py-2.5 font-medium text-slate-900">Maximum Blade Length</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {resultScan.metrics.blade_length_cm.toFixed(2)} cm
                      </td>
                      <td className="px-3 py-2.5 text-slate-500">PCA major-axis contour span</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2.5 font-medium text-slate-900">Maximum Blade Width</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {resultScan.metrics.blade_width_cm.toFixed(2)} cm
                      </td>
                      <td className="px-3 py-2.5 text-slate-500">PCA minor-axis perpendicular span</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2.5 font-medium text-slate-900">Foliar Aspect Ratio (L/W)</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {resultScan.metrics.aspect_ratio.toFixed(3)}
                      </td>
                      <td className="px-3 py-2.5 text-slate-500">Blade elongation index</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2.5 font-medium text-slate-900">HSV Color Profile (H · S · V)</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900">
                        {resultScan.metrics.hsv_color_profile.hue_mean}° · {resultScan.metrics.hsv_color_profile.sat_mean}% · {resultScan.metrics.hsv_color_profile.val_mean}%
                      </td>
                      <td className="px-3 py-2.5 text-slate-500">
                        StdDev: ±{resultScan.metrics.hsv_color_profile.hue_std}° / ±{resultScan.metrics.hsv_color_profile.sat_std}%
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2.5 font-medium text-slate-900">GLCM Vein Texture</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900">
                        C={resultScan.metrics.glcm_vein_texture.contrast.toFixed(3)} · H={resultScan.metrics.glcm_vein_texture.homogeneity.toFixed(3)}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] tabular-nums text-slate-500">
                        E={resultScan.metrics.glcm_vein_texture.energy.toFixed(3)} · Corr={resultScan.metrics.glcm_vein_texture.correlation.toFixed(3)}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {resultScan.top_candidates && resultScan.top_candidates.length > 0 && (
                  <div className="mt-4">
                    <p className="mb-1.5 text-xs font-semibold text-slate-700">Top Candidate Taxonomic Matches</p>
                    <div className="divide-y divide-slate-200 rounded-md border border-slate-200">
                      {resultScan.top_candidates.slice(0, 3).map((c, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-4 px-3 py-2 text-xs">
                          <div>
                            <span className="font-semibold italic text-slate-900">{c.scientific_name}</span>
                            <span className="text-slate-500"> · {c.common_name}</span>
                          </div>
                          <span className="font-mono font-semibold tabular-nums text-slate-800">
                            {Number(c.confidence).toFixed(1)}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Authenticated Scan History (FR-CLF-05) */}
      {user && (
        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Saved Specimen Scan History</h2>
              <p className="text-xs text-slate-500">
                Verified scans available for transect plot assignment in Field Reports
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-slate-600">
              {scansHistory.length} records
            </span>
          </div>

          {scansHistory.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No saved scans yet. Classify a mangrove leaf specimen above to record your first scan.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600">
                    <th className="py-2 pr-3 font-semibold">Scan ID</th>
                    <th className="py-2 pr-3 font-semibold">Predicted Species</th>
                    <th className="py-2 pr-3 font-semibold text-right">Confidence</th>
                    <th className="py-2 pr-3 font-semibold text-right">Length × Width</th>
                    <th className="py-2 pr-3 font-semibold text-right">GLCM Contrast</th>
                    <th className="py-2 font-semibold text-right">Captured At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scansHistory.map((scan) => (
                    <tr key={scan.scan_id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-700">#{scan.scan_id}</td>
                      <td className="py-2.5 pr-3">
                        <span className="font-semibold italic text-slate-900">{scan.scientific_name}</span>
                        <span className="text-slate-500"> · {scan.common_name}</span>
                      </td>
                      <td
                        className={`py-2.5 pr-3 text-right font-mono tabular-nums font-semibold ${
                          scan.is_low_confidence ? 'text-amber-700' : 'text-teal-800'
                        }`}
                      >
                        {scan.confidence_score.toFixed(1)}%
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-700">
                        {scan.metrics.blade_length_cm.toFixed(1)} × {scan.metrics.blade_width_cm.toFixed(1)} cm
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-700">
                        {scan.metrics.glcm_vein_texture.contrast.toFixed(3)}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-slate-500">
                        {scan.scanned_at.slice(0, 16).replace('T', ' ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
