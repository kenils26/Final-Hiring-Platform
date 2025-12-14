import api from '../utils/api';

export const getRecruiterApplications = (params = {}) => {
  return api.get('/recruiter/applications', { params });
};

export const getRecruiterApplication = (id) => {
  return api.get(`/recruiter/applications/${id}`);
};

export const updateApplicationStatus = (id, status) => {
  return api.put(`/recruiter/applications/${id}/status`, { status });
};

export const acceptCandidateWithOffer = (id, offerLetterFile, description) => {
  const formData = new FormData();
  if (offerLetterFile) {
    formData.append('offerLetter', offerLetterFile);
  }
  // Always append description, even if empty (backend will handle null)
  formData.append('description', description || '');
  return api.post(`/recruiter/applications/${id}/accept-with-offer`, formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
};







