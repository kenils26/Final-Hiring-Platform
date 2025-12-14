const { JobApplication, Job, Candidate, Interview, AptitudeTest, TestSubmission, Recruiter, Education, Experience, Skill } = require('../models');
const { Op } = require('sequelize');

// Get candidate dashboard statistics
const getDashboardStats = async (req, res) => {
  try {
    const candidate = await Candidate.findOne({ where: { userId: req.user.id } });

    if (!candidate) {
      return res.status(404).json({
        success: false,
        message: 'Candidate profile not found'
      });
    }

    // Calculate date ranges
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    // Get all applications for this candidate
    const allApplications = await JobApplication.findAll({
      where: { candidateId: candidate.id },
      attributes: ['id', 'status', 'appliedAt', 'jobId'],
      include: [
        {
          model: Job,
          as: 'job',
          attributes: ['id', 'title', 'companyName']
        }
      ],
      order: [['appliedAt', 'DESC']]
    });

    // Calculate application metrics
    const totalApplications = allApplications.length;
    const applicationsThisWeek = allApplications.filter(app => 
      new Date(app.appliedAt) >= startOfWeek
    ).length;

    // Application status counts
    const applicationStatusCounts = {
      Applied: 0,
      'Under Review': 0,
      Interview: 0,
      Offer: 0,
      Rejected: 0
    };

    allApplications.forEach(app => {
      if (applicationStatusCounts.hasOwnProperty(app.status)) {
        applicationStatusCounts[app.status]++;
      }
    });

    // Get test submissions for this candidate
    const allTestSubmissions = await TestSubmission.findAll({
      where: { candidateId: candidate.id },
      attributes: ['id', 'isPassed', 'score', 'submittedAt', 'testId'],
      include: [
        {
          model: AptitudeTest,
          as: 'test',
          attributes: ['id', 'jobId'],
          include: [
            {
              model: Job,
              as: 'job',
              attributes: ['id', 'title', 'companyName']
            }
          ]
        }
      ]
    });

    const testsCompleted = allTestSubmissions.length;
    const testsPassed = allTestSubmissions.filter(sub => sub.isPassed === true).length;
    const testsFailed = allTestSubmissions.filter(sub => sub.isPassed === false).length;
    const passRate = testsCompleted > 0 && (testsPassed + testsFailed) > 0
      ? parseFloat(((testsPassed / (testsPassed + testsFailed)) * 100).toFixed(1))
      : 0;

    // Get interviews for this candidate
    const allInterviews = await Interview.findAll({
      where: { candidateId: candidate.id },
      attributes: ['id', 'interviewDate', 'interviewTime', 'status', 'jobId'],
      include: [
        {
          model: Job,
          as: 'job',
          attributes: ['id', 'title', 'companyName']
        }
      ],
      order: [['interviewDate', 'ASC'], ['interviewTime', 'ASC']]
    });

    const totalInterviews = allInterviews.length;
    const upcomingInterviews = allInterviews.filter(interview => {
      if (!interview.interviewDate) return false;
      const [hours, minutes] = (interview.interviewTime || '00:00').split(':').map(Number);
      const interviewDateTime = new Date(interview.interviewDate);
      interviewDateTime.setHours(hours, minutes, 0, 0);
      return interviewDateTime >= now && interview.status === 'Scheduled';
    }).length;

    // Get offers
    const offers = allApplications.filter(app => app.status === 'Offer');
    const offersReceived = offers.length;
    const offerStatus = offersReceived > 0 ? 'Pending decision' : 'No offers yet';

    // Weekly activity (applications and responses)
    const weeklyActivity = [];
    const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    
    for (let i = 0; i < 7; i++) {
      const dayStart = new Date(startOfWeek);
      dayStart.setDate(startOfWeek.getDate() + i);
      dayStart.setHours(0, 0, 0, 0);
      
      const dayEnd = new Date(dayStart);
      dayEnd.setHours(23, 59, 59, 999);

      const dayApplications = allApplications.filter(app => {
        const appliedDate = new Date(app.appliedAt);
        return appliedDate >= dayStart && appliedDate <= dayEnd;
      }).length;

      // Responses = status changes (excluding initial 'Applied')
      const dayResponses = allApplications.filter(app => {
        const updatedDate = new Date(app.updatedAt);
        return updatedDate >= dayStart && updatedDate <= dayEnd && app.status !== 'Applied';
      }).length;

      weeklyActivity.push({
        day: daysOfWeek[dayStart.getDay()],
        applications: dayApplications,
        responses: dayResponses
      });
    }

    // Upcoming events (interviews, test dates, offer deadlines)
    const upcomingEvents = [];
    
    // Add upcoming interviews
    const upcomingInterviewsList = allInterviews
      .filter(interview => {
        if (!interview.interviewDate) return false;
        const [hours, minutes] = (interview.interviewTime || '00:00').split(':').map(Number);
        const interviewDateTime = new Date(interview.interviewDate);
        interviewDateTime.setHours(hours, minutes, 0, 0);
        return interviewDateTime >= now && interview.status === 'Scheduled';
      })
      .slice(0, 5)
      .map(interview => {
        const [hours, minutes] = (interview.interviewTime || '00:00').split(':').map(Number);
        const interviewDateTime = new Date(interview.interviewDate);
        interviewDateTime.setHours(hours, minutes, 0, 0);
        return {
          type: 'Interview',
          title: `Interview - ${interview.job?.companyName || 'Company'}`,
          date: interview.interviewDate,
          time: interview.interviewTime,
          datetime: interviewDateTime
        };
      });

    // Add test dates from jobs
    const jobsWithTests = await Job.findAll({
      where: {
        id: { [Op.in]: allApplications.map(app => app.jobId).filter(Boolean) },
        testDate: { [Op.ne]: null }
      },
      attributes: ['id', 'title', 'testDate', 'testStartTime', 'testEndTime', 'companyName']
    });

    const upcomingTests = jobsWithTests
      .filter(job => {
        if (!job.testDate) return false;
        const testDate = new Date(job.testDate);
        if (job.testStartTime) {
          const [hours, minutes] = job.testStartTime.split(':').map(Number);
          testDate.setHours(hours, minutes, 0, 0);
        }
        return testDate >= now;
      })
      .slice(0, 3)
      .map(job => {
        const testDate = new Date(job.testDate);
        if (job.testStartTime) {
          const [hours, minutes] = job.testStartTime.split(':').map(Number);
          testDate.setHours(hours, minutes, 0, 0);
        }
        return {
          type: 'Test',
          title: `Coding Test - ${job.companyName || 'Company'}`,
          date: job.testDate,
          time: job.testStartTime || 'TBD',
          datetime: testDate
        };
      });

    // Add offer deadlines (if any)
    const upcomingOffers = offers
      .filter(app => {
        // Assume offer has 7 days to respond (can be customized)
        const offerDate = new Date(app.updatedAt);
        const deadline = new Date(offerDate);
        deadline.setDate(deadline.getDate() + 7);
        return deadline >= now;
      })
      .slice(0, 2)
      .map(app => {
        const offerDate = new Date(app.updatedAt);
        const deadline = new Date(offerDate);
        deadline.setDate(deadline.getDate() + 7);
        return {
          type: 'Offer',
          title: `Offer Decision Deadline - ${app.job?.companyName || 'Company'}`,
          date: deadline.toISOString().split('T')[0],
          time: '5:00 PM',
          datetime: deadline
        };
      });

    // Combine and sort all events
    upcomingEvents.push(...upcomingInterviewsList, ...upcomingTests, ...upcomingOffers);
    upcomingEvents.sort((a, b) => a.datetime - b.datetime);
    upcomingEvents.splice(5); // Keep only top 5

    // Recent activity (last 5 activities)
    const recentActivity = [];
    
    // Add recent applications
    allApplications.slice(0, 3).forEach(app => {
      recentActivity.push({
        type: 'application',
        action: `Applied to ${app.job?.companyName || 'Company'} - ${app.job?.title || 'Job'}`,
        timestamp: new Date(app.appliedAt),
        icon: 'briefcase'
      });
    });

    // Add recent test completions
    allTestSubmissions.slice(0, 2).forEach(sub => {
      recentActivity.push({
        type: 'test',
        action: `Completed coding test for ${sub.test?.job?.companyName || 'Company'}`,
        timestamp: new Date(sub.submittedAt),
        icon: 'clipboard'
      });
    });

    // Add recent interviews (sorted by creation date)
    const sortedInterviews = [...allInterviews].sort((a, b) => 
      new Date(b.createdAt) - new Date(a.createdAt)
    );
    sortedInterviews.slice(0, 2).forEach(interview => {
      recentActivity.push({
        type: 'interview',
        action: `Interview scheduled with ${interview.job?.companyName || 'Company'}`,
        timestamp: new Date(interview.createdAt || interview.updatedAt),
        icon: 'video'
      });
    });

    // Add offers
    offers.slice(0, 1).forEach(app => {
      recentActivity.push({
        type: 'offer',
        action: `Offer received from ${app.job?.companyName || 'Company'}`,
        timestamp: new Date(app.updatedAt),
        icon: 'trophy'
      });
    });

    // Sort by timestamp and take top 5
    recentActivity.sort((a, b) => b.timestamp - a.timestamp);
    recentActivity.splice(5);

    // Calculate profile completeness
    let profileCompleteness = 0;
    const profileItems = [];
    
    // Check resume
    if (candidate.resumeUrl) {
      profileCompleteness += 30;
      profileItems.push({ label: 'Resume uploaded', completed: true });
    } else {
      profileItems.push({ label: 'Resume uploaded', completed: false });
    }

    // Check skills
    const skills = await Skill.findAll({
      where: { candidateId: candidate.id }
    });
    if (skills.length > 0) {
      profileCompleteness += 20;
      profileItems.push({ label: 'Skills added', completed: true });
    } else {
      profileItems.push({ label: 'Skills added', completed: false });
    }

    // Check education
    const educations = await Education.findAll({
      where: { candidateId: candidate.id }
    });
    if (educations.length > 0) {
      profileCompleteness += 25;
      profileItems.push({ label: 'Education added', completed: true });
    } else {
      profileItems.push({ label: 'Education added', completed: false });
    }

    // Check experience
    const experiences = await Experience.findAll({
      where: { candidateId: candidate.id }
    });
    if (experiences.length > 0) {
      profileCompleteness += 25;
      profileItems.push({ label: 'Experience added', completed: true });
    } else {
      profileItems.push({ label: 'Experience added', completed: false });
    }

    // Format recent activity with relative time
    const formatRelativeTime = (timestamp) => {
      const seconds = Math.floor((now - timestamp) / 1000);
      if (seconds < 60) return `${seconds} seconds ago`;
      const minutes = Math.floor(seconds / 60);
      if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
      const days = Math.floor(hours / 24);
      if (days < 7) return `${days} ${days === 1 ? 'day' : 'days'} ago`;
      const weeks = Math.floor(days / 7);
      return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} ago`;
    };

    const formattedRecentActivity = recentActivity.map(activity => ({
      ...activity,
      time: formatRelativeTime(activity.timestamp)
    }));

    // Format upcoming events
    const formatDate = (dateString) => {
      if (!dateString) return 'N/A';
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    const formattedUpcomingEvents = upcomingEvents.map(event => ({
      title: event.title,
      date: formatDate(event.date),
      time: event.time
    }));

    res.json({
      success: true,
      data: {
        metrics: {
          totalApplications,
          applicationsThisWeek,
          testsCompleted,
          passRate,
          interviews: totalInterviews,
          upcomingInterviews,
          offersReceived,
          offerStatus
        },
        applicationStatusCounts,
        weeklyActivity,
        upcomingEvents: formattedUpcomingEvents,
        recentActivity: formattedRecentActivity,
        profileCompleteness,
        profileItems
      }
    });
  } catch (error) {
    console.error('Get candidate dashboard stats error:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error fetching dashboard statistics',
      error: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
};

module.exports = {
  getDashboardStats
};

