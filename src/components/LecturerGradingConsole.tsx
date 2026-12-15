import React, { useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw, FileDown, FileSpreadsheet } from 'lucide-react';
import { apiRequest, getAuthToken } from '../lib/api';
import { exportFieldReportPdf } from '../lib/pdfExport';
import type { FieldReport } from '../types';

export const LecturerGradingConsole: React.FC = () => {
  const [reports, setReports] = useState<FieldReport[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [selectedReport, setSelectedReport] = useState<FieldReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [grade, setGrade] = useState('');
  const [remarks, setRemarks] = useState('');

  const loadQueue = async (selectId?: number) => {
    setLoading(true);
    try {
      const qs = statusFilter !== 'All' ? `?status=${encodeURIComponent(statusFilter)}` : '';
      const data = await apiRequest<{ reports: FieldReport[] }>(`/api/reports${qs}`);
      setReports(data.reports);
      const targetId = selectId ?? selectedReport?.report_id ?? data.reports[0]?.report_id;
      if (targetId && data.reports.some((r) => r.report_id === targetId)) {
        const detail = await apiRequest<{ report: FieldReport }>(`/api/reports/${targetId}`);
        setSelectedReport(detail.report);
        setGrade(detail.report.grade || '');
        setRemarks(detail.report.lecturer_remarks || '');
      } else {
        setSelectedReport(null);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadQueue();
  }, [statusFilter]);

  const handleDecision = async (decision: 'approve' | 'revision') => {
    if (!selectedReport) return;
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const data = await apiRequest<{ report: FieldReport }>(`/api/reports/${selectedReport.report_id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          grade: grade.trim(),
          lecturer_remarks: remarks.trim(),
        }),
      });
      setSelectedReport(data.report);
      await loadQueue(data.report.report_id);
      setNotice(
        decision === 'approve'
          ? `Report #${data.report.report_id} approved with grade ${data.report.grade}.`
          : `Report #${data.report.report_id} returned to student with revision remarks.`
      );
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = async () => {
    if (!selectedReport) return;
    const token = getAuthToken();
    const res = await fetch(`/api/reports/${selectedReport.report_id}/export/csv`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `UMT_${selectedReport.course_code}_Report_${selectedReport.report_id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Lecturer Field Report Evaluation Console</h1>
          <p className="mt-1 text-sm text-slate-600">
            Audit submitted student transect plots, phenomic measurements, and biodiversity indices
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
          {['All', 'Submitted', 'Needs Revision', 'Approved'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                statusFilter === st ? 'bg-white text-teal-800 font-semibold shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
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
        {/* Left Queue */}
        <aside className="lg:col-span-4 rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-3">
            <h2 className="text-xs font-bold text-slate-800">Submission Queue ({reports.length})</h2>
          </div>
          {loading ? (
            <p className="p-4 text-xs text-slate-500">Loading submissions...</p>
          ) : reports.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500">
              No submitted student field reports in this queue.
            </p>
          ) : (
            <div className="divide-y divide-slate-200">
              {reports.map((rep) => (
                <button
                  key={rep.report_id}
                  type="button"
                  onClick={() => void loadQueue(rep.report_id)}
                  className={`w-full px-4 py-3 text-left transition-colors cursor-pointer ${
                    selectedReport?.report_id === rep.report_id ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-slate-900">
                      {rep.student_matric_no} · {rep.course_code}
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        rep.status === 'Approved'
                          ? 'text-teal-800'
                          : rep.status === 'Needs Revision'
                            ? 'text-amber-700'
                            : 'text-sky-700'
                      }`}
                    >
                      {rep.status}{rep.grade ? ` (${rep.grade})` : ''}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-800">{rep.student_name}</p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">{rep.study_site_name}</p>
                </button>
              ))}
            </div>
          )}
        </aside>

        {/* Right Audit & Grading Panel */}
        {selectedReport ? (
          <div className="lg:col-span-8 space-y-6">
            <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Report #{selectedReport.report_id} · {selectedReport.course_code} · Submitted {selectedReport.submitted_at?.slice(0, 16) || '-'}
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-slate-900">
                    {selectedReport.student_name} ({selectedReport.student_matric_no})
                  </h2>
                  <p className="text-sm text-slate-600">{selectedReport.study_site_name}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => exportFieldReportPdf(selectedReport)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    PDF
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    CSV
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-b border-slate-200 pb-4">
                <div>
                  <span className="text-[11px] text-slate-500">Shannon-Wiener (H′)</span>
                  <p className="font-mono text-lg font-bold tabular-nums text-slate-900">
                    {(selectedReport.shannon_index_h ?? 0).toFixed(4)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Simpson (D)</span>
                  <p className="font-mono text-lg font-bold tabular-nums text-slate-900">
                    {(selectedReport.simpson_index_d ?? 0).toFixed(4)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Pielou (J′)</span>
                  <p className="font-mono text-lg font-bold tabular-nums text-slate-900">
                    {(selectedReport.pielou_evenness_j ?? 0).toFixed(4)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Total Specimens</span>
                  <p className="font-mono text-lg font-bold tabular-nums text-teal-800">
                    {selectedReport.total_specimens ?? 0}
                  </p>
                </div>
              </div>

              {/* Specimen Phenomics Audit Table */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-slate-800">Transect Plots & Specimen Phenomics Audit</h3>
                {(selectedReport.plots || []).map((plot) => (
                  <div key={plot.plot_id} className="rounded-md border border-slate-200 overflow-hidden">
                    <div className="bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 border-b border-slate-200">
                      Transect {plot.transect_code} · Plot {plot.plot_number} · {plot.coastal_zonation}
                      {plot.substrate_notes ? ` — ${plot.substrate_notes}` : ''}
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="px-3 py-2 font-medium">Specimen</th>
                            <th className="px-3 py-2 font-medium">Predicted Species</th>
                            <th className="px-3 py-2 font-medium text-right">Conf.</th>
                            <th className="px-3 py-2 font-medium text-right">L × W (cm)</th>
                            <th className="px-3 py-2 font-medium text-right">GLCM Contrast</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {plot.specimens.map((s) => (
                            <tr key={s.scan_id}>
                              <td className="px-3 py-2">
                                <img
                                  src={s.segmented_image_path}
                                  alt={`Segmented scan ${s.scan_id}`}
                                  className="h-10 w-14 rounded border border-slate-200 object-cover bg-slate-900"
                                />
                              </td>
                              <td className="px-3 py-2">
                                <p className="font-semibold italic text-slate-900">{s.scientific_name}</p>
                                <p className="text-[11px] text-slate-500">Scan #{s.scan_id} · {s.common_name}</p>
                              </td>
                              <td
                                className={`px-3 py-2 text-right font-mono tabular-nums font-semibold ${
                                  s.is_low_confidence ? 'text-amber-700' : 'text-teal-800'
                                }`}
                              >
                                {s.confidence_score.toFixed(1)}%
                              </td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                                {s.metrics.blade_length_cm.toFixed(1)} × {s.metrics.blade_width_cm.toFixed(1)}
                              </td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                                {s.metrics.glcm_vein_texture.contrast.toFixed(3)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>

              {selectedReport.ecological_discussion && (
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5 text-xs">
                  <p className="font-semibold text-slate-900">Student Ecological Discussion</p>
                  <p className="mt-1 leading-relaxed text-slate-700">{selectedReport.ecological_discussion}</p>
                </div>
              )}

              {/* Lecturer Grading & Revision Form (FR-RPT-05) */}
              <div className="border-t border-slate-200 pt-5 space-y-4">
                <h3 className="text-sm font-bold text-slate-900">Academic Evaluation Decision</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Coursework Grade (Required for Approval)
                    </label>
                    <input
                      type="text"
                      value={grade}
                      onChange={(e) => setGrade(e.target.value)}
                      placeholder="e.g. A / 92%"
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Evaluation / Revision Remarks (Mandatory if returning for revision)
                    </label>
                    <input
                      type="text"
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="e.g. Please verify Plot 2 zonation notes before final approval."
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDecision('revision')}
                    className="inline-flex items-center gap-1.5 rounded-md border border-amber-400 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Return for Revision
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDecision('approve')}
                    className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve & Record Grade
                  </button>
                </div>
              </div>
            </section>
          </div>
        ) : (
          <div className="lg:col-span-8 rounded-lg border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Select a submitted student field report from the queue to inspect and grade.
          </div>
        )}
      </div>
    </div>
  );
};
