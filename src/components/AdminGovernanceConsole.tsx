import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Upload, KeyRound, RefreshCw, UserPlus } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type {
  CoastalZonation,
  MangroveSpecies,
  ModelTrainingRun,
  QuizQuestionAdmin,
  SemesterPasscode,
  WhitelistEntry,
} from '../types';

export const AdminGovernanceConsole: React.FC = () => {
  const [tab, setTab] = useState<'species' | 'quiz' | 'access'>('species');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Species & AI Retraining state
  const [species, setSpecies] = useState<MangroveSpecies[]>([]);
  const [trainingRuns, setTrainingRuns] = useState<ModelTrainingRun[]>([]);
  const [spForm, setSpForm] = useState({
    species_id: 0,
    scientific_name: '',
    family: '',
    common_name: '',
    coastal_zonation: 'Seaward' as CoastalZonation,
    leaf_shape: '',
    root_type: '',
    diagnostic_traits: '',
    global_distribution: '',
  });
  const [retrainSpecies, setRetrainSpecies] = useState('');
  const [retrainLabel, setRetrainLabel] = useState('setiu_2026_batch');
  const [retrainFiles, setRetrainFiles] = useState<FileList | null>(null);
  const [retraining, setRetraining] = useState(false);

  // Quiz Bank state
  const [quizList, setQuizList] = useState<QuizQuestionAdmin[]>([]);
  const [quizForm, setQuizForm] = useState({
    species_id: '',
    prompt_text: '',
    optA: '',
    optB: '',
    optC: '',
    optD: '',
    correct_option: 'A' as 'A' | 'B' | 'C' | 'D',
    explanation: '',
  });

  // Coursework Access & Staff state
  const [whitelists, setWhitelists] = useState<WhitelistEntry[]>([]);
  const [passcodes, setPasscodes] = useState<SemesterPasscode[]>([]);
  const [csvText, setCsvText] = useState('matric_no,semester\nS74601,2026/2027-1\nS74602,2026/2027-1');
  const [newCourseCode, setNewCourseCode] = useState('MMB3243');
  const [newPasscode, setNewPasscode] = useState('');
  const [newSemester, setNewSemester] = useState('2026/2027-1');
  const [staffList, setStaffList] = useState<any[]>([]);
  const [staffForm, setStaffForm] = useState({
    fullName: '',
    email: '',
    role: 'FSSMLecturer' as 'FSSMLecturer' | 'Admin',
    staffId: '',
    department: 'Faculty of Science and Marine Environment',
    password: '',
  });

  const loadAll = async () => {
    try {
      const [spRes, runRes, qzRes, wlRes, pcRes, stRes] = await Promise.all([
        apiRequest<{ species: MangroveSpecies[] }>('/api/admin/species'),
        apiRequest<{ runs: ModelTrainingRun[] }>('/api/admin/training-runs'),
        apiRequest<{ questions: QuizQuestionAdmin[] }>('/api/admin/quiz'),
        apiRequest<{ whitelists: WhitelistEntry[] }>('/api/admin/whitelists'),
        apiRequest<{ passcodes: SemesterPasscode[] }>('/api/admin/passcodes'),
        apiRequest<{ staff: any[] }>('/api/admin/staff'),
      ]);
      setSpecies(spRes.species);
      if (spRes.species.length > 0 && !retrainSpecies) {
        setRetrainSpecies(spRes.species[0].scientific_name);
      }
      setTrainingRuns(runRes.runs);
      setQuizList(qzRes.questions);
      setWhitelists(wlRes.whitelists);
      setPasscodes(pcRes.passcodes);
      setStaffList(stRes.staff);
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleSaveSpecies = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      if (spForm.species_id > 0) {
        await apiRequest(`/api/admin/species/${spForm.species_id}`, {
          method: 'PUT',
          body: JSON.stringify(spForm),
        });
        setNotice(`Updated species profile: ${spForm.scientific_name}`);
      } else {
        await apiRequest('/api/admin/species', {
          method: 'POST',
          body: JSON.stringify(spForm),
        });
        setNotice(`Added species profile: ${spForm.scientific_name}`);
      }
      setSpForm({
        species_id: 0,
        scientific_name: '',
        family: '',
        common_name: '',
        coastal_zonation: 'Seaward',
        leaf_shape: '',
        root_type: '',
        diagnostic_traits: '',
        global_distribution: '',
      });
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDeleteSpecies = async (id: number) => {
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ archived: boolean }>(`/api/admin/species/${id}`, { method: 'DELETE' });
      setNotice(
        res.archived
          ? 'Species archived (hidden from encyclopedia) to preserve historical scan audit integrity.'
          : 'Species deleted from catalog.'
      );
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleRetrain = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setRetraining(true);
    try {
      const fd = new FormData();
      fd.append('species_name', retrainSpecies);
      fd.append('dataset_label', retrainLabel);
      if (retrainFiles) {
        Array.from(retrainFiles).forEach((f) => fd.append('datasetImages', f));
      }
      const res = await apiRequest<{ run: ModelTrainingRun }>('/api/admin/retrain', {
        method: 'POST',
        body: fd,
      });
      setNotice(`Model retrained & published! Validation accuracy: ${res.run.validation_accuracy}%`);
      setRetrainFiles(null);
      await loadAll();
    } catch (err: any) {
      setError(`Retraining Rolled Back: ${err.message}`);
      await loadAll();
    } finally {
      setRetraining(false);
    }
  };

  const handleAddQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/admin/quiz', {
        method: 'POST',
        body: JSON.stringify({
          species_id: quizForm.species_id ? Number(quizForm.species_id) : null,
          prompt_text: quizForm.prompt_text,
          answer_options: [
            { key: 'A', text: quizForm.optA },
            { key: 'B', text: quizForm.optB },
            { key: 'C', text: quizForm.optC },
            { key: 'D', text: quizForm.optD },
          ],
          correct_option: quizForm.correct_option,
          explanation: quizForm.explanation,
        }),
      });
      setQuizForm({
        species_id: '',
        prompt_text: '',
        optA: '',
        optB: '',
        optC: '',
        optD: '',
        correct_option: 'A',
        explanation: '',
      });
      setNotice('Quiz question added to taxonomy bank.');
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDeleteQuiz = async (id: number) => {
    await apiRequest(`/api/admin/quiz/${id}`, { method: 'DELETE' });
    setNotice(`Deleted quiz question #${id}.`);
    await loadAll();
  };

  const handleImportCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleImportWhitelist = async () => {
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ imported: number; skippedDuplicates: number; errors: string[] }>(
        '/api/admin/whitelists/import',
        {
          method: 'POST',
          body: JSON.stringify({ csvText, semester: newSemester }),
        }
      );
      setNotice(
        `Imported ${res.imported} student matric numbers (${res.skippedDuplicates} duplicates skipped).${
          res.errors.length > 0 ? ` Row errors: ${res.errors.join('; ')}` : ''
        }`
      );
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleGeneratePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ passcode: SemesterPasscode }>('/api/admin/passcodes', {
        method: 'POST',
        body: JSON.stringify({
          course_code: newCourseCode,
          passcode: newPasscode || undefined,
          semester: newSemester,
          days_valid: 180,
        }),
      });
      setNewPasscode('');
      setNotice(`Active semester passcode generated: ${res.passcode.passcode}`);
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleRevokePasscode = async (id: number) => {
    await apiRequest(`/api/admin/passcodes/${id}/revoke`, { method: 'PATCH' });
    setNotice('Semester passcode revoked.');
    await loadAll();
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/admin/staff', {
        method: 'POST',
        body: JSON.stringify(staffForm),
      });
      setStaffForm({
        fullName: '',
        email: '',
        role: 'FSSMLecturer',
        staffId: '',
        department: 'Faculty of Science and Marine Environment',
        password: '',
      });
      setNotice('Staff account provisioned successfully.');
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Admin Content & Access Governance</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage mangrove encyclopedia profiles, AI dataset retraining, quiz bank, and student coursework access
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
          {[
            { id: 'species', label: 'Encyclopedia & AI' },
            { id: 'quiz', label: 'Quiz Bank' },
            { id: 'access', label: 'Whitelist & Passcodes' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as any)}
              className={`rounded px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                tab === t.id ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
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

      {tab === 'species' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Species CRUD */}
          <section className="lg:col-span-7 rounded-lg border border-slate-200 bg-white p-6 space-y-5">
            <h2 className="text-sm font-bold text-slate-900">
              {spForm.species_id ? `Edit Species #${spForm.species_id}` : 'Add / Edit Mangrove Species'}
            </h2>
            <form onSubmit={handleSaveSpecies} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Scientific Name (e.g. Sonneratia alba)"
                  value={spForm.scientific_name}
                  onChange={(e) => setSpForm({ ...spForm, scientific_name: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2 italic"
                />
                <input
                  type="text"
                  required
                  placeholder="Common Name (e.g. Perepat)"
                  value={spForm.common_name}
                  onChange={(e) => setSpForm({ ...spForm, common_name: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  type="text"
                  required
                  placeholder="Botanical Family (e.g. Lythraceae)"
                  value={spForm.family}
                  onChange={(e) => setSpForm({ ...spForm, family: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <select
                  value={spForm.coastal_zonation}
                  onChange={(e) => setSpForm({ ...spForm, coastal_zonation: e.target.value as CoastalZonation })}
                  className="rounded border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="Seaward">Seaward</option>
                  <option value="Mid-Zone">Mid-Zone</option>
                  <option value="Landward">Landward</option>
                  <option value="Estuarine">Estuarine</option>
                </select>
                <input
                  type="text"
                  required
                  placeholder="Leaf Shape (e.g. Obovate, rounded apex)"
                  value={spForm.leaf_shape}
                  onChange={(e) => setSpForm({ ...spForm, leaf_shape: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  type="text"
                  required
                  placeholder="Root System (e.g. Conical pneumatophores)"
                  value={spForm.root_type}
                  onChange={(e) => setSpForm({ ...spForm, root_type: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
              </div>
              <textarea
                rows={2}
                required
                placeholder="Diagnostic botanical traits..."
                value={spForm.diagnostic_traits}
                onChange={(e) => setSpForm({ ...spForm, diagnostic_traits: e.target.value })}
                className="w-full rounded border border-slate-300 px-3 py-2"
              />
              <div className="flex justify-end gap-2">
                {spForm.species_id > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSpForm({
                        species_id: 0,
                        scientific_name: '',
                        family: '',
                        common_name: '',
                        coastal_zonation: 'Seaward',
                        leaf_shape: '',
                        root_type: '',
                        diagnostic_traits: '',
                        global_distribution: '',
                      })
                    }
                    className="rounded border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
                  >
                    Cancel Edit
                  </button>
                )}
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {spForm.species_id ? 'Update Species' : 'Add Species'}
                </button>
              </div>
            </form>

            <div className="border-t border-slate-200 pt-4">
              <p className="mb-2 text-xs font-bold text-slate-700">Indexed Mangrove Species ({species.length})</p>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded">
                {species.map((sp) => (
                  <div key={sp.species_id} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                    <div>
                      <span className="font-semibold italic text-slate-900">{sp.scientific_name}</span>
                      <span className="text-slate-500"> · {sp.common_name} · {sp.coastal_zonation}</span>
                      {sp.is_active === 0 && <span className="ml-2 text-amber-700">(Archived)</span>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setSpForm({
                            species_id: sp.species_id,
                            scientific_name: sp.scientific_name,
                            family: sp.family,
                            common_name: sp.common_name,
                            coastal_zonation: sp.coastal_zonation,
                            leaf_shape: sp.leaf_shape,
                            root_type: sp.root_type,
                            diagnostic_traits: sp.diagnostic_traits,
                            global_distribution: sp.global_distribution || '',
                          })
                        }
                        className="text-teal-800 font-semibold hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteSpecies(sp.species_id)}
                        className="text-rose-700 hover:underline cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* AI Dataset Upload & Model Retraining */}
          <section className="lg:col-span-5 rounded-lg border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">AI Dataset Upload & Model Retraining</h2>
            <p className="text-xs text-slate-600">
              Upload at least 3 labelled JPEG/PNG leaf samples to validate and update species classifier weights. Invalid batches trigger automatic rollback.
            </p>
            <form onSubmit={handleRetrain} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700">Target Species</label>
                <select
                  value={retrainSpecies}
                  onChange={(e) => setRetrainSpecies(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 bg-white"
                >
                  {species.map((s) => (
                    <option key={s.species_id} value={s.scientific_name}>
                      {s.scientific_name} ({s.common_name})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700">Dataset Batch Label</label>
                <input
                  type="text"
                  required
                  value={retrainLabel}
                  onChange={(e) => setRetrainLabel(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">Labelled Leaf Images (JPEG/PNG, min 3)</label>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png"
                  onChange={(e) => setRetrainFiles(e.target.files)}
                  className="mt-1 w-full text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={retraining}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${retraining ? 'animate-spin' : ''}`} />
                {retraining ? 'Validating & Retraining...' : 'Validate Dataset & Trigger AI Retraining'}
              </button>
            </form>

            <div className="border-t border-slate-200 pt-3">
              <p className="mb-2 text-xs font-bold text-slate-700">Model Training History</p>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {trainingRuns.map((run) => (
                  <div key={run.run_id} className="rounded border border-slate-200 bg-slate-50 p-2.5 text-xs">
                    <div className="flex items-center justify-between font-semibold">
                      <span className="font-mono text-slate-900">{run.dataset_label}</span>
                      <span className={run.status === 'Published' ? 'text-teal-800' : 'text-rose-700'}>
                        {run.status} {run.status === 'Published' ? `(${run.validation_accuracy}%)` : ''}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      {run.species_name} · {run.sample_count} samples
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">{run.notes}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {tab === 'quiz' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 rounded-lg border border-slate-200 bg-white p-6 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-slate-900">Add Taxonomy Quiz Question</h2>
            <form onSubmit={handleAddQuiz} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700">Related Species (Optional)</label>
                <select
                  value={quizForm.species_id}
                  onChange={(e) => setQuizForm({ ...quizForm, species_id: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="">General Taxonomy / Phenomics</option>
                  {species.map((s) => (
                    <option key={s.species_id} value={s.species_id}>
                      {s.scientific_name}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows={2}
                required
                placeholder="Question prompt..."
                value={quizForm.prompt_text}
                onChange={(e) => setQuizForm({ ...quizForm, prompt_text: e.target.value })}
                className="w-full rounded border border-slate-300 px-3 py-2"
              />
              <div className="grid grid-cols-1 gap-2">
                <input required placeholder="Option A" value={quizForm.optA} onChange={(e) => setQuizForm({ ...quizForm, optA: e.target.value })} className="rounded border border-slate-300 px-3 py-1.5" />
                <input required placeholder="Option B" value={quizForm.optB} onChange={(e) => setQuizForm({ ...quizForm, optB: e.target.value })} className="rounded border border-slate-300 px-3 py-1.5" />
                <input required placeholder="Option C" value={quizForm.optC} onChange={(e) => setQuizForm({ ...quizForm, optC: e.target.value })} className="rounded border border-slate-300 px-3 py-1.5" />
                <input required placeholder="Option D" value={quizForm.optD} onChange={(e) => setQuizForm({ ...quizForm, optD: e.target.value })} className="rounded border border-slate-300 px-3 py-1.5" />
              </div>
              <div className="grid grid-cols-3 gap-3 items-center">
                <label className="font-semibold text-slate-700">Correct Answer:</label>
                <select
                  value={quizForm.correct_option}
                  onChange={(e) => setQuizForm({ ...quizForm, correct_option: e.target.value as any })}
                  className="col-span-2 rounded border border-slate-300 px-3 py-1.5 bg-white font-mono"
                >
                  <option value="A">Option A</option>
                  <option value="B">Option B</option>
                  <option value="C">Option C</option>
                  <option value="D">Option D</option>
                </select>
              </div>
              <textarea
                rows={2}
                required
                placeholder="Botanical explanation shown after submission..."
                value={quizForm.explanation}
                onChange={(e) => setQuizForm({ ...quizForm, explanation: e.target.value })}
                className="w-full rounded border border-slate-300 px-3 py-2"
              />
              <button
                type="submit"
                className="w-full rounded-md bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800 cursor-pointer"
              >
                Save Quiz Question
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-sm font-bold text-slate-900 mb-3">Active Quiz Question Bank ({quizList.length})</h2>
            <div className="divide-y divide-slate-200 max-h-[520px] overflow-y-auto">
              {quizList.map((q) => (
                <div key={q.question_id} className="py-3 text-xs space-y-1">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-semibold text-slate-900">
                      #{q.question_id}. {q.prompt_text}
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleDeleteQuiz(q.question_id)}
                      className="text-rose-700 hover:underline shrink-0 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="font-mono text-[11px] text-teal-800">
                    Answer: {q.correct_option} {q.scientific_name ? `· ${q.scientific_name}` : ''}
                  </p>
                  <p className="text-slate-600">{q.explanation}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'access' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Student Matric Whitelist CSV Import */}
          <section className="lg:col-span-6 rounded-lg border border-slate-200 bg-white p-6 space-y-4 text-xs">
            <h2 className="text-sm font-bold text-slate-900">Student Matric Whitelist (CSV Import)</h2>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 rounded border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                Load CSV File
                <input type="file" accept=".csv,text/csv" onChange={handleImportCsvFile} className="hidden" />
              </label>
              <input
                type="text"
                value={newSemester}
                onChange={(e) => setNewSemester(e.target.value)}
                placeholder="Semester (2026/2027-1)"
                className="rounded border border-slate-300 px-2.5 py-1.5 font-mono"
              />
            </div>
            <textarea
              rows={4}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full rounded border border-slate-300 p-2.5 font-mono text-xs"
            />
            <button
              type="button"
              onClick={handleImportWhitelist}
              className="rounded-md bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              Import Matric Numbers
            </button>

            <div className="border-t border-slate-200 pt-3">
              <p className="mb-2 font-bold text-slate-700">Whitelisted Students ({whitelists.length})</p>
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded">
                {whitelists.map((w) => (
                  <div key={w.whitelist_id} className="flex items-center justify-between px-3 py-2 font-mono">
                    <span className="font-semibold text-slate-900">{w.matric_no}</span>
                    <span className="text-slate-500">{w.semester}</span>
                    <span className={w.is_registered ? 'text-teal-800 font-semibold' : 'text-slate-500'}>
                      {w.is_registered ? 'Activated' : 'Pending'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Semester Passcodes & Staff Provisioning */}
          <section className="lg:col-span-6 space-y-6">
            <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-4 text-xs">
              <h2 className="text-sm font-bold text-slate-900">Semester Coursework Passcodes</h2>
              <form onSubmit={handleGeneratePasscode} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={newCourseCode}
                  onChange={(e) => setNewCourseCode(e.target.value)}
                  placeholder="Course (MMB3243)"
                  className="rounded border border-slate-300 px-2.5 py-2 font-mono uppercase"
                />
                <input
                  type="text"
                  value={newPasscode}
                  onChange={(e) => setNewPasscode(e.target.value)}
                  placeholder="Custom code (or auto)"
                  className="rounded border border-slate-300 px-2.5 py-2 font-mono"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded bg-teal-700 px-3 py-2 font-semibold text-white hover:bg-teal-800 cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Generate
                </button>
              </form>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded">
                {passcodes.length === 0 ? (
                  <p className="p-3 text-slate-500">No semester passcodes created yet.</p>
                ) : (
                  passcodes.map((p) => (
                    <div key={p.passcode_id} className="flex items-center justify-between gap-2 px-3 py-2">
                      <div>
                        <span className="font-mono font-bold text-slate-900">{p.passcode}</span>
                        <span className="ml-2 text-slate-500">
                          {p.course_code} · {p.semester}
                        </span>
                      </div>
                      {p.is_active ? (
                        <button
                          type="button"
                          onClick={() => void handleRevokePasscode(p.passcode_id)}
                          className="text-rose-700 font-semibold hover:underline cursor-pointer"
                        >
                          Revoke
                        </button>
                      ) : (
                        <span className="text-slate-400">Revoked</span>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900">Provision FSSM Lecturer / Admin Account</h2>
              <form onSubmit={handleCreateStaff} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  required
                  placeholder="Full Name"
                  value={staffForm.fullName}
                  onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
                  className="rounded border border-slate-300 px-2.5 py-2"
                />
                <input
                  required
                  type="email"
                  placeholder="Staff Email"
                  value={staffForm.email}
                  onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                  className="rounded border border-slate-300 px-2.5 py-2"
                />
                <input
                  required
                  placeholder="Staff ID (e.g. UMT-LEC-02)"
                  value={staffForm.staffId}
                  onChange={(e) => setStaffForm({ ...staffForm, staffId: e.target.value })}
                  className="rounded border border-slate-300 px-2.5 py-2 font-mono"
                />
                <select
                  value={staffForm.role}
                  onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value as any })}
                  className="rounded border border-slate-300 px-2.5 py-2 bg-white"
                >
                  <option value="FSSMLecturer">FSSM Lecturer</option>
                  <option value="Admin">System Admin</option>
                </select>
                <input
                  required
                  type="password"
                  minLength={6}
                  placeholder="Password (min 6 chars)"
                  value={staffForm.password}
                  onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                  className="rounded border border-slate-300 px-2.5 py-2 sm:col-span-2"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Create Staff Account
                </button>
              </form>

              <div className="border-t border-slate-200 pt-2">
                <p className="mb-1.5 font-bold text-slate-700">Active Staff ({staffList.length})</p>
                {staffList.map((st) => (
                  <div key={st.user_id} className="flex items-center justify-between py-1 text-[11px] text-slate-600">
                    <span className="font-medium text-slate-900">{st.full_name} ({st.role})</span>
                    <span className="font-mono">{st.email}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
