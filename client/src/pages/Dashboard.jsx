import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getDashboardStats } from '../services/dashboardService';
import { getMatches } from '../services/matchService';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { 
  Users, Send, CalendarDays, Star, TrendingUp, ArrowRight, Sparkles,
  Clock, CheckCircle2, XCircle, Bell, BookOpen, ChevronRight, Zap,
  Award, Activity, Compass, Coins
} from 'lucide-react';
import { AreaChart, Area, ResponsiveContainer, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { formatDateTime, timeAgo } from '../utils/formatDate';

const Avatar = ({ name, size = 'md', className = '' }) => {
  const sizes = { sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-12 w-12 text-base' };
  const colors = ['from-indigo-400 to-indigo-600','from-purple-400 to-purple-600','from-pink-400 to-pink-600',
    'from-teal-400 to-teal-600','from-orange-400 to-orange-600'];
  const color = colors[(name?.charCodeAt(0) || 0) % colors.length];
  return (
    <div className={`${sizes[size]} rounded-xl bg-gradient-to-br ${color} flex items-center justify-center text-white font-bold flex-shrink-0 ${className}`}>
      {name?.charAt(0).toUpperCase()}
    </div>
  );
};

const StatCard = ({ icon: Icon, label, value, change, color = 'indigo', link }) => {
  const colors = {
    indigo: 'bg-indigo-50 text-indigo-600',
    green: 'bg-emerald-50 text-emerald-600',
    yellow: 'bg-amber-50 text-amber-600',
    purple: 'bg-purple-50 text-purple-600',
    pink: 'bg-pink-50 text-pink-600',
  };
  const content = (
    <div className="card p-5 hover:shadow-md transition-all group cursor-pointer">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">{value ?? '—'}</p>
          {change !== undefined && (
            <p className="text-xs text-emerald-600 font-medium mt-1 flex items-center gap-1">
              <TrendingUp size={10} /> {change > 0 ? `+${change}` : change} this week
            </p>
          )}
        </div>
        <div className={`h-11 w-11 rounded-xl ${colors[color]} flex items-center justify-center`}>
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
  return link ? <Link to={link}>{content}</Link> : content;
};

const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [chartRange, setChartRange] = useState('6m');

  useEffect(() => {
    const load = async () => {
      try {
        const [statsRes, matchRes] = await Promise.all([
          getDashboardStats(),
          getMatches({ limit: 5 })
        ]);
        if (statsRes.success) setStats(statsRes.data);
        if (matchRes.success) setMatches(matchRes.data.slice(0, 4));
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const profileCompletion = () => {
    let score = 0;
    if (user?.name) score += 20;
    if (user?.bio) score += 20;
    if (user?.location) score += 15;
    if (user?.skillsKnown?.length > 0) score += 25;
    if (user?.skillsWanted?.length > 0) score += 20;
    return score;
  };

  const completion = profileCompletion();

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <LoadingSpinner size="large" />
    </div>
  );

  const chartData = stats?.sessionTimeline || [];
  const visibleChartData = chartRange === '3m' ? chartData.slice(-3) : chartData;
  const upcomingSessions = stats?.upcomingSessions || [];
  const statusColor = { pending: 'yellow', accepted: 'green', rejected: 'red', cancelled: 'gray' };
  const statusIcon = { pending: Clock, accepted: CheckCircle2, rejected: XCircle, cancelled: XCircle };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Welcome Banner */}
      <div className="gradient-primary rounded-2xl p-6 text-white relative overflow-hidden">
        <div className="absolute -top-8 -right-8 w-40 h-40 bg-white/10 rounded-full" />
        <div className="absolute -bottom-12 -right-4 w-56 h-56 bg-white/5 rounded-full" />
        <div className="relative">
          <p className="text-indigo-200 text-sm font-medium">Welcome back 👋</p>
          <h1 className="text-2xl font-bold mt-1">{user?.name?.split(' ')[0]}</h1>
          <p className="text-indigo-200 text-sm mt-2">
            {stats?.pendingRequests > 0 
              ? `You have ${stats.pendingRequests} pending request${stats.pendingRequests > 1 ? 's' : ''} waiting.`
              : "You're all caught up! Keep exploring new skills."}
          </p>
          <div className="mt-4 flex gap-3">
            <Link to="/explore" className="flex items-center gap-1.5 bg-white text-indigo-700 text-sm font-semibold px-4 py-2 rounded-xl hover:bg-indigo-50 transition-all">
              <Compass size={15} /> Explore Skills
            </Link>
            <Link to="/matches" className="flex items-center gap-1.5 bg-white/20 hover:bg-white/30 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-all">
              <Sparkles size={15} /> View Matches
            </Link>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Users} label="Matches" value={stats?.totalMatches} color="indigo" link="/matches" />
        <StatCard icon={Send} label="Requests" value={stats?.totalRequests} color="purple" link="/requests" />
        <StatCard icon={CalendarDays} label="Sessions" value={stats?.totalSessions} color="green" link="/sessions" />
        <StatCard icon={Star} label="Rating" value={stats?.avgRating ? stats.avgRating.toFixed(1) : 'N/A'} color="yellow" />
      </div>

      <section className="card overflow-hidden">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-sm font-bold text-gray-900"><Coins size={18} className="text-amber-500" /> Skill Credits</p>
            <p className="mt-1 text-xs text-gray-500">Teach to earn credits, then use one for a 30-minute lesson.</p>
            <div className="mt-4 flex gap-3">
              <div className="min-w-32 rounded-xl bg-amber-50 px-4 py-3">
                <p className="text-xs font-semibold uppercase text-amber-700">Available</p>
                <p className="mt-1 text-2xl font-extrabold text-amber-900">{stats?.credits?.availableCredits ?? 0}</p>
              </div>
              <div className="min-w-32 rounded-xl bg-indigo-50 px-4 py-3">
                <p className="text-xs font-semibold uppercase text-indigo-700">Reserved</p>
                <p className="mt-1 text-2xl font-extrabold text-indigo-900">{stats?.credits?.reservedCredits ?? 0}</p>
              </div>
            </div>
          </div>
          <div className="w-full sm:max-w-md">
            <h3 className="text-xs font-bold uppercase tracking-wide text-gray-500">Recent credit activity</h3>
            {stats?.credits?.transactions?.length ? (
              <ul className="mt-2 divide-y divide-gray-100">
                {stats.credits.transactions.slice(0, 5).map((transaction) => {
                  const labels = {
                    starter_grant: 'Starter credit',
                    reservation: 'Credit reserved for a lesson',
                    release: 'Reserved credit returned',
                    transfer: transaction.direction === 'out' ? 'Credit spent on a lesson' : 'Credit earned from teaching'
                  };
                  const amount = transaction.type === 'reservation'
                    ? `${transaction.amount} reserved`
                    : transaction.direction === 'out'
                      ? `−${transaction.amount}`
                      : `+${transaction.amount}`;
                  const detail = transaction.request?.requestedSkill?.name
                    || transaction.session?.skill?.name
                    || transaction.relatedUser?.name;
                  return (
                    <li key={transaction._id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-gray-800">{labels[transaction.type] || 'Credit activity'}</p>
                        <p className="truncate text-xs text-gray-500">{detail || timeAgo(transaction.createdAt)}</p>
                      </div>
                      <span className={`shrink-0 text-sm font-bold ${transaction.type === 'reservation' ? 'text-amber-700' : transaction.direction === 'out' ? 'text-rose-700' : 'text-emerald-700'}`}>
                        {amount}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-gray-500">No credit activity yet.</p>
            )}
          </div>
        </div>
      </section>

      {/* Quick actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Link to="/analyzer" className="group flex items-center gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4 transition-all hover:-translate-y-0.5 hover:border-indigo-200 hover:bg-indigo-50">
          <div className="h-10 w-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm"><Zap size={18} /></div>
          <div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-wide text-indigo-500">Plan your growth</p><p className="text-sm font-bold text-slate-900">Run a skill gap analysis</p></div>
          <ArrowRight size={16} className="text-indigo-400 transition-transform group-hover:translate-x-1" />
        </Link>
        <Link to="/sessions" className="group flex items-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4 transition-all hover:-translate-y-0.5 hover:border-emerald-200 hover:bg-emerald-50">
          <div className="h-10 w-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm"><CalendarDays size={18} /></div>
          <div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">Stay on track</p><p className="text-sm font-bold text-slate-900">{upcomingSessions.length ? `${upcomingSessions.length} session${upcomingSessions.length > 1 ? 's' : ''} coming up` : 'Schedule a learning session'}</p></div>
          <ArrowRight size={16} className="text-emerald-400 transition-transform group-hover:translate-x-1" />
        </Link>
        <Link to="/notifications" className="group flex items-center gap-3 rounded-2xl border border-amber-100 bg-amber-50/70 p-4 transition-all hover:-translate-y-0.5 hover:border-amber-200 hover:bg-amber-50">
          <div className="h-10 w-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-sm"><Bell size={18} /></div>
          <div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-wide text-amber-600">Keep in touch</p><p className="text-sm font-bold text-slate-900">{stats?.recentNotifications?.length ? 'Review your latest updates' : 'Check your notifications'}</p></div>
          <ArrowRight size={16} className="text-amber-400 transition-transform group-hover:translate-x-1" />
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sessions Chart */}
        <div className="lg:col-span-2 card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-gray-900">Session Activity</h2>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1" role="group" aria-label="Chart range">
              {['3m', '6m'].map(range => (
                <button key={range} type="button" onClick={() => setChartRange(range)} className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${chartRange === range ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                  {range === '3m' ? '3 months' : '6 months'}
                </button>
              ))}
            </div>
          </div>
          {visibleChartData.length > 0 ? (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={visibleChartData}>
                  <defs>
                    <linearGradient id="sessionGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }} />
                  <Area type="monotone" dataKey="sessions" stroke="#4F46E5" strokeWidth={2.5} fill="url(#sessionGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-48 flex items-center justify-center text-gray-400 text-sm">
              No session data yet. <Link to="/explore" className="text-indigo-600 ml-1">Start exploring!</Link>
            </div>
          )}
        </div>

        {/* Profile Completion */}
        <div className="card p-5">
          <h2 className="font-bold text-gray-900 mb-4">Profile Strength</h2>
          <div className="flex items-center justify-center mb-4">
            <div className="relative h-28 w-28">
              <svg viewBox="0 0 36 36" className="h-28 w-28 -rotate-90">
                <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none" stroke="#e5e7eb" strokeWidth="2.5" />
                <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none" stroke="#4F46E5" strokeWidth="2.5"
                  strokeDasharray={`${completion}, 100`} strokeLinecap="round" />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-2xl font-bold text-gray-900">{completion}%</span>
              </div>
            </div>
          </div>
          <div className="space-y-2 text-sm">
            {[
              { label: 'Add your name', done: !!user?.name },
              { label: 'Write a bio', done: !!user?.bio },
              { label: 'Add location', done: !!user?.location },
              { label: 'Add skills you know', done: user?.skillsKnown?.length > 0 },
              { label: 'Add skills to learn', done: user?.skillsWanted?.length > 0 },
            ].map(({ label, done }) => (
              <div key={label} className={`flex items-center gap-2 ${done ? 'text-gray-400 line-through' : 'text-gray-700'}`}>
                <CheckCircle2 size={14} className={done ? 'text-emerald-500' : 'text-gray-300'} />
                {label}
              </div>
            ))}
          </div>
          {completion < 100 && (
            <Link to="/profile/edit" className="mt-4 btn-primary w-full justify-center text-sm py-2">
              Complete Profile
            </Link>
          )}
        </div>
      </div>

      {/* Upcoming learning */}
      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-500">Your learning queue</p>
            <h2 className="font-bold text-gray-900 mt-1">Upcoming sessions</h2>
          </div>
          <Link to="/sessions" className="text-sm text-indigo-600 font-medium hover:text-indigo-700 flex items-center gap-1">View schedule <ChevronRight size={14} /></Link>
        </div>
        {upcomingSessions.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {upcomingSessions.slice(0, 4).map(session => {
              const otherPerson = session.mentor?._id === user?._id ? session.learner : session.mentor;
              return (
                <Link key={session._id} to="/sessions" className="group flex items-center gap-3 rounded-xl border border-slate-100 p-3 transition-all hover:border-indigo-200 hover:bg-indigo-50/40">
                  <div className="flex h-11 w-11 flex-col items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                    <CalendarDays size={16} />
                    <span className="mt-0.5 text-[10px] font-bold">{new Date(session.scheduledAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-900">{session.skill?.name || 'Learning session'}</p>
                    <p className="truncate text-xs text-slate-500">with {otherPerson?.name || 'your peer'} · {formatDateTime(session.scheduledAt)}</p>
                  </div>
                  <ChevronRight size={16} className="text-slate-300 transition-transform group-hover:translate-x-1 group-hover:text-indigo-500" />
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-white text-indigo-500 shadow-sm"><BookOpen size={19} /></div>
            <p className="text-sm font-semibold text-slate-800">Your next session starts here</p>
            <p className="mt-1 max-w-sm text-xs text-slate-500">Find a peer with complementary skills and turn your next match into a real learning plan.</p>
            <Link to="/matches" className="mt-4 btn-primary px-4 py-2 text-xs">Find a learning partner <ArrowRight size={14} /></Link>
          </div>
        )}
      </div>

      {/* Top Matches */}
      {matches.length > 0 && (
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-gray-900 flex items-center gap-2"><Sparkles size={18} className="text-indigo-500" /> Top Matches</h2>
            <Link to="/matches" className="text-sm text-indigo-600 font-medium hover:text-indigo-700 flex items-center gap-1">
              View all <ChevronRight size={14} />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {matches.map(match => (
              <Link
                key={match.user._id}
                to={`/users/${match.user._id}`}
                className="flex flex-col items-center p-4 rounded-xl border border-gray-100 hover:border-indigo-200 hover:bg-indigo-50/50 transition-all group"
              >
                <Avatar name={match.user.name} size="lg" />
                <p className="font-semibold text-gray-900 text-sm mt-2 text-center">{match.user.name}</p>
                <span className="mt-1 badge bg-indigo-100 text-indigo-700">
                  {match.matchScore}% match
                </span>
                {match.skillsYouCanLearn?.[0] && (
                  <span className="mt-2 text-xs text-gray-500 text-center line-clamp-1">
                    Learns {match.skillsYouCanLearn[0].name}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Recent Activity */}
      {stats?.recentRequests?.length > 0 && (
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-gray-900 flex items-center gap-2"><Activity size={18} className="text-indigo-500" /> Recent Requests</h2>
            <Link to="/requests" className="text-sm text-indigo-600 font-medium hover:text-indigo-700 flex items-center gap-1">
              View all <ChevronRight size={14} />
            </Link>
          </div>
          <div className="divide-y divide-gray-50">
            {stats.recentRequests.slice(0, 5).map(req => {
              const Icon = statusIcon[req.status] || Clock;
              return (
                <div key={req._id} className="flex items-center gap-3 py-3">
                  <Avatar name={req.sender?.name || '?'} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{req.sender?.name}</p>
                    <p className="text-xs text-gray-500 truncate">
                      {req.bookingType === 'credit'
                        ? `wants to learn ${req.requestedSkill?.name} for 1 credit`
                        : `wants to swap: ${req.offeredSkill?.name} ↔ ${req.requestedSkill?.name}`}
                    </p>
                  </div>
                  <span className={`badge ${
                    req.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                    req.status === 'accepted' ? 'bg-emerald-100 text-emerald-700' :
                    'bg-gray-100 text-gray-600'
                  }`}>
                    {req.status}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
