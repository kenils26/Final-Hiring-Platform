import api from '../utils/api';

export const getCandidateDashboardStats = () => {
  return api.get('/candidate/dashboard/stats');
};

