import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Coins, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { createRequest } from '../../services/requestService';
import { getCreditAccount } from '../../services/creditService';

const CreditBookingModal = ({ isOpen, onClose, mentor, onSuccess }) => {
  const { user } = useAuth();
  const [skillId, setSkillId] = useState('');
  const [message, setMessage] = useState('');
  const [availableCredits, setAvailableCredits] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSkillId('');
    setMessage('');
    setAvailableCredits(null);
    getCreditAccount()
      .then((response) => setAvailableCredits(response.data.availableCredits))
      .catch((error) => {
        toast.error(error.response?.data?.message || 'Unable to load your credit balance');
      });
  }, [isOpen]);

  if (!isOpen || !mentor) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!skillId) {
      toast.error('Choose a skill this mentor teaches');
      return;
    }

    setLoading(true);
    try {
      const response = await createRequest({
        receiver: mentor._id,
        bookingType: 'credit',
        requestedSkill: skillId,
        duration: 30,
        creditCost: 1,
        message: message.trim()
      });
      toast.success(response.message || `Credit session requested from ${mentor.name}`);
      onSuccess?.();
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to request a credit session');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4">
      <button className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} aria-label="Close dialog" />
      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-gray-100 bg-white p-6 text-left shadow-2xl">
        <div className="mb-5 flex items-center justify-between border-b border-gray-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Coins size={21} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Book with 1 credit</h2>
              <p className="text-xs text-gray-500">Learn from {mentor.name}</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="credit-skill" className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-gray-700">
              Skill to learn
            </label>
            <select
              id="credit-skill"
              value={skillId}
              onChange={(event) => setSkillId(event.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              required
            >
              <option value="">Choose a skill</option>
              {(mentor.skillsKnown || []).map((skill) => (
                <option key={skill._id} value={skill._id}>{skill.name}</option>
              ))}
            </select>
            {mentor.skillsKnown?.length === 0 && (
              <p className="mt-1 text-xs text-amber-700">This mentor has no teachable skills listed yet.</p>
            )}
          </div>

          <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-4 text-sm">
            <div className="flex justify-between"><span className="text-gray-600">Duration</span><strong>30 minutes</strong></div>
            <div className="mt-2 flex justify-between"><span className="text-gray-600">Cost</span><strong>1 credit</strong></div>
            <div className="mt-2 flex justify-between border-t border-indigo-100 pt-2">
              <span className="text-gray-600">Available balance</span>
              <strong>{availableCredits === null ? 'Loading…' : `${availableCredits} ${availableCredits === 1 ? 'credit' : 'credits'}`}</strong>
            </div>
            <p className="mt-2 text-xs text-indigo-800">The credit is reserved now and transferred to the mentor after both of you confirm completion.</p>
          </div>

          <div>
            <label htmlFor="credit-message" className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-gray-700">
              Message (optional)
            </label>
            <textarea
              id="credit-message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={500}
              rows={3}
              className="w-full rounded-xl border border-gray-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder={`Tell ${mentor.name} what you hope to learn…`}
            />
          </div>

          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
            <button type="button" onClick={onClose} className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || availableCredits === 0 || availableCredits === null || !mentor.skillsKnown?.length || String(user?._id) === String(mentor._id)}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Coins size={16} /> {loading ? 'Requesting…' : 'Request session'}
            </button>
          </div>
          {availableCredits === 0 && <p className="text-right text-xs font-medium text-rose-600">You need an available credit to book.</p>}
        </form>
      </div>
    </div>
  );
};

export default CreditBookingModal;
