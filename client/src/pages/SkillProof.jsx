import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getAssessmentResult, startAssessment, submitAssessment } from '../services/assessmentService';
import { toast } from 'react-toastify';
import { AlertTriangle, ArrowLeft, ArrowRight, BookOpen, CheckCircle2, RotateCcw, ShieldCheck, Sparkles } from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';

const SkillProof = () => {
  const { user } = useAuth();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [assessment, setAssessment] = useState(null);
  const [selectedSkill, setSelectedSkill] = useState(searchParams.get('skill') || '');
  const [questionCount, setQuestionCount] = useState('10');
  const [difficulty, setDifficulty] = useState('medium');
  const [answers, setAnswers] = useState({});
  const [questionIndex, setQuestionIndex] = useState(0);
  const [loading, setLoading] = useState(Boolean(id));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const knownSkills = useMemo(() => user?.skillsKnown || [], [user]);
  const question = assessment?.questions?.[questionIndex];
  const answeredCount = Object.keys(answers).length;
  const isComplete = assessment?.status === 'completed';

  useEffect(() => {
    if (!id) return;
    const loadAssessment = async () => {
      try {
        const response = await getAssessmentResult(id);
        if (response.success) {
          setAssessment(response.data);
          setAnswers(Object.fromEntries((response.data.answers || []).map((answer) => [answer.questionId, answer.answer])));
        }
      } catch (requestError) {
        setError(requestError.response?.data?.message || 'Unable to load this assessment.');
      } finally {
        setLoading(false);
      }
    };
    loadAssessment();
  }, [id]);

  const handleStart = async (event) => {
    event.preventDefault();
    if (!selectedSkill) {
      setError('Choose a skill from your profile first.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const response = await startAssessment({ skillId: selectedSkill, questionCount: Number(questionCount), difficulty });
      if (response.success) {
        setAssessment(response.data);
        setAnswers({});
        setQuestionIndex(0);
        navigate(`/skillproof/${response.data._id}`, { replace: true });
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to generate the assessment. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const chooseAnswer = (answer) => {
    if (!question || isComplete || submitting) return;
    setAnswers((previous) => ({ ...previous, [question.id]: answer }));
  };

  const handleSubmit = async () => {
    if (!assessment || answeredCount !== assessment.questions.length) {
      setError(`Answer all ${assessment?.questions?.length || ''} questions before submitting.`);
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const response = await submitAssessment(assessment._id, assessment.questions.map((item) => ({
        questionId: item.id,
        answer: answers[item.id]
      })));
      if (response.success) {
        setAssessment(response.data);
        toast.success(response.data.verified ? 'Skill verified successfully!' : 'Assessment complete. Keep practicing and try again soon.');
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to submit the assessment.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner size="large" className="mt-20" />;

  if (isComplete) {
    return (
      <div className="mx-auto max-w-4xl space-y-6 animate-fadeIn">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-indigo-800 to-teal-700 p-6 text-white shadow-lg sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-teal-200">SkillProof result</p><h1 className="mt-2 text-3xl font-extrabold">{assessment.skill?.name} Assessment</h1><p className="mt-2 text-indigo-100">A server-verified snapshot of your current knowledge.</p></div>
            <ShieldCheck size={36} className={assessment.verified ? 'text-emerald-300' : 'text-amber-200'} />
          </div>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-white/10 p-4"><p className="text-xs text-indigo-200">Score</p><p className="mt-1 text-2xl font-black">{assessment.score}/{assessment.totalQuestions}</p></div>
            <div className="rounded-2xl bg-white/10 p-4"><p className="text-xs text-indigo-200">Percentage</p><p className="mt-1 text-2xl font-black">{assessment.percentage}%</p></div>
            <div className="rounded-2xl bg-white/10 p-4"><p className="text-xs text-indigo-200">Difficulty</p><p className="mt-1 text-2xl font-black capitalize">{assessment.difficulty}</p></div>
            <div className="rounded-2xl bg-white/10 p-4"><p className="text-xs text-indigo-200">Status</p><p className="mt-1 text-lg font-black">{assessment.verified ? 'Verified' : 'Keep learning'}</p></div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
          <section className="card p-5 sm:p-6">
            <div className="flex items-center gap-2"><Sparkles size={18} className="text-indigo-500" /><h2 className="font-bold text-slate-900">Topic performance</h2></div>
            <div className="mt-5 space-y-4">
              {(assessment.topicBreakdown || []).map((topic) => (
                <div key={topic.topic}>
                  <div className="mb-1.5 flex items-center justify-between text-sm"><span className="font-semibold text-slate-700">{topic.topic}</span><span className="font-bold text-indigo-700">{topic.percentage}% <span className="ml-1 text-xs font-medium text-slate-400">{topic.level}</span></span></div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${topic.percentage >= 75 ? 'bg-emerald-500' : topic.percentage >= 60 ? 'bg-amber-400' : 'bg-rose-500'}`} style={{ width: `${topic.percentage}%` }} /></div>
                </div>
              ))}
            </div>
          </section>
          <section className="card p-5 sm:p-6">
            <h2 className="font-bold text-slate-900">Areas to improve</h2>
            {(assessment.weakAreas || []).length > 0 ? <ul className="mt-4 space-y-3">{assessment.weakAreas.map((area) => <li key={area} className="flex items-start gap-2 text-sm text-slate-700"><AlertTriangle size={16} className="mt-0.5 text-amber-500" />{area}</li>)}</ul> : <p className="mt-4 text-sm text-slate-500">No weak areas detected in this attempt.</p>}
            <div className="mt-6 rounded-xl bg-indigo-50 p-4"><p className="text-xs font-bold uppercase tracking-wide text-indigo-500">Recommended next step</p><p className="mt-1 text-sm font-semibold text-indigo-950">{assessment.weakAreas?.[0] ? `Practice ${assessment.weakAreas[0]}` : 'Keep building consistency with your skill.'}</p></div>
          </section>
        </div>
        <div className="flex flex-wrap gap-3"><Link to="/profile" className="btn-secondary"><ArrowLeft size={16} /> Back to profile</Link><Link to={`/skillproof?skill=${assessment.skill?._id || ''}`} className="btn-primary"><RotateCcw size={16} /> Retake assessment</Link></div>
      </div>
    );
  }

  if (!assessment) {
    return (
      <div className="mx-auto max-w-3xl space-y-6 animate-fadeIn">
        <div className="rounded-3xl bg-gradient-to-br from-indigo-950 via-indigo-800 to-teal-700 p-6 text-white shadow-lg sm:p-8"><div className="flex items-center gap-3"><div className="rounded-2xl bg-white/15 p-3"><ShieldCheck size={26} /></div><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-teal-200">SkillProof</p><h1 className="mt-1 text-3xl font-extrabold">Verify what you know</h1></div></div><p className="mt-4 max-w-xl text-indigo-100">Take a short AI-generated assessment for a skill already on your profile. Your score is checked securely on the server.</p></div>
        <form onSubmit={handleStart} className="card space-y-6 p-5 sm:p-7">
          <div><label className="label">Skill to verify</label><select value={selectedSkill} onChange={(event) => setSelectedSkill(event.target.value)} className="input-field" required><option value="">Choose a skill from your profile</option>{knownSkills.map((skill) => <option key={skill._id} value={skill._id}>{skill.name}</option>)}</select></div>
          <div className="grid gap-4 sm:grid-cols-2"><div><label className="label">Questions</label><select value={questionCount} onChange={(event) => setQuestionCount(event.target.value)} className="input-field"><option value="5">5 questions</option><option value="10">10 questions</option><option value="15">15 questions</option><option value="20">20 questions</option></select></div><div><label className="label">Difficulty</label><select value={difficulty} onChange={(event) => setDifficulty(event.target.value)} className="input-field"><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></div></div>
          {knownSkills.length === 0 && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Add a skill you know to your profile before starting SkillProof.</p>}
          {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
          <button type="submit" disabled={loading || knownSkills.length === 0} className="btn-primary w-full sm:w-auto">Generate assessment <ArrowRight size={16} /></button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fadeIn">
      <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-500">SkillProof assessment</p><h1 className="mt-1 text-2xl font-extrabold text-slate-900">{assessment.skill?.name}</h1><p className="mt-1 text-sm text-slate-500">{assessment.difficulty} difficulty · {answeredCount} of {assessment.questions.length} answered</p></div><Link to="/profile" className="btn-secondary px-3 py-2 text-xs"><ArrowLeft size={15} /> Exit</Link></div>
      <div className="card p-5 sm:p-8"><div className="mb-6 flex items-center justify-between"><span className="text-sm font-bold text-indigo-700">Question {questionIndex + 1} of {assessment.questions.length}</span><span className="text-xs font-semibold text-slate-400">{Math.round(((questionIndex + 1) / assessment.questions.length) * 100)}%</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-teal-500 transition-all" style={{ width: `${((questionIndex + 1) / assessment.questions.length) * 100}%` }} /></div><div className="mt-8"><div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-400"><BookOpen size={14} /> {question.topic}</div><h2 className="mt-3 text-xl font-bold leading-relaxed text-slate-900">{question.question}</h2><div className="mt-6 grid gap-3">{question.options.map((option) => <button key={option} type="button" onClick={() => chooseAnswer(option)} className={`flex items-center gap-3 rounded-xl border p-4 text-left text-sm font-semibold transition-all ${answers[question.id] === option ? 'border-indigo-500 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-100' : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:bg-indigo-50/40'}`}><span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs ${answers[question.id] === option ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'}`}>{String.fromCharCode(65 + question.options.indexOf(option))}</span>{option}</button>)}</div></div><div className="mt-8 flex items-center justify-between gap-3 border-t border-slate-100 pt-5"><button type="button" disabled={questionIndex === 0} onClick={() => setQuestionIndex((value) => value - 1)} className="btn-secondary px-3 py-2 text-xs disabled:opacity-40"><ArrowLeft size={15} /> Previous</button>{questionIndex < assessment.questions.length - 1 ? <button type="button" onClick={() => setQuestionIndex((value) => value + 1)} className="btn-primary px-4 py-2 text-xs">Next <ArrowRight size={15} /></button> : <button type="button" onClick={handleSubmit} disabled={submitting || answeredCount !== assessment.questions.length} className="btn-primary bg-emerald-600 px-4 py-2 text-xs hover:bg-emerald-700 disabled:opacity-50">{submitting ? 'Submitting...' : 'Submit assessment'} <CheckCircle2 size={15} /></button>}</div>{error && <p className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}</div>
    </div>
  );
};

export default SkillProof;
