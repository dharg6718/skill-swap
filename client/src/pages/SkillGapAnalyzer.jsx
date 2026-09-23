import { useState } from 'react';
import { Target, ArrowRight, Loader, Users, Sparkles, BookOpen, CheckCircle2, AlertCircle } from 'lucide-react';
import { toast } from 'react-toastify';
import { analyzeSkillGap } from '../services/learningService';

const priorityColors = {
  High: 'bg-rose-100 text-rose-700 border-rose-200',
  Medium: 'bg-amber-100 text-amber-700 border-amber-200',
  Low: 'bg-emerald-100 text-emerald-700 border-emerald-200'
};

const SkillGapAnalyzer = () => {
  const [currentSkillsInput, setCurrentSkillsInput] = useState('Java\nSQL\nOOP');
  const [targetRole, setTargetRole] = useState('Java Backend Developer');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleAnalyze = async () => {
    const currentSkills = currentSkillsInput
      .split(/\n|,/)
      .map((skill) => skill.trim())
      .filter(Boolean);

    if (!currentSkills.length) {
      setError('Please add at least one current skill.');
      return;
    }

    if (!targetRole.trim()) {
      setError('Please enter a target role or skill goal.');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const response = await analyzeSkillGap({ currentSkills, targetRole: targetRole.trim() });
      if (response.success) {
        setResult(response.data);
      } else {
        setError(response.message || 'Unable to analyze your skill gap right now.');
      }
    } catch (err) {
      const message = err.response?.data?.message || 'Your skill gap analysis failed. Please try again.';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const roadmapNodes = result?.roadmap || [];

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="card p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-12 w-12 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
            <Target size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900">AI Skill Gap Analyzer</h1>
            <p className="text-sm text-gray-500">Compare your current skills with your career target and get a personalized roadmap.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-6">
          <div className="space-y-4">
            <div>
              <label className="label">Current skills</label>
              <textarea
                value={currentSkillsInput}
                onChange={(e) => setCurrentSkillsInput(e.target.value)}
                rows={8}
                placeholder={'Java\nSQL\nOOP'}
                className="input-field resize-none"
              />
            </div>
            <div>
              <label className="label">Target role</label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="Java Backend Developer"
                className="input-field"
              />
            </div>
          </div>

          <div className="flex flex-col justify-center gap-4 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-5">
            <div className="rounded-xl bg-white p-4 border border-indigo-100">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">Focus</p>
              <p className="mt-2 text-lg font-bold text-gray-900">{targetRole || 'Your target role'}</p>
            </div>
            <button onClick={handleAnalyze} disabled={loading} className="btn-primary w-full py-3 disabled:opacity-60">
              {loading ? (
                <>
                  <Loader className="animate-spin" size={16} />
                  Analyzing...
                </>
              ) : (
                <>
                  <Sparkles size={16} />
                  Analyze Skill Gap
                </>
              )}
            </button>
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {result && (
        <div className="space-y-6">
          <div className="card p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Your Skill Gap</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {result.missingSkills?.length ? (
                result.missingSkills.map((skill) => (
                  <div key={skill.name} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-gray-900">{skill.name}</p>
                      <span className={`badge border ${priorityColors[skill.priority] || priorityColors.Medium}`}>
                        {skill.priority || 'Medium'}
                      </span>
                    </div>
                    <p className="mt-3 text-sm text-slate-600">{skill.reason}</p>
                  </div>
                ))
              ) : (
                <div className="md:col-span-2 xl:col-span-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-700 text-sm">
                  You appear to already cover the skills needed for this target role.
                </div>
              )}
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center gap-2 mb-5">
              <BookOpen className="text-indigo-600" size={18} />
              <h2 className="text-xl font-bold text-gray-900">Personalized Roadmap</h2>
            </div>
            {roadmapNodes.length ? (
              <div className="flex flex-col md:flex-row md:flex-wrap items-start gap-3">
                {roadmapNodes.map((step, index) => (
                  <div key={`${step.skill}-${index}`} className="flex items-center gap-3 w-full md:w-auto">
                    <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-3 min-w-[180px]">
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-500">Step {step.step}</p>
                      <p className="mt-2 font-bold text-gray-900">{step.skill}</p>
                      {step.prerequisites?.length > 0 && (
                        <p className="mt-2 text-xs text-slate-600">Prereqs: {step.prerequisites.join(', ')}</p>
                      )}
                    </div>
                    {index < roadmapNodes.length - 1 && (
                      <ArrowRight className="hidden md:block text-indigo-400" size={18} />
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No roadmap steps were generated for this role.</p>
            )}
          </div>

          <div className="card p-6">
            <div className="flex items-center gap-2 mb-5">
              <Users className="text-indigo-600" size={18} />
              <h2 className="text-xl font-bold text-gray-900">Recommended SkillSwap Peers</h2>
            </div>
            {result.recommendedPeers?.length ? (
              <div className="space-y-5">
                {result.recommendedPeers.map((group) => (
                  <div key={group.skill} className="rounded-2xl border border-slate-200 p-4">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-lg font-semibold text-gray-900">{group.skill}</h3>
                      <span className="badge bg-indigo-100 text-indigo-700">{group.peers.length} matches</span>
                    </div>

                    {group.peers.length ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                        {group.peers.map((peer) => (
                          <div key={peer.user._id} className="rounded-xl border border-slate-200 bg-white p-4">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center font-bold">
                                  {peer.user.name?.charAt(0)?.toUpperCase()}
                                </div>
                                <div>
                                  <p className="font-semibold text-gray-900">{peer.user.name}</p>
                                  <p className="text-xs text-gray-500">{peer.matchScore}% match</p>
                                </div>
                              </div>
                              <span className="badge bg-emerald-100 text-emerald-700">{peer.user.rating?.toFixed(1) || '0.0'}</span>
                            </div>
                            <div className="mt-4 flex flex-wrap gap-2">
                              {(peer.skills || []).slice(0, 3).map((skill) => (
                                <span key={skill.name || skill} className="badge bg-slate-100 text-slate-700">{skill.name || skill}</span>
                              ))}
                            </div>
                            <button className="btn-secondary w-full mt-4 text-xs py-2">
                              <CheckCircle2 size={14} /> Send Request
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500">No peer matches were found for this skill yet.</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No peer recommendations were generated for this target yet.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SkillGapAnalyzer;
