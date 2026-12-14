import React, { useState, useEffect } from 'react';
import {
  X,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Award,
  RotateCcw,
  Check,
  Eye,
} from 'lucide-react';
import { AKMQuestion } from './CreateAssignmentQuizModal';
import {
  CloudUserProfile,
  gradeAkmViaApi,
  saveCloudGrade,
} from '../services/firestoreLms';

interface AKMQuizPlayerProps {
  isOpen: boolean;
  onClose: () => void;
  quizTitle: string;
  courseName: string;
  durationMinutes: number;
  questions: AKMQuestion[];
  cloudUser?: CloudUserProfile | null;
  onGradeRecorded?: (grade: {
    nisn: string;
    name: string;
    course: string;
    tugas: number;
    kuis: number;
    praktik: number;
    avg: number;
  }) => void;
}

export const AKMQuizPlayerModal: React.FC<AKMQuizPlayerProps> = ({
  isOpen,
  onClose,
  quizTitle,
  courseName,
  durationMinutes = 45,
  questions,
  cloudUser,
  onGradeRecorded,
}) => {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(durationMinutes * 60);
  const [isFinished, setIsFinished] = useState(false);
  const [scoreResult, setScoreResult] = useState<number | null>(null);
  const [showReview, setShowReview] = useState(false);

  const [answers, setAnswers] = useState<{ [key: number]: any }>({});
  const [doubtfulList, setDoubtfulList] = useState<number[]>([]);
  const [activeSelectedChip, setActiveSelectedChip] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCurrentIdx(0);
      setTimeLeft(durationMinutes * 60);
      setIsFinished(false);
      setScoreResult(null);
      setShowReview(false);
      setActiveSelectedChip(null);
    }
  }, [isOpen, durationMinutes]);

  useEffect(() => {
    if (!isOpen || isFinished) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          void handleFinishExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, isFinished]);

  if (!isOpen) return null;

  const currentQ = questions[currentIdx] || questions[0];

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleToggleDoubtful = (qId: number) => {
    setDoubtfulList((prev) =>
      prev.includes(qId) ? prev.filter((id) => id !== qId) : [...prev, qId]
    );
  };

  const handleFinishExam = async () => {
    let earnedPoints = 0;
    let totalPossible = 0;

    questions.forEach((q) => {
      const qPts = Number(q.points) || 20;
      totalPossible += qPts;
      const userAns = answers[q.id];
      if (!userAns) return;

      if (q.type === 'pilihan_ganda') {
        if (userAns === q.correctOptionId) earnedPoints += qPts;
      } else if (q.type === 'pilihan_ganda_kompleks') {
        const correctSet = q.correctOptionIds || [];
        const userSet = (userAns as string[]) || [];
        if (
          correctSet.length === userSet.length &&
          correctSet.every((val) => userSet.includes(val))
        ) {
          earnedPoints += qPts;
        }
      } else if (q.type === 'menjodohkan') {
        let correctMatches = 0;
        q.matchingPairs?.forEach((pair, idx) => {
          if (userAns[idx] === pair.right) correctMatches++;
        });
        if (q.matchingPairs && q.matchingPairs.length > 0) {
          earnedPoints += (correctMatches / q.matchingPairs.length) * qPts;
        }
      } else if (q.type === 'drag_drop') {
        let correctTargets = 0;
        q.dragItems?.forEach((item) => {
          if (userAns[item.targetId] === item.text) correctTargets++;
        });
        if (q.dragItems && q.dragItems.length > 0) {
          earnedPoints += (correctTargets / q.dragItems.length) * qPts;
        }
      } else if (q.type === 'benar_salah') {
        let correctStmts = 0;
        q.statements?.forEach((stmt) => {
          if (userAns[stmt.id] === stmt.isTrue) correctStmts++;
        });
        if (q.statements && q.statements.length > 0) {
          earnedPoints += (correctStmts / q.statements.length) * qPts;
        }
      }
    });

    let finalScore = Math.round((earnedPoints / (totalPossible || 1)) * 100);
    let scoreEarned = Math.round(earnedPoints);

    // Verify & calculate authoritative score via backend REST API
    const apiResult = await gradeAkmViaApi({
      quizTitle,
      courseName,
      questions,
      answers,
    });
    if (apiResult) {
      finalScore = apiResult.finalScore;
      scoreEarned = apiResult.scoreEarned;
      totalPossible = apiResult.totalPossible;
    }

    setScoreResult(finalScore);
    setIsFinished(true);

    const statusLulus: 'TUNTAS' | 'REMIDI' = finalScore >= 75 ? 'TUNTAS' : 'REMIDI';
    const studentName = cloudUser?.displayName || 'Ahmad Fauzi';
    const studentNisn = cloudUser ? `UID-${cloudUser.uid.slice(0, 6)}` : '0074128931';

    if (onGradeRecorded) {
      onGradeRecorded({
        nisn: studentNisn,
        name: studentName,
        course: courseName,
        tugas: finalScore,
        kuis: finalScore,
        praktik: finalScore,
        avg: finalScore,
      });
    }

    if (cloudUser) {
      await saveCloudGrade({
        id: `grd_${Date.now()}`,
        studentUid: cloudUser.uid,
        studentName,
        nisn: studentNisn,
        courseName,
        quizTitle,
        tugasScore: finalScore,
        kuisScore: finalScore,
        praktikScore: finalScore,
        avgScore: finalScore,
        statusLulus,
      });
    }

    const savedScriptUrl = localStorage.getItem('smkn1sidayu_apps_script_url');
    if (savedScriptUrl) {
      try {
        fetch(savedScriptUrl, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'submit_quiz_score',
            nisn: studentNisn,
            studentName,
            className: courseName.split('-')[0]?.trim() || 'X TKJ 1',
            major: courseName.includes('TKR')
              ? 'TKR (Teknik Kendaraan Ringan)'
              : courseName.includes('TITL')
              ? 'TITL (Teknik Instalasi Tenaga Listrik)'
              : courseName.includes('APHP')
              ? 'APHPi (Agribisnis Pengolahan Hasil Perikanan)'
              : 'TKJ (Teknik Komputer dan Jaringan)',
            quizTitle,
            scoreEarned,
            totalPossible,
            finalScore,
            passingGrade: 75,
          }),
        });
      } catch (err) {
        console.error('Gagal kirim nilai ke Google Sheets:', err);
      }
    }
  };

  const isQuestionAnswered = (q: AKMQuestion) => {
    const ans = answers[q.id];
    if (ans === undefined || ans === null) return false;
    if (Array.isArray(ans)) return ans.length > 0;
    if (typeof ans === 'object') return Object.keys(ans).length > 0;
    return true;
  };

  const answeredCount = questions.filter(isQuestionAnswered).length;

  const getTypeLabel = (type: AKMQuestion['type']) => {
    switch (type) {
      case 'pilihan_ganda':
        return 'Pilihan Ganda';
      case 'pilihan_ganda_kompleks':
        return 'Pilihan Ganda Kompleks';
      case 'menjodohkan':
        return 'Menjodohkan';
      case 'drag_drop':
        return 'Drag & Drop';
      case 'benar_salah':
        return 'Benar / Salah';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs select-none font-sans">
      <div className="bg-[#F8FAFC] w-full max-w-5xl h-[92vh] rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Calm Header */}
        <header className="px-5 py-3.5 bg-white text-slate-900 flex items-center justify-between border-b border-slate-200 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#047857] truncate">{courseName}</p>
            <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">{quizTitle}</h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!isFinished && (
              <div className="flex items-center gap-1.5 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200 text-slate-800 font-mono font-bold text-xs sm:text-sm tabular-nums">
                <Clock className="w-4 h-4 text-[#059669]" />
                <span>{formatTime(timeLeft)}</span>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              aria-label="Keluar dari Ujian"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {isFinished ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-8 text-center bg-white overflow-y-auto">
            <div className="w-16 h-16 rounded-full bg-emerald-50 text-[#059669] flex items-center justify-center mb-4">
              <Award className="w-8 h-8" />
            </div>

            <p className="text-xs font-semibold text-[#047857] mb-1">Ujian Telah Diselesaikan</p>
            <h2 className="text-2xl font-extrabold text-slate-900">Hasil Ujian AKM CBT</h2>
            <p className="text-sm text-slate-500 mt-1">{quizTitle}</p>

            <div className="my-6 p-6 rounded-2xl bg-slate-50 border border-slate-200 max-w-sm w-full">
              <p className="text-xs font-semibold text-slate-500">Skor Akhir</p>
              <p
                className={`text-5xl font-extrabold mt-1 tabular-nums ${
                  (scoreResult || 0) >= 75 ? 'text-[#059669]' : 'text-amber-600'
                }`}
              >
                {scoreResult}
              </p>
              <p className="text-xs font-semibold mt-2 text-slate-700">
                {(scoreResult || 0) >= 75
                  ? 'Tuntas · Memenuhi KKM (75)'
                  : 'Belum Tuntas · Di bawah KKM (75)'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setShowReview((prev) => !prev)}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <Eye className="w-4 h-4 text-[#059669]" />
                <span>{showReview ? 'Tutup Pembahasan' : 'Lihat Pembahasan'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAnswers({});
                  setDoubtfulList([]);
                  setIsFinished(false);
                  setCurrentIdx(0);
                  setTimeLeft(durationMinutes * 60);
                }}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Ulangi</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold cursor-pointer"
              >
                Selesai
              </button>
            </div>

            {showReview && (
              <div className="mt-8 w-full max-w-2xl text-left space-y-3 border-t border-slate-200 pt-6">
                <h3 className="text-sm font-bold text-slate-900">Ringkasan Pembahasan</h3>
                {questions.map((q, idx) => (
                  <div key={q.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                    <p className="font-bold text-slate-900">
                      Soal {idx + 1} · {getTypeLabel(q.type)}
                    </p>
                    <p className="text-slate-700">{q.text}</p>
                    {q.explanation && (
                      <p className="text-[#047857] font-medium pt-1">
                        Pembahasan: {q.explanation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
            {/* Main Question Area */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-7 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <span className="text-xs font-bold text-[#047857] tabular-nums">
                    Soal {currentIdx + 1} dari {questions.length} · {getTypeLabel(currentQ.type)}
                  </span>
                  <span className="text-xs text-slate-500 tabular-nums">
                    Bobot {currentQ.points} poin
                  </span>
                </div>

                {currentQ.questionImage && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex justify-center">
                    <img
                      src={currentQ.questionImage}
                      alt="Ilustrasi soal"
                      className="max-h-60 rounded-lg object-contain"
                    />
                  </div>
                )}

                <p className="text-sm sm:text-base font-medium text-slate-900 leading-relaxed">
                  {currentQ.text}
                </p>

                {/* 1. PILIHAN GANDA */}
                {currentQ.type === 'pilihan_ganda' && (
                  <div className="space-y-2.5">
                    {(currentQ.options || []).map((opt) => {
                      const selected = answers[currentQ.id] === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [currentQ.id]: opt.id }))}
                          className={`w-full p-3.5 rounded-xl border text-left transition-colors flex items-center gap-3 cursor-pointer ${
                            selected
                              ? 'bg-emerald-50 border-[#059669] text-slate-900'
                              : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <span
                            className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center shrink-0 border ${
                              selected
                                ? 'bg-[#059669] text-white border-[#059669]'
                                : 'bg-slate-50 text-slate-700 border-slate-300'
                            }`}
                          >
                            {opt.id}
                          </span>
                          <span className="text-sm font-medium">{opt.text}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* 2. PILIHAN GANDA KOMPLEKS */}
                {currentQ.type === 'pilihan_ganda_kompleks' && (
                  <div className="space-y-2.5">
                    <p className="text-xs text-slate-500">Pilih lebih dari satu jawaban yang benar.</p>
                    {(currentQ.options || []).map((opt) => {
                      const cur: string[] = answers[currentQ.id] || [];
                      const checked = cur.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            const next = checked ? cur.filter((x) => x !== opt.id) : [...cur, opt.id];
                            setAnswers((prev) => ({ ...prev, [currentQ.id]: next }));
                          }}
                          className={`w-full p-3.5 rounded-xl border text-left transition-colors flex items-center gap-3 cursor-pointer ${
                            checked
                              ? 'bg-emerald-50 border-[#059669] text-slate-900'
                              : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <span
                            className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border ${
                              checked
                                ? 'bg-[#059669] text-white border-[#059669]'
                                : 'bg-white border-slate-300 text-transparent'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </span>
                          <span className="text-sm font-medium">{opt.text}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* 3. MENJODOHKAN */}
                {currentQ.type === 'menjodohkan' && (
                  <div className="space-y-3">
                    {(currentQ.matchingPairs || []).map((pair, idx) => {
                      const curObj = answers[currentQ.id] || {};
                      const allRights = (currentQ.matchingPairs || []).map((p) => p.right);
                      return (
                        <div
                          key={idx}
                          className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <span className="text-sm font-medium text-slate-900">{pair.left}</span>
                          <select
                            value={curObj[idx] || ''}
                            onChange={(e) =>
                              setAnswers((prev) => ({
                                ...prev,
                                [currentQ.id]: { ...curObj, [idx]: e.target.value },
                              }))
                            }
                            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl sm:min-w-[200px]"
                          >
                            <option value="">-- Pilih pasangan --</option>
                            {allRights.map((r, rIdx) => (
                              <option key={rIdx} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 4. DRAG & DROP (TAP-TO-PLACE) */}
                {currentQ.type === 'drag_drop' && (
                  <div className="space-y-4">
                    <p className="text-xs text-slate-500">
                      Klik salah satu label di bawah, lalu klik kotak sasaran untuk menempatkannya.
                    </p>
                    <div className="flex flex-wrap gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                      {(currentQ.dragItems || []).map((item) => {
                        const isPicked = activeSelectedChip === item.text;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() =>
                              setActiveSelectedChip(isPicked ? null : item.text)
                            }
                            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer transition-colors ${
                              isPicked
                                ? 'bg-[#059669] text-white border-[#059669]'
                                : 'bg-white text-slate-800 border-slate-300 hover:border-emerald-400'
                            }`}
                          >
                            {item.text}
                          </button>
                        );
                      })}
                    </div>

                    <div className="space-y-2.5">
                      {(currentQ.dragTargets || []).map((tgt) => {
                        const curObj = answers[currentQ.id] || {};
                        const placedText = curObj[tgt.id];
                        return (
                          <button
                            key={tgt.id}
                            type="button"
                            onClick={() => {
                              if (activeSelectedChip) {
                                setAnswers((prev) => ({
                                  ...prev,
                                  [currentQ.id]: { ...curObj, [tgt.id]: activeSelectedChip },
                                }));
                                setActiveSelectedChip(null);
                              } else if (placedText) {
                                const next = { ...curObj };
                                delete next[tgt.id];
                                setAnswers((prev) => ({ ...prev, [currentQ.id]: next }));
                              }
                            }}
                            className="w-full p-3.5 rounded-xl border border-slate-200 bg-white hover:border-emerald-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left cursor-pointer"
                          >
                            <span className="text-sm font-medium text-slate-800">{tgt.label}</span>
                            <span
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                                placedText
                                  ? 'bg-emerald-50 text-[#047857] border border-emerald-200'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {placedText ? `${placedText} (klik hapus)` : 'Klik untuk taruh label'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 5. BENAR / SALAH */}
                {currentQ.type === 'benar_salah' && (
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                    {(currentQ.statements || []).map((st) => {
                      const curObj = answers[currentQ.id] || {};
                      const val = curObj[st.id];
                      return (
                        <div
                          key={st.id}
                          className="p-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <span className="text-sm text-slate-800">{st.statement}</span>
                          <div className="flex bg-slate-100 p-1 rounded-xl shrink-0 self-start sm:self-auto">
                            <button
                              type="button"
                              onClick={() =>
                                setAnswers((prev) => ({
                                  ...prev,
                                  [currentQ.id]: { ...curObj, [st.id]: true },
                                }))
                              }
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                val === true ? 'bg-[#059669] text-white' : 'text-slate-600'
                              }`}
                            >
                              Benar
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setAnswers((prev) => ({
                                  ...prev,
                                  [currentQ.id]: { ...curObj, [st.id]: false },
                                }))
                              }
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                val === false ? 'bg-rose-600 text-white' : 'text-slate-600'
                              }`}
                            >
                              Salah
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Bottom Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Soal Sebelumnya</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleDoubtful(currentQ.id)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                    doubtfulList.includes(currentQ.id)
                      ? 'bg-amber-50 border-amber-300 text-amber-800'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span>
                    {doubtfulList.includes(currentQ.id) ? 'Ditandai Ragu' : 'Tandai Ragu-ragu'}
                  </span>
                </button>

                {currentIdx < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold cursor-pointer"
                  >
                    <span>Soal Berikutnya</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleFinishExam}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Kumpulkan Ujian</span>
                  </button>
                )}
              </div>
            </div>

            {/* Clean Question Number Navigator */}
            <aside className="lg:w-64 bg-white border-t lg:border-t-0 lg:border-l border-slate-200 p-5 flex flex-col justify-between gap-4 shrink-0">
              <div className="space-y-4">
                <div>
                  <h2 className="text-xs font-bold text-slate-900">Navigasi Nomor Soal</h2>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    Terjawab {answeredCount} dari {questions.length} soal
                  </p>
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {questions.map((q, idx) => {
                    const answered = isQuestionAnswered(q);
                    const doubtful = doubtfulList.includes(q.id);
                    const isActive = idx === currentIdx;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentIdx(idx)}
                        className={`h-10 rounded-xl text-xs font-bold border transition-colors cursor-pointer tabular-nums ${
                          isActive
                            ? 'border-[#059669] ring-2 ring-[#059669]/30 bg-emerald-50 text-[#047857]'
                            : doubtful
                            ? 'bg-amber-50 border-amber-300 text-amber-800'
                            : answered
                            ? 'bg-[#059669] border-[#059669] text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={handleFinishExam}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              >
                Selesai &amp; Kumpulkan
              </button>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
};
