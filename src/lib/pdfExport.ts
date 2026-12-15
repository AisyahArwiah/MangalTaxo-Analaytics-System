import { jsPDF } from 'jspdf';
import type { FieldReport } from '../types';

export function exportFieldReportPdf(report: FieldReport): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 18;

  const ensureSpace = (needed: number) => {
    if (y + needed > 276) {
      doc.addPage();
      y = 18;
    }
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 118, 110);
  doc.text('UNIVERSITI MALAYSIA TERENGGANU (UMT)', 14, y);
  y += 6;
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('UMT MangalTaxo Analytics — Coastal Mangrove Fieldwork Report', 14, y);
  y += 4;
  doc.setDrawColor(203, 213, 225);
  doc.line(14, y, pageWidth - 14, y);
  y += 7;

  // Coursework Metadata
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const metaLeft = [
    `Report ID: #${report.report_id}`,
    `Course Code: ${report.course_code}`,
    `Study Site: ${report.study_site_name}`,
    `Status: ${report.status}${report.grade ? ` (Grade: ${report.grade})` : ''}`,
  ];
  const metaRight = [
    `Student: ${report.student_name || 'FSSM Student'}`,
    `Matric No: ${report.student_matric_no || '-'}`,
    `Submitted: ${report.submitted_at || 'Draft'}`,
    `Evaluator: ${report.lecturer_name || 'Pending Review'}`,
  ];

  for (let i = 0; i < metaLeft.length; i++) {
    doc.text(metaLeft[i], 14, y);
    doc.text(metaRight[i], 108, y);
    y += 5;
  }

  y += 4;

  // Ecological Biodiversity Summary
  ensureSpace(28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 118, 110);
  doc.text('1. Ecological Biodiversity Indices Summary', 14, y);
  y += 6;

  doc.setFont('courier', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Shannon-Wiener (H'): ${(report.shannon_index_h ?? 0).toFixed(4)}   |   Simpson (D): ${(report.simpson_index_d ?? 0).toFixed(4)}   |   Pielou (J'): ${(report.pielou_evenness_j ?? 0).toFixed(4)}`,
    14,
    y
  );
  y += 6;

  // Relative Abundance
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  if (report.abundance_summary && report.abundance_summary.length > 0) {
    for (const ab of report.abundance_summary) {
      ensureSpace(6);
      doc.text(
        `- ${ab.scientific_name} (${ab.common_name}): ${ab.count} specimens (${ab.relative_abundance_pct.toFixed(1)}%)`,
        16,
        y
      );
      y += 4.8;
    }
  } else {
    doc.text('No specimen scans assigned yet.', 16, y);
    y += 5;
  }

  y += 4;

  // Transect Plots & Foliar Phenomics Table
  ensureSpace(24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 118, 110);
  doc.text('2. Transect Plots & Specimen Phenomics Records', 14, y);
  y += 6;

  for (const plot of report.plots || []) {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `Transect ${plot.transect_code} · Plot ${plot.plot_number} (${plot.coastal_zonation})${plot.substrate_notes ? ` — Substrate: ${plot.substrate_notes}` : ''}`,
      14,
      y
    );
    y += 5;

    if (plot.specimens.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      doc.text('No verified scans assigned to this plot.', 16, y);
      y += 5;
      continue;
    }

    doc.setFont('courier', 'normal');
    doc.setFontSize(8);
    for (const s of plot.specimens) {
      ensureSpace(10);
      const line1 = `Scan #${s.scan_id} | ${s.scientific_name} (${s.confidence_score.toFixed(1)}%${s.is_low_confidence ? ' LOW' : ''})`;
      const line2 = `   L=${s.metrics.blade_length_cm}cm W=${s.metrics.blade_width_cm}cm AR=${s.metrics.aspect_ratio} | HSV_H=${s.metrics.hsv_color_profile.hue_mean} | GLCM_C=${s.metrics.glcm_vein_texture.contrast}`;
      doc.text(line1, 16, y);
      y += 4;
      doc.text(line2, 16, y);
      y += 4.5;
    }
    y += 2;
  }

  // Discussion & Lecturer Remarks
  if (report.ecological_discussion) {
    ensureSpace(20);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 118, 110);
    doc.text('3. Ecological Discussion & Observations', 14, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    const wrapped = doc.splitTextToSize(report.ecological_discussion, pageWidth - 28);
    for (const line of wrapped) {
      ensureSpace(5);
      doc.text(line, 14, y);
      y += 4.5;
    }
    y += 3;
  }

  if (report.lecturer_remarks) {
    ensureSpace(18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 118, 110);
    doc.text('4. Lecturer Evaluation Remarks', 14, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    const wrapped = doc.splitTextToSize(report.lecturer_remarks, pageWidth - 28);
    for (const line of wrapped) {
      ensureSpace(5);
      doc.text(line, 14, y);
      y += 4.5;
    }
  }

  doc.save(`UMT_${report.course_code}_${report.student_matric_no || 'field_report'}_${report.report_id}.pdf`);
}
