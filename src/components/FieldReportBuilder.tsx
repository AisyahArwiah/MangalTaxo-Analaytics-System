import React, { useEffect, useState } from 'react';
import { Plus, FileDown, FileSpreadsheet, Send, Save, Trash2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { apiRequest, getAuthToken } from '../lib/api';
import { exportFieldReportPdf } from '../lib/pdfExport';
import type { CoastalZonation, FieldReport, SpecimenScan } from '../types';

interface FieldReportBuilderProps {
  scansHistory: SpecimenScan[];
}

interface EditablePlot {
  transect_code: string;
  plot_number: number;
  coastal_zonation: CoastalZonation;
  substrate_notes: string;
  scanIds: number[];
}

export const FieldReportBuilder: React.FC<FieldReportBuilderProps> = ({ scansHistory }) => {
  const [reports, setReports] = useState<FieldReport[]>([]);
  const [selectedReport, setSelectedReport] = useState<FieldReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Editable form state
  const [courseCode, setCourseCode] = useState('MMB3243');
  const [studySite, setStudySite] = useState('Setiu Wetlands, Terengganu');
  const [discussion, setDiscussion] = useState('');
  const [plots, setPlots] = useState<EditablePlot[]>([
    { transect_code: 'T1', plot_number: 1, coastal_zonation: 'Seaward', substrate_notes: 'Soft intertidal mud', scanIds: [] },
  ]);

  const loadReports = async (selectId?: number) => {
    setLoading(true);
    try {
      const data = await apiRequest<{ reports: FieldReport[] }>('/api/reports');
      setReports(data.reports);
      const targetId = selectId ?? selectedReport?.report_id ?? data.reports[0]?.report_id;
      if (targetId) {
        const detail = await apiRequest<{ report: FieldReport }>(`/api/reports/${targetId}`);
        hydrateEditor(detail.report);
      } else {
        setSelectedReport(null);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const hydrateEditor = (rep: FieldReport) => {
    setSelectedReport(rep);
    setCourseCode(rep.course_code);
    setStudySite(rep.study_site_name);
    setDiscussion(rep.ecological_discussion || '');
    setPlots(
      (rep.plots && rep.plots.length > 0
        ? rep.plots
        : [{ plot_id: 0, report_id: rep.report_id, transect_code: 'T1', plot_number: 1, coastal_zonation: 'Seaward' as CoastalZonation, substrate_notes: '', specimens: [] }]
      ).map((p) => ({
        transect_code: p.transect_code,
        plot_number: p.plot_number,
        coastal_zonation: p.coastal_zonation,
        substrate_notes: p.substrate_notes || '',
        scanIds: p.specimens.map((s) => s.scan_id),
      }))
    );
  };

  useEffect(() => {
    void loadReports();
  }, []);

  const handleCreateNewReport = async () => {
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const data = await apiRequest<{ report: FieldReport }>('/api/reports', {
        method: 'POST',
        body: JSON.stringify({
          course_code: 'MMB3243',
          study_site_name: 'Setiu Wetlands, Terengganu',
          ecological_discussion: '',
          plots: [
            { transect_code: 'T1', plot_number: 1, coastal_zonation: 'Seaward', substrate_notes: 'Soft mud, stilt roots', scanIds: [] },
          ],
        }),
      });
      await loadReports(data.report.report_id);
      setNotice(`Created draft Field Report #${data.report.report_id}.`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveChanges = async (): Promise<FieldReport | null> => {
    if (!selectedReport) return null;
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const data = await apiRequest<{ report: FieldReport }>(`/api/reports/${selectedReport.report_id}`, {
        method: 'PUT',
        body: JSON.stringify({
          course_code: courseCode,
          study_site_name: studySite,
          ecological_discussion: discussion,
          plots,
        }),
      });
      hydrateEditor(data.report);
      await loadReports(data.report.report_id);
      setNotice('Field report saved and biodiversity indices recalculated.');
      return data.report;
    } catch (err: any) {
      setError(err.message);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitForGrading = async () => {
    if (!selectedReport) return;
    const saved = await handleSaveChanges();
    if (!saved) return;
    setSaving(true);
    setError(null);
    try {
      const data = await apiRequest<{ report: FieldReport }>(`/api/reports/${selectedReport.report_id}/submit`, {
        method: 'POST',
      });
      hydrateEditor(data.report);
      await loadReports(data.report.report_id);
      setNotice('Field report submitted to FSSM Lecturer evaluation queue.');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = async () => {
    if (!selectedReport) return;
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/reports/${selectedReport.report_id}/export/csv`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('CSV export failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `UMT_${selectedReport.course_code}_Report_${selectedReport.report_id}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const addPlot = () => {
    setPlots((prev) => [
      ...prev,
      {
        transect_code: 'T1',
        plot_number: prev.length + 1,
        coastal_zonation: 'Mid-Zone',
        substrate_notes: '',
        scanIds: [],
      },
    ]);
  };

  const toggleScanInPlot = (plotIdx: number, scanId: number) => {
    setPlots((prev) =>
      prev.map((p, idx) => {
        if (idx !== plotIdx) return p;
        const exists = p.scanIds.includes(scanId);
        return {
          ...p,
          scanIds: exists ? p.scanIds.filter((id) => id !== scanId) : [...p.scanIds, scanId],
        };
      })
    );
  };

  const isLocked = selectedReport?.status === 'Approved';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Transect Plot Field Report Builder</h1>
          <p className="mt-1 text-sm text-slate-600">
            Assign verified specimen scans to 5 m × 5 m transect plots, compute biodiversity indices, and submit for grading
          </p>
        </div>

        <button
          type="button"
          onClick={handleCreateNewReport}
          disabled={saving}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Field Report
        </button>
      </div>

      {error && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-medium text-teal-900">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Student Reports List */}
        <aside className="lg:col-span-4 rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-3">
            <h2 className="text-xs font-bold text-slate-800">My Coursework Field Reports</h2>
          </div>
          {loading ? (
            <p className="p-4 text-xs text-slate-500">Loading reports...</p>
          ) : reports.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-xs text-slate-500">No field reports created yet.</p>
              <button
                type="button"
                onClick={handleCreateNewReport}
                className="mt-3 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Create First Report
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {reports.map((rep) => {
                const isSelected = selectedReport?.report_id === rep.report_id;
                return (
                  <button
                    key={rep.report_id}
                    type="button"
                    onClick={() => void loadReports(rep.report_id)}
                    className={`w-full px-4 py-3 text-left transition-colors cursor-pointer ${
                      isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-900">
                        #{rep.report_id} · {rep.course_code}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          rep.status === 'Approved'
                            ? 'text-teal-800'
                            : rep.status === 'Needs Revision'
                              ? 'text-amber-700'
                              : rep.status === 'Submitted'
                                ? 'text-sky-700'
                                : 'text-slate-500'
                        }`}
                      >
                        {rep.status}{rep.grade ? ` (${rep.grade})` : ''}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-medium text-slate-700">{rep.study_site_name}</p>
                    <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                      H′={(rep.shannon_index_h ?? 0).toFixed(3)} · {rep.total_specimens ?? 0} scans
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Right column: Report Editor & Ecological Indices */}
        {selectedReport ? (
          <div className="lg:col-span-8 space-y-6">
            {selectedReport.status === 'Needs Revision' && selectedReport.lecturer_remarks && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
                  <div>
                    <p className="font-semibold">Lecturer Revision Remarks</p>
                    <p className="mt-1">{selectedReport.lecturer_remarks}</p>
                  </div>
                </div>
              </div>
            )}

            {selectedReport.status === 'Approved' && (
              <div className="rounded-lg border border-teal-300 bg-teal-50 p-4 text-xs text-teal-950">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700 mt-0.5" />
                  <div>
                    <p className="font-semibold">Approved · Final Coursework Grade: {selectedReport.grade}</p>
                    {selectedReport.lecturer_remarks && <p className="mt-1">{selectedReport.lecturer_remarks}</p>}
                  </div>
                </div>
              </div>
            )}

            {/* Metadata & Biodiversity Summary */}
            <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Course Code</label>
                  <input
                    type="text"
                    disabled={isLocked}
                    value={courseCode}
                    onChange={(e) => setCourseCode(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Sampling Study Site *</label>
                  <input
                    type="text"
                    disabled={isLocked}
                    value={studySite}
                    onChange={(e) => setStudySite(e.target.value)}
                    placeholder="e.g. Setiu Wetlands / EcoCare Kertih"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </div>
              </div>

              {/* Biodiversity Indices Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-y border-slate-200 py-4">
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Shannon-Wiener (H′)</p>
                  <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
                    {(selectedReport.shannon_index_h ?? 0).toFixed(4)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Simpson Diversity (D)</p>
                  <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
                    {(selectedReport.simpson_index_d ?? 0).toFixed(4)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Pielou Evenness (J′)</p>
                  <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
                    {(selectedReport.pielou_evenness_j ?? 0).toFixed(4)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Assigned Scans</p>
                  <p className="mt-1 font-mono text-xl font-bold tabular-nums text-teal-800">
                    {selectedReport.total_specimens ?? 0}
                  </p>
                </div>
              </div>

              {/* Relative Species Abundance */}
              {selectedReport.abundance_summary && selectedReport.abundance_summary.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold text-slate-800">Relative Species Abundance</h3>
                  <div className="mt-2 space-y-2">
                    {selectedReport.abundance_summary.map((ab) => (
                      <div key={ab.species_id} className="space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="italic font-medium text-slate-800">
                            {ab.scientific_name} <span className="not-italic text-slate-500">({ab.common_name})</span>
                          </span>
                          <span className="font-mono tabular-nums text-slate-700">
                            {ab.count} · {ab.relative_abundance_pct.toFixed(1)}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full bg-teal-700"
                            style={{ width: `${Math.min(100, ab.relative_abundance_pct)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Transect Plots & Scan Assignment */}
            <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Transect Plots (5 m × 5 m Quadrats)</h3>
                  <p className="text-xs text-slate-500">
                    Assign verified scans from your Scan History to compute plot-level and report-level ecology
                  </p>
                </div>
                {!isLocked && (
                  <button
                    type="button"
                    onClick={addPlot}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Plot
                  </button>
                )}
              </div>

              <div className="space-y-4">
                {plots.map((plot, pIdx) => (
                  <div key={pIdx} className="rounded-md border border-slate-200 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-slate-800">
                        Plot #{pIdx + 1}
                      </span>
                      {!isLocked && plots.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setPlots((prev) => prev.filter((_, i) => i !== pIdx))}
                          className="inline-flex items-center gap-1 text-xs text-rose-700 hover:underline cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove Plot
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600">Transect ID</label>
                        <input
                          type="text"
                          disabled={isLocked}
                          value={plot.transect_code}
                          onChange={(e) =>
                            setPlots((prev) =>
                              prev.map((item, i) => (i === pIdx ? { ...item, transect_code: e.target.value } : item))
                            )
                          }
                          className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono text-xs uppercase"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600">Plot Number</label>
                        <input
                          type="number"
                          min={1}
                          disabled={isLocked}
                          value={plot.plot_number}
                          onChange={(e) =>
                            setPlots((prev) =>
                              prev.map((item, i) =>
                                i === pIdx ? { ...item, plot_number: Math.max(1, Number(e.target.value)) } : item
                              )
                            )
                          }
                          className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600">Coastal Zonation</label>
                        <select
                          disabled={isLocked}
                          value={plot.coastal_zonation}
                          onChange={(e) =>
                            setPlots((prev) =>
                              prev.map((item, i) =>
                                i === pIdx ? { ...item, coastal_zonation: e.target.value as CoastalZonation } : item
                              )
                            )
                          }
                          className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                        >
                          <option value="Seaward">Seaward</option>
                          <option value="Mid-Zone">Mid-Zone</option>
                          <option value="Landward">Landward</option>
                          <option value="Estuarine">Estuarine</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600">Substrate & Root Observations</label>
                      <input
                        type="text"
                        disabled={isLocked}
                        value={plot.substrate_notes}
                        onChange={(e) =>
                          setPlots((prev) =>
                            prev.map((item, i) => (i === pIdx ? { ...item, substrate_notes: e.target.value } : item))
                          )
                        }
                        placeholder="e.g. soft anoxic mud, dense Rhizophora prop roots"
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>

                    <div>
                      <p className="mb-1.5 text-[11px] font-semibold text-slate-600">
                        Assign Verified Specimen Scans ({plot.scanIds.length} selected)
                      </p>
                      {scansHistory.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          No saved scans in your history yet. Scan a mangrove leaf in the AI Scanner first.
                        </p>
                      ) : (
                        <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 rounded border border-slate-200">
                          {scansHistory.map((scan) => {
                            const checked = plot.scanIds.includes(scan.scan_id);
                            return (
                              <label
                                key={scan.scan_id}
                                className="flex items-center justify-between gap-3 px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
                              >
                                <span className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    disabled={isLocked}
                                    checked={checked}
                                    onChange={() => toggleScanInPlot(pIdx, scan.scan_id)}
                                    className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                                  />
                                  <span className="font-mono text-slate-500">#{scan.scan_id}</span>
                                  <span className="font-semibold italic text-slate-900">{scan.scientific_name}</span>
                                </span>
                                <span className="font-mono tabular-nums text-slate-600">
                                  {scan.confidence_score.toFixed(1)}% · {scan.metrics.blade_length_cm}×{scan.metrics.blade_width_cm}cm
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Ecological Discussion & Zonation Notes</label>
                <textarea
                  rows={3}
                  disabled={isLocked}
                  value={discussion}
                  onChange={(e) => setDiscussion(e.target.value)}
                  placeholder="Summarize species zonation transitions, substrate salinity observations, and dominant mangrove genera..."
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </div>

              {/* Actions Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => exportFieldReportPdf(selectedReport)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    Export PDF
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    Export CSV
                  </button>
                </div>

                {!isLocked && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveChanges()}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save Draft
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSubmitForGrading}
                      className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Submit for Grading
                    </button>
                  </div>
                )}
              </div>
            </section>
          </div>
        ) : (
          <div className="lg:col-span-8 rounded-lg border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Select an existing field report or click "New Field Report" to compile your transect plots.
          </div>
        )}
      </div>
    </div>
  );
};
