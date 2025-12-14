import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  FaFile, 
  FaDownload, 
  FaBuilding, 
  FaMapMarkerAlt, 
  FaBriefcase,
  FaCalendarAlt,
  FaEnvelope
} from 'react-icons/fa';
import { getOfferLetters } from '../../services/applicationService';
import Loading from '../../components/Loading';
import { getFileUrl } from '../../utils/api';

const OfferLetters = () => {
  const [offerLetters, setOfferLetters] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOfferLetters();
  }, []);

  const loadOfferLetters = async () => {
    try {
      setLoading(true);
      const response = await getOfferLetters();
      if (response.data && response.data.success) {
        setOfferLetters(response.data.data.offerLetters || []);
      }
    } catch (error) {
      console.error('Error loading offer letters:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  if (loading) {
    return <Loading />;
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Offer Letters</h1>
        <p className="text-gray-600">View and download your job offer letters</p>
      </div>

      {offerLetters.length === 0 ? (
        <div className="bg-white rounded-xl shadow p-12 text-center">
          <FaFile className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-700 mb-2">No Offer Letters Yet</h3>
          <p className="text-gray-500">You haven't received any offer letters yet. Keep applying and good luck!</p>
        </div>
      ) : (
        <div className="space-y-6">
          {offerLetters.map((offer) => (
            <div key={offer.id} className="bg-white rounded-xl shadow hover:shadow-lg transition-shadow p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-start space-x-4 flex-1">
                  {offer.job?.companyLogoUrl ? (
                    <img
                      src={offer.job.companyLogoUrl}
                      alt={offer.job.companyName}
                      className="w-16 h-16 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="w-16 h-16 bg-emerald-100 rounded-lg flex items-center justify-center">
                      <FaBuilding className="w-8 h-8 text-emerald-600" />
                    </div>
                  )}
                  <div className="flex-1">
                    <h2 className="text-2xl font-bold text-gray-800 mb-1">
                      {offer.job?.title || 'Job Title'}
                    </h2>
                    <p className="text-lg text-gray-600 mb-3">{offer.job?.companyName || 'Company Name'}</p>
                    <div className="flex flex-wrap gap-4 text-sm text-gray-600 mb-3">
                      {offer.job?.location && (
                        <div className="flex items-center">
                          <FaMapMarkerAlt className="w-4 h-4 mr-2 text-gray-400" />
                          {offer.job.location}
                        </div>
                      )}
                      {offer.job?.jobType && (
                        <div className="flex items-center">
                          <FaBriefcase className="w-4 h-4 mr-2 text-gray-400" />
                          {offer.job.jobType}
                        </div>
                      )}
                      {offer.job?.workMode && (
                        <div className="flex items-center">
                          <span className="px-2 py-1 bg-emerald-100 text-emerald-700 rounded text-xs font-medium">
                            {offer.job.workMode}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center text-sm text-gray-500">
                      <FaCalendarAlt className="w-4 h-4 mr-2" />
                      Offer received on {formatDate(offer.updatedAt)}
                    </div>
                  </div>
                </div>
                <div className="ml-4">
                  <span className="px-4 py-2 bg-emerald-100 text-emerald-700 rounded-full text-sm font-medium">
                    Offer Received
                  </span>
                </div>
              </div>

              {/* Offer Description */}
              {offer.offerDescription && (
                <div className="mb-4 p-4 bg-emerald-50 rounded-lg border border-emerald-200">
                  <h3 className="text-sm font-semibold text-emerald-800 mb-2">Additional Details</h3>
                  <p className="text-emerald-700 whitespace-pre-wrap text-sm">{offer.offerDescription}</p>
                </div>
              )}

              {/* Offer Letter Download */}
              {offer.offerLetterUrl ? (
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
                  <div className="flex items-center space-x-3">
                    <FaFile className="w-5 h-5 text-emerald-600" />
                    <div>
                      <p className="text-sm font-medium text-gray-800">Offer Letter</p>
                      <p className="text-xs text-gray-500">Click to download your offer letter</p>
                    </div>
                  </div>
                  <a
                    href={getFileUrl(offer.offerLetterUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors flex items-center space-x-2"
                  >
                    <FaDownload className="w-4 h-4" />
                    <span>Download</span>
                  </a>
                </div>
              ) : (
                <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                  <p className="text-sm text-gray-600">No offer letter file attached</p>
                </div>
              )}

              {/* View Application Link */}
              <div className="mt-4 pt-4 border-t border-gray-200">
                <Link
                  to={`/applications/${offer.id}`}
                  className="text-emerald-600 hover:text-emerald-700 text-sm font-medium flex items-center space-x-2"
                >
                  <FaEnvelope className="w-4 h-4" />
                  <span>View Full Application Details</span>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default OfferLetters;

