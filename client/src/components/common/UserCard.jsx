import { MapPin, ArrowUpRight, Send } from 'lucide-react';
import SkillBadge from './SkillBadge';
import StarRating from './StarRating';

const UserCard = ({ user, onViewProfile, onSendRequest, matchScore }) => {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-[0_16px_35px_rgba(79,70,229,0.12)]">
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-500 via-teal-400 to-amber-300 opacity-80" />
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-teal-500 flex items-center justify-center text-white font-bold text-xl shadow-sm shrink-0 transition-transform group-hover:scale-105">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h3 className="font-bold text-lg text-gray-900 group-hover:text-indigo-700 transition-colors">{user.name}</h3>
              {user.location && (
                <div className="flex items-center text-gray-500 text-sm mt-1">
                  <MapPin size={14} className="mr-1" />
                  {user.location}
                </div>
              )}
              <div className="mt-1">
                <StarRating rating={Math.round(user.rating || 0)} />
              </div>
            </div>
          </div>
          {matchScore !== undefined && (
            <div className="flex flex-col items-center justify-center h-12 w-12 rounded-full border-4 border-emerald-500 bg-emerald-50 shrink-0">
              <span className="text-sm font-bold text-green-700">{matchScore}%</span>
            </div>
          )}
        </div>
        
        <div className="mt-4">
          <p className="text-gray-600 text-sm line-clamp-2">{user.bio || "No bio provided."}</p>
        </div>

        <div className="mt-4">
          <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Can Teach</h4>
          <div className="flex flex-wrap gap-2">
            {user.skillsKnown?.length > 0 ? (
              user.skillsKnown.slice(0, 3).map(skill => (
                <SkillBadge key={skill._id} skill={skill} size="sm" />
              ))
            ) : (
              <span className="text-sm text-gray-400">None listed</span>
            )}
            {user.skillsKnown?.length > 3 && (
              <span className="text-xs text-gray-500 flex items-center">+{user.skillsKnown.length - 3} more</span>
            )}
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <button
            onClick={() => onViewProfile(user._id)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 border border-slate-200 text-slate-700 rounded-xl text-sm font-semibold hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 transition-colors"
          >
            View Profile <ArrowUpRight size={15} />
          </button>
          <button
            onClick={() => onSendRequest(user)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors shadow-sm"
          >
            <Send size={15} /> Request
          </button>
        </div>
      </div>
    </div>
  );
};

export default UserCard;
