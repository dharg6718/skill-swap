import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getUserById } from '../services/userService';
import { getReviewsByUser } from '../services/reviewService';
import LoadingSpinner from '../components/common/LoadingSpinner';
import SkillBadge from '../components/common/SkillBadge';
import StarRating from '../components/common/StarRating';
import SwapRequestModal from '../components/modals/SwapRequestModal';
import CreditBookingModal from '../components/modals/CreditBookingModal';
import { MapPin, Calendar, Edit, MessageSquare, ShieldCheck, Coins } from 'lucide-react';
import { formatDate } from '../utils/formatDate';

const Profile = () => {
  const { id } = useParams();
  const { user: currentUser } = useAuth();
  const [user, setUser] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCreditModalOpen, setIsCreditModalOpen] = useState(false);

  const isOwnProfile = !id || id === currentUser._id;
  const profileId = isOwnProfile ? currentUser._id : id;

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [userRes, reviewsRes] = await Promise.all([
          getUserById(profileId),
          getReviewsByUser(profileId)
        ]);
        if (userRes.success) setUser(userRes.data);
        if (reviewsRes.success) setReviews(reviewsRes.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [profileId]);

  if (loading) return <LoadingSpinner size="large" className="mt-20" />;
  if (!user) return <div className="text-center mt-20 text-gray-500">User not found</div>;

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fadeIn">
      {/* Profile Header */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="h-32 bg-indigo-600"></div>
        <div className="px-6 sm:px-10 pb-8 relative">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between -mt-12 sm:-mt-16 mb-4">
            <div className="h-24 w-24 sm:h-32 sm:w-32 rounded-full bg-white border-4 border-white flex items-center justify-center text-4xl font-bold text-indigo-700 shadow-sm bg-indigo-50">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="mt-4 sm:mt-0 flex flex-wrap gap-3">
              {isOwnProfile ? (
                <Link to="/profile/edit" className="flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-700 rounded-md font-medium hover:bg-indigo-100 transition-colors">
                  <Edit size={18} /> Edit Profile
                </Link>
              ) : (
                <>
                  <button
                    onClick={() => setIsModalOpen(true)}
                    className="flex items-center gap-2 rounded-md bg-indigo-600 px-5 py-2 font-medium text-white shadow-sm transition-colors hover:bg-indigo-700"
                  >
                    <MessageSquare size={18} /> Swap Skills
                  </button>
                  <button
                    onClick={() => setIsCreditModalOpen(true)}
                    disabled={!user.skillsKnown?.length}
                    className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-5 py-2 font-medium text-amber-800 transition-colors hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Coins size={18} /> Book with 1 credit
                  </button>
                </>
              )}
            </div>
          </div>
          
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{user.name}</h1>
            <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-gray-500">
              {user.location && (
                <div className="flex items-center gap-1"><MapPin size={16} /> {user.location}</div>
              )}
              <div className="flex items-center gap-1"><Calendar size={16} /> Joined {formatDate(user.createdAt)}</div>
              <div className="flex items-center gap-2">
                <StarRating rating={Math.round(user.rating || 0)} />
                <span>({reviews.length} reviews)</span>
              </div>
            </div>
            <p className="mt-4 text-gray-700 leading-relaxed max-w-2xl">
              {user.bio || (isOwnProfile ? "You haven't added a bio yet." : "No bio provided.")}
            </p>
          </div>
        </div>
      </div>

      {/* Skills Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <h2 className="text-lg font-bold text-gray-900 mb-4 border-b pb-2">Skills I Know</h2>
          <div className="flex flex-wrap gap-2">
            {user.skillsKnown?.length > 0 ? (
              user.skillsKnown.map(skill => {
                const verification = user.verifiedSkills?.find((item) => String(item.skill?._id || item.skill) === String(skill._id));
                return (
                  <div key={skill._id} className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 pl-1.5 pr-2 py-1">
                    <SkillBadge skill={skill} />
                    {verification?.verified && <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700"><ShieldCheck size={13} /> Verified</span>}
                    {isOwnProfile && <Link to={`/skillproof?skill=${skill._id}`} className="ml-1 text-[10px] font-bold text-indigo-600 hover:text-indigo-800">{verification ? 'Retake' : 'Verify'}</Link>}
                  </div>
                );
              })
            ) : (
              <div className="w-full rounded-xl border border-dashed border-indigo-200 bg-indigo-50/50 p-4">
                <p className="text-sm font-semibold text-indigo-900">Add a skill to unlock SkillProof</p>
                <p className="mt-1 text-xs text-indigo-700">Choose skills you can teach, then verify your knowledge with an AI-generated assessment.</p>
                {isOwnProfile && <Link to="/profile/edit" className="mt-3 inline-flex items-center text-xs font-bold text-indigo-700 hover:text-indigo-900">Add known skills <ShieldCheck size={14} className="ml-1" /></Link>}
              </div>
            )}
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <h2 className="text-lg font-bold text-gray-900 mb-4 border-b pb-2">Skills I Want to Learn</h2>
          <div className="flex flex-wrap gap-2">
            {user.skillsWanted?.length > 0 ? (
              user.skillsWanted.map(skill => <SkillBadge key={skill._id} skill={skill} />)
            ) : (
              <p className="text-gray-500 text-sm">No skills wanted added yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
        <h2 className="text-lg font-bold text-gray-900 mb-6 border-b pb-2">Reviews ({reviews.length})</h2>
        {reviews.length > 0 ? (
          <div className="space-y-6">
            {reviews.map(review => (
              <div key={review._id} className="border-b border-gray-50 pb-4 last:border-0">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-xs">
                      {review.reviewer?.name?.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-medium text-sm text-gray-900">{review.reviewer?.name}</p>
                      <p className="text-xs text-gray-500">{formatDate(review.createdAt)}</p>
                    </div>
                  </div>
                  <StarRating rating={review.rating} />
                </div>
                <p className="text-gray-700 text-sm mt-2">{review.comment}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-500 text-center py-4">No reviews yet.</p>
        )}
      </div>

      {!isOwnProfile && (
        <SwapRequestModal 
          isOpen={isModalOpen} 
          onClose={() => setIsModalOpen(false)} 
          receiver={user} 
        />
      )}
      {!isOwnProfile && (
        <CreditBookingModal
          isOpen={isCreditModalOpen}
          onClose={() => setIsCreditModalOpen(false)}
          mentor={user}
        />
      )}
    </div>
  );
};

export default Profile;
