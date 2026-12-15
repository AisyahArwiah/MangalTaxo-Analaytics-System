import React from 'react';
import { Terminal, Database, FolderTree, CheckCircle2, FileCode2 } from 'lucide-react';

export const VsCodeGuideView: React.FC = () => {
  const handleDownloadMysqlSchema = async () => {
    const sql = `-- UMT MangalTaxo Analytics MySQL 8.0 Schema (SDD Chapter 3)
-- Import this file into phpMyAdmin / MySQL Workbench when deploying locally with MySQL.
CREATE DATABASE IF NOT EXISTS umt_mangaltaxo CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE umt_mangaltaxo;
-- See /database/schema_mysql.sql in your project folder for all 10 normalized 3NF tables.`;
    const blob = new Blob([sql], { type: 'text/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'schema_mysql_readme.sql';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-medium text-teal-800">CSF4984 Implementation & Developer Setup Guide</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Step-by-Step Guide: Building & Running in Visual Studio Code
        </h1>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          For this full-stack TypeScript, React, Express.js, and SQL architecture, <strong>Visual Studio Code (VS Code)</strong> is the recommended IDE rather than Apache NetBeans (which is primarily built for Java/PHP/Maven desktop workflows).
        </p>
      </div>

      {/* Step-by-Step Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Terminal className="h-4 w-4 text-teal-700" />
            Step 1. Install Prerequisites & VS Code Extensions
          </div>
          <ul className="space-y-2 text-xs text-slate-700 leading-relaxed list-disc pl-4">
            <li>Install <strong>Node.js 20 LTS or 22 LTS</strong> (includes <code className="font-mono bg-slate-100 px-1 rounded">npm</code>).</li>
            <li>Install <strong>Visual Studio Code</strong> (or Cursor) and open the exported project folder.</li>
            <li>Recommended VS Code Extensions: <strong>ESLint</strong>, <strong>Tailwind CSS IntelliSense</strong>, <strong>SQLite Viewer</strong> (to inspect <code className="font-mono bg-slate-100 px-1 rounded">data/mangaltaxo.db</code>), and <strong>MySQL / SQLTools</strong> if connecting to XAMPP MySQL 8.0.</li>
            <li>Optional for SDD Section 2.1 Python CV/ML service: <strong>Python 3.10+</strong> with <code className="font-mono bg-slate-100 px-1 rounded">opencv-python</code>, <code className="font-mono bg-slate-100 px-1 rounded">scikit-image</code>, <code className="font-mono bg-slate-100 px-1 rounded">scikit-learn</code>.</li>
          </ul>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <FolderTree className="h-4 w-4 text-teal-700" />
            Step 2. Project Folder Structure (SDD 3-Tier)
          </div>
          <pre className="overflow-x-auto rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-800">
{`umt-mangaltaxo-analytics/
├── server.ts                  # Express + Vite entry (Port 3000)
├── server/
│   ├── db.ts                  # 10-table 3NF SQL schema + seed
│   ├── auth.ts                # Salted bcrypt + RBAC middleware
│   ├── ecology.ts             # Shannon H', Simpson D, Pielou J'
│   ├── geminiService.ts       # @google/genai classification
│   └── routes.ts              # REST APIs for UC-01 to UC-05
├── database/
│   └── schema_mysql.sql       # MySQL 8.0 DDL (SDD Tables 3.1–3.10)
└── src/
    ├── lib/leafVision.ts      # Contour mask, PCA, HSV & GLCM math
    ├── lib/pdfExport.ts       # Standardized MMB3243 PDF export
    └── components/            # UI-01 to UI-05 React workspaces`}
          </pre>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <FileCode2 className="h-4 w-4 text-teal-700" />
            Step 3. Configure & Run in VS Code Terminal
          </div>
          <p className="text-xs text-slate-600">
            Open the integrated terminal in VS Code (<code className="font-mono bg-slate-100 px-1 rounded">Ctrl + `</code>) and execute:
          </p>
          <pre className="overflow-x-auto rounded-md border border-slate-200 bg-slate-900 p-3 font-mono text-[11px] leading-relaxed text-slate-100">
{`# 1. Install Node.js dependencies
npm install

# 2. Copy .env.example to .env and add your GEMINI_API_KEY
cp .env.example .env

# 3. Start full-stack dev server (Express + Vite on port 3000)
npm run dev

# 4. Open browser at http://localhost:3000`}
          </pre>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Database className="h-4 w-4 text-teal-700" />
            Step 4. First-Run Verification & MySQL Option
          </div>
          <ol className="space-y-2 text-xs text-slate-700 leading-relaxed list-decimal pl-4">
            <li>Open <strong>Coursework Portal → Initial System Setup</strong> to claim your Admin account, optionally create an FSSM Lecturer account, and activate semester passcode <code className="font-mono bg-slate-100 px-1 rounded">MMB3243-2026A</code>.</li>
            <li>Test <strong>Student Activation</strong> using pre-whitelisted matric <code className="font-mono bg-slate-100 px-1 rounded">S74256</code> + your active passcode.</li>
            <li>For UMT FYP MySQL 8.0 deployment, import <code className="font-mono bg-slate-100 px-1 rounded">/database/schema_mysql.sql</code> into MySQL Workbench or XAMPP phpMyAdmin.</li>
          </ol>
          <button
            type="button"
            onClick={handleDownloadMysqlSchema}
            className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Download MySQL Reference Note
          </button>
        </section>
      </div>

      {/* SRS-to-Implementation Traceability Table */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-bold text-slate-900 mb-3">
          SRS & SDD Implementation Traceability Matrix
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-3 py-2 font-semibold">Use Case / ID</th>
                <th className="px-3 py-2 font-semibold">Implemented Feature</th>
                <th className="px-3 py-2 font-semibold">Database Tables</th>
                <th className="px-3 py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">UC-01 (FR-PRF-01–03)</td>
                <td className="px-3 py-2.5 text-slate-700">Dual-gate whitelist + passcode activation, bcrypt RBAC login, profile update</td>
                <td className="px-3 py-2.5 font-mono text-slate-600">users, student_whitelists, semester_passcodes</td>
                <td className="px-3 py-2.5 text-teal-800 font-semibold inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> Active</td>
              </tr>
              <tr>
                <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">UC-02 (FR-CLF-01–05)</td>
                <td className="px-3 py-2.5 text-slate-700">Camera/upload, contour mask, 5 phenomic metrics, &lt;60% advisory, scan history</td>
                <td className="px-3 py-2.5 font-mono text-slate-600">specimen_scans, phenomic_metrics</td>
                <td className="px-3 py-2.5 text-teal-800 font-semibold inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> Active</td>
              </tr>
              <tr>
                <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">UC-03 (FR-TAX-01–04)</td>
                <td className="px-3 py-2.5 text-slate-700">Zonation encyclopedia search + 10-question taxonomy quiz with feedback</td>
                <td className="px-3 py-2.5 font-mono text-slate-600">mangrove_species, quiz_questions</td>
                <td className="px-3 py-2.5 text-teal-800 font-semibold inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> Active</td>
              </tr>
              <tr>
                <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">UC-04 (FR-RPT-01–05)</td>
                <td className="px-3 py-2.5 text-slate-700">Transect plots, H'/D/J' indices, PDF & CSV export, Lecturer grading & revision</td>
                <td className="px-3 py-2.5 font-mono text-slate-600">field_reports, transect_plots, plot_specimens</td>
                <td className="px-3 py-2.5 text-teal-800 font-semibold inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> Active</td>
              </tr>
              <tr>
                <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">UC-05 (FR-ADM-01–04)</td>
                <td className="px-3 py-2.5 text-slate-700">Species CRUD, dataset retraining/rollback, quiz CRUD, CSV whitelist & passcodes</td>
                <td className="px-3 py-2.5 font-mono text-slate-600">All governance tables + audit_logs</td>
                <td className="px-3 py-2.5 text-teal-800 font-semibold inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> Active</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
