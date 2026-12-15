import React, { useEffect, useState } from 'react';
import { Search, BookOpen, CheckCircle2, XCircle, RotateCcw, ArrowRight } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { CoastalZonation, MangroveSpecies, QuizQuestionPublic } from '../types';

const ZONATIONS: Array<'All' | CoastalZonation> = ['All', 'Seaward', 'Mid-Zone', 'Landward', 'Estuarine'];

export const TaxonomyHub: React.FC = () => {
  const [subTab, setSubTab] = useState<'encyclopedia' | 'quiz'>('encyclopedia');

  // Encyclopedia state (FR-TAX-01, FR-TAX-02)
  const [speciesList, setSpeciesList] = useState<MangroveSpecies[]>([]);
  const [loadingSpecies, setLoadingSpecies] = useState(true);
  const [zonationFilter, setZonationFilter] = useState<'All' | CoastalZonation>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSpecies, setSelectedSpecies] = useState<MangroveSpecies | null>(null);

  // Quiz state (FR-TAX-03, FR-TAX-04)
  const [questions, setQuestions] = useState<QuizQuestionPublic[]>([]);
  const [loadingQuiz, setLoadingQuiz] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<'A' | 'B' | 'C' | 'D' | null>(null);
  const [feedback, setFeedback] = useState<{
    is_correct: boolean;
    correct_option: string;
    explanation: string;
  } | null>(null);
  const [score, setScore] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  const loadSpecies = async (zonation = zonationFilter, q = searchQuery) => {
    setLoadingSpecies(true);
    try {
      const params = new URLSearchParams();
      if (zonation !== 'All') params.set('zonation', zonation);
      if (q.trim()) params.set('q', q.trim());
      const data = await apiRequest<{ species: MangroveSpecies[] }>(`/api/species?${params.toString()}`);
      setSpeciesList(data.species);
      if (data.species.length > 0 && (!selectedSpecies || !data.species.some((s) => s.species_id === selectedSpecies.species_id))) {
        setSelectedSpecies(data.species[0]);
      } else if (data.species.length === 0) {
        setSelectedSpecies(null);
      }
    } finally {
      setLoadingSpecies(false);
    }
  };

  useEffect(() => {
    void loadSpecies(zonationFilter, searchQuery);
  }, [zonationFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void loadSpecies(zonationFilter, searchQuery);
  };

  const startQuiz = async () => {
    setLoadingQuiz(true);
    setQuizError(null);
    setCurrentIndex(0);
    setSelectedChoice(null);
    setFeedback(null);
    setScore(0);
    setQuizFinished(false);
    try {
      const data = await apiRequest<{ questions: QuizQuestionPublic[] }>('/api/quiz/questions?limit=10');
      if (data.questions.length === 0) {
        setQuizError('The taxonomy quiz bank currently has no active questions. Please check back later.');
      }
      setQuestions(data.questions);
    } catch (err: any) {
      setQuizError(err.message);
    } finally {
      setLoadingQuiz(false);
    }
  };

  const handleSubmitAnswer = async () => {
    if (!selectedChoice || !questions[currentIndex]) return;
    try {
      const res = await apiRequest<{
        is_correct: boolean;
        correct_option: string;
        explanation: string;
      }>('/api/quiz/evaluate', {
        method: 'POST',
        body: JSON.stringify({
          question_id: questions[currentIndex].question_id,
          selected_option: selectedChoice,
        }),
      });
      setFeedback(res);
      if (res.is_correct) {
        setScore((s) => s + 1);
      }
    } catch (err: any) {
      setQuizError(err.message);
    }
  };

  const handleNextQuestion = () => {
    if (currentIndex + 1 >= questions.length) {
      setQuizFinished(true);
    } else {
      setCurrentIndex((i) => i + 1);
      setSelectedChoice(null);
      setFeedback(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Mangrove Taxonomy Learning Hub</h1>
          <p className="mt-1 text-sm text-slate-600">
            Searchable Terengganu mangrove encyclopedia and self-assessment identification quiz
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setSubTab('encyclopedia')}
            className={`rounded px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
              subTab === 'encyclopedia' ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Mangrove Encyclopedia
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('quiz');
              if (questions.length === 0) void startQuiz();
            }}
            className={`rounded px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
              subTab === 'quiz' ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Self-Assessment Quiz
          </button>
        </div>
      </div>

      {subTab === 'encyclopedia' && (
        <div className="space-y-6">
          {/* Search & Coastal Zonation Filters */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white p-4">
            <form onSubmit={handleSearchSubmit} className="flex flex-1 items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search scientific name, local Malay name, or trait..."
                  className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Search
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-1 rounded-md bg-slate-100 p-1">
              {ZONATIONS.map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setZonationFilter(z)}
                  className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                    zonationFilter === z
                      ? 'bg-white text-teal-800 font-semibold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {z}
                </button>
              ))}
            </div>
          </div>

          {loadingSpecies ? (
            <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Loading mangrove species catalog...
            </div>
          ) : speciesList.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-slate-900">No matching species found</p>
              <p className="mt-1 text-xs text-slate-500">
                Try clearing your keyword or resetting the coastal zonation filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setZonationFilter('All');
                  void loadSpecies('All', '');
                }}
                className="mt-4 rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Species List */}
              <div className="lg:col-span-5 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                {speciesList.map((sp) => {
                  const isSelected = selectedSpecies?.species_id === sp.species_id;
                  return (
                    <button
                      key={sp.species_id}
                      type="button"
                      onClick={() => setSelectedSpecies(sp)}
                      className={`w-full px-4 py-3.5 text-left transition-colors cursor-pointer ${
                        isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <p className="text-sm font-bold italic text-slate-900">{sp.scientific_name}</p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {sp.common_name} · {sp.family} · {sp.coastal_zonation}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Selected Species Diagnostic Morphological Profile */}
              {selectedSpecies && (
                <div className="lg:col-span-7 rounded-lg border border-slate-200 bg-white p-6 space-y-5">
                  <div className="border-b border-slate-200 pb-4">
                    <p className="text-xs font-medium text-teal-800">
                      {selectedSpecies.family} · {selectedSpecies.coastal_zonation} Zonation
                    </p>
                    <h2 className="mt-1 text-2xl font-bold italic text-slate-900">
                      {selectedSpecies.scientific_name}
                    </h2>
                    <p className="text-sm font-medium text-slate-600">
                      Local / Common Name: {selectedSpecies.common_name}
                    </p>
                  </div>

                  <div className="aspect-[16/9] overflow-hidden rounded-md border border-slate-200 bg-slate-50 flex items-center justify-center">
                    {selectedSpecies.reference_image_path ? (
                      <img
                        src={selectedSpecies.reference_image_path}
                        alt={`${selectedSpecies.scientific_name} herbarium reference leaf`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center p-6 text-center text-slate-500">
                        <svg viewBox="0 0 120 80" className="h-20 w-28 text-teal-700/60" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <path d="M20 40 C35 12, 85 12, 102 40 C85 68, 35 68, 20 40 Z" fill="currentColor" fillOpacity="0.08" />
                          <path d="M12 40 L102 40" />
                          <path d="M40 40 L52 24 M58 40 L72 23 M76 40 L86 28 M40 40 L52 56 M58 40 L72 57 M76 40 L86 52" />
                        </svg>
                        <p className="mt-2 text-xs font-medium text-slate-700">
                          Botanical Herbarium Reference Plate
                        </p>
                        <p className="text-[11px] text-slate-500">{selectedSpecies.leaf_shape}</p>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5">
                      <p className="font-semibold text-slate-900">Leaf Morphology</p>
                      <p className="mt-1 text-slate-700 leading-relaxed">{selectedSpecies.leaf_shape}</p>
                    </div>
                    <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5">
                      <p className="font-semibold text-slate-900">Root System</p>
                      <p className="mt-1 text-slate-700 leading-relaxed">{selectedSpecies.root_type}</p>
                    </div>
                  </div>

                  <div className="space-y-3 text-sm">
                    <div>
                      <h3 className="text-xs font-semibold text-slate-900">Diagnostic Field Traits</h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-700">
                        {selectedSpecies.diagnostic_traits}
                      </p>
                    </div>
                    {selectedSpecies.global_distribution && (
                      <div>
                        <h3 className="text-xs font-semibold text-slate-900">Habitat & Distribution</h3>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {selectedSpecies.global_distribution}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {subTab === 'quiz' && (
        <div className="mx-auto max-w-3xl rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
          {loadingQuiz ? (
            <p className="py-12 text-center text-sm text-slate-500">Generating randomized taxonomy quiz...</p>
          ) : quizError ? (
            <div className="py-8 text-center">
              <BookOpen className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-3 text-sm font-semibold text-slate-900">Quiz Notice</p>
              <p className="mt-1 text-xs text-slate-600">{quizError}</p>
            </div>
          ) : quizFinished ? (
            <div className="py-6 text-center space-y-4">
              <p className="text-xs font-semibold text-teal-800">Assessment Completed</p>
              <h2 className="text-3xl font-bold font-mono tabular-nums text-slate-900">
                {score} / {questions.length}
              </h2>
              <p className="text-sm text-slate-600">
                Accuracy: <span className="font-mono font-semibold tabular-nums">{Math.round((score / Math.max(1, questions.length)) * 100)}%</span>
              </p>
              <button
                type="button"
                onClick={startQuiz}
                className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Retake Taxonomy Quiz
              </button>
            </div>
          ) : questions[currentIndex] ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3 text-xs">
                <span className="font-semibold text-slate-700 font-mono tabular-nums">
                  Question {currentIndex + 1} of {questions.length}
                </span>
                <span className="font-mono tabular-nums text-slate-500">
                  Score: {score}
                </span>
              </div>

              {questions[currentIndex].specimen_image_path && (
                <div className="aspect-[16/9] max-h-56 overflow-hidden rounded-md border border-slate-200 bg-slate-50">
                  <img
                    src={questions[currentIndex].specimen_image_path!}
                    alt="Specimen identification prompt"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                </div>
              )}

              <h2 className="text-base font-semibold leading-snug text-slate-900">
                {questions[currentIndex].prompt_text}
              </h2>

              <div className="space-y-2.5">
                {questions[currentIndex].answer_options.map((opt) => {
                  const isChosen = selectedChoice === opt.key;
                  const isRightAnswer = feedback && feedback.correct_option === opt.key;
                  const isWrongChosen = feedback && isChosen && !feedback.is_correct;

                  return (
                    <button
                      key={opt.key}
                      type="button"
                      disabled={Boolean(feedback)}
                      onClick={() => setSelectedChoice(opt.key)}
                      className={`flex w-full items-center justify-between rounded-md border px-4 py-3 text-left text-sm transition-colors cursor-pointer ${
                        isRightAnswer
                          ? 'border-teal-600 bg-teal-50 text-teal-950 font-semibold'
                          : isWrongChosen
                            ? 'border-rose-400 bg-rose-50 text-rose-950'
                            : isChosen
                              ? 'border-teal-700 bg-teal-50/40 text-slate-900 font-medium'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span>
                        <span className="mr-2.5 font-mono text-xs font-bold">{opt.key}.</span>
                        {opt.text}
                      </span>
                      {isRightAnswer && <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0" />}
                      {isWrongChosen && <XCircle className="h-4 w-4 text-rose-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {feedback && (
                <div
                  className={`rounded-md border p-3.5 text-xs ${
                    feedback.is_correct
                      ? 'border-teal-200 bg-teal-50 text-teal-900'
                      : 'border-amber-200 bg-amber-50 text-amber-950'
                  }`}
                >
                  <p className="font-semibold">
                    {feedback.is_correct ? 'Correct Identification' : `Incorrect — Correct Answer: Option ${feedback.correct_option}`}
                  </p>
                  <p className="mt-1 leading-relaxed">{feedback.explanation}</p>
                </div>
              )}

              <div className="flex justify-end pt-2">
                {!feedback ? (
                  <button
                    type="button"
                    disabled={!selectedChoice}
                    onClick={handleSubmitAnswer}
                    className="rounded-md bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
                  >
                    Submit Answer
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                  >
                    {currentIndex + 1 >= questions.length ? 'View Final Score Summary' : 'Next Question'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};
