import axios, { AxiosInstance } from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 60000,
});

// ── Read cache ────────────────────────────────────────────────────────────────
// Public, read-mostly GETs are served from memory for a short time and de-duplicated while in
// flight, so navigating back and forth (or React double-effects) doesn't hit the network again.
// Keyed per user (Authorization header) and cleared by ANY write, so own changes show immediately.
const CACHEABLE = [/^\/courses\/?(\?|$)/, /^\/courses\/meta\//, /^\/courses\/[^/]+$/, /^\/paths(\/|\?|$)/, /^\/users\/instructors/,
  /^\/users\/public\//, /^\/community\/courses\//, /^\/recommendations\//, /^\/agencies/, /^\/categories/];
const READ_TTL_MS = 45_000;
const readCache = new Map<string, { at: number; res: any }>();
const inflight = new Map<string, Promise<any>>();
const baseAdapter = axios.getAdapter(api.defaults.adapter as any);
api.defaults.adapter = async (config: any) => {
  const method = (config.method || 'get').toLowerCase();
  if (method !== 'get') {
    readCache.clear();
    return baseAdapter(config);
  }
  const url: string = config.url || '';
  if (!CACHEABLE.some(r => r.test(url))) return baseAdapter(config);
  const auth = (config.headers?.Authorization || config.headers?.get?.('Authorization') || '') as string;
  const key = `${auth}|${url}|${JSON.stringify(config.params || {})}`;
  const hit = readCache.get(key);
  if (hit && Date.now() - hit.at < READ_TTL_MS) return { ...hit.res, config };
  let p = inflight.get(key);
  if (!p) {
    p = baseAdapter(config).then(res => {
      readCache.set(key, { at: Date.now(), res: { ...res } });
      if (readCache.size > 200) readCache.delete(readCache.keys().next().value as string);
      return res;
    }).finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  const res = await p;
  return { ...res, config };
};
/** Drop cached reads (e.g. on logout / account switch). */
export const clearReadCache = () => { readCache.clear(); inflight.clear(); };

// Token injection
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Token refresh
api.interceptors.response.use(
  (res) => res,
  async (err) => {

    // 
    const { config } = err;
    
    // Retry on timeout for GET requests (idempotent)
    if (err.code === 'ECONNABORTED' && config.method === 'get' && !config.__retryCount) {
      config.__retryCount = 1;
      console.warn(`Retrying ${config.url} after timeout...`);
      return api(config);
    }

    const original = err.config;
    if (err.response?.status === 401 && !original._retry) {

      original._retry = true;
      const refresh = localStorage.getItem('refresh_token');
      if (refresh) {
        try {
          const resp = await axios.post(`${BASE_URL}/auth/refresh`, {}, {
            headers: { Authorization: `Bearer ${refresh}` },
          });
          const { access_token } = resp.data;
          localStorage.setItem('access_token', access_token);
          original.headers.Authorization = `Bearer ${access_token}`;
          return api(original);
        } catch {
          localStorage.clear();
          window.location.href = '/auth/signin';
        }
      }
    }
    return Promise.reject(err);
  }
);

api.interceptors.response.use(
  (res) => {
    // Unwrap standard API wrapper: { success, message, timestamp?, data }
    const payload = res.data;
    if (
      payload &&
      typeof payload === 'object' &&
      !Array.isArray(payload) &&
      'success' in payload &&
      'data' in payload
    ) {
      res.data = payload.data;
    }
    return res;
  },
  async (err) => {
    const { config } = err;

    // Retry on timeout for GET requests (idempotent)
    if (err.code === 'ECONNABORTED' && config.method === 'get' && !config.__retryCount) {
      config.__retryCount = 1;
      console.warn(`Retrying ${config.url} after timeout...`);
      return api(config);
    }

    const original = err.config;
    if (err.response?.status === 401 && !original._retry) {
      original._retry = true;
      const refresh = localStorage.getItem('refresh_token');
      if (refresh) {
        try {
          const resp = await axios.post(`${BASE_URL}/auth/refresh`, {}, {
            headers: { Authorization: `Bearer ${refresh}` },
          });
          const { access_token } = resp.data;
          localStorage.setItem('access_token', access_token);
          original.headers.Authorization = `Bearer ${access_token}`;
          return api(original);
        } catch {
          localStorage.clear();
          window.location.href = '/auth/signin';
        }
      }
    }
    return Promise.reject(err);
  }
);


// ─── AUTH ─────────────────────────────────────────
export const authApi = {
  signup:             (data: any)          => api.post('/auth/signup', data),
  verifySignup: (data: any)                => api.post('/auth/signup/verify-signup', data),
  resendVerificationCode: (data: any)      => api.post('/auth/signup/resend', data),
  signin:             (data: any)          => api.post('/auth/signin', data),
  getOAuthProviders:  ()                   => api.get('/auth/oauth/providers'),
  getOAuthUrl:  (provider: string)         => api.get(`/auth/oauth/${provider}`),
  getMe:              ()                   => api.get('/auth/me'),
  signout:            ()                   => api.post('/auth/signout'),
  forgotPassword:     (email: string)      => api.post('/auth/forgot-password', { email }),
  resetPassword: (data: { token: string; email_code: string; new_password: string }) =>
    api.post('/auth/reset-password', data),

  resendResetCode: (data: { token: string }) =>
    api.post('/auth/forgot-password/resend', data),

  changePassword:     (data: any)          => api.post('/auth/change-password', data),
  refreshToken:       (token: string)      => api.post('/auth/refresh', {}, { headers: { Authorization: `Bearer ${token}` } }),
  // resendVerification: ()                => api.post('/auth/resend-verification'),
  // resendVerificationCode: ()            => api.post('/auth/resend'),
  me:                 ()                   => api.get('/auth/me'),
  
};

// ─── USERS ────────────────────────────────────────
export const usersApi = {
  getProfile:       () => api.get('/users/profile'),
  updateProfile:    (data: any) => api.put('/users/profile', data),
  uploadAvatar:     (file: File)                => {
    const fd = new FormData(); fd.append('file', file);
    return api.post('/users/profile/avatar', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  getPublicProfile: (username: string)          => api.get(`/users/public/${username}`),
  getPublicCourses: (username: string)          => api.get(`/users/public/${username}/courses`),
  listInstructors:  (params?: any)              => api.get('/users/instructors', {params}),
  listUsers:        (params?: any)              => api.get('/users/', { params }),
  getUser:          (id: number)                => api.get(`/users/${id}`),
  adminUpdateUser:  (id: number, data: any)     => api.put(`/users/${id}/admin`, data),
  toggleActive:     (id: number)                => api.post(`/users/${id}/toggle-active`),
  assignRole:       (id: number, role: string)  => api.post(`/users/${id}/assign-role`, null, { params: { role_name: role } }),
  removeRole:       (id: number, role: string)  => api.delete(`/users/${id}/remove-role/${role}`),
};

// ─── COURSES ──────────────────────────────────────
export const coursesApi = {
  list:             (params?: any)              => api.get('/courses/', { params }),
  get:              (idOrSlug: string | number) => api.get(`/courses/${idOrSlug}`),
  create:           (data: any) => api.post('/courses/', data),
  update:           (id: number, data: any)    => api.put(`/courses/${id}`, data),
  delete:           (id: number)                => api.delete(`/courses/${id}`),
  submitForApproval:(id: number)                => api.post(`/courses/${id}/submit-for-approval`),
  approve:          (id: number, data: any)    => api.post(`/courses/${id}/approve`, data),
  uploadThumbnail:  (id: number, file: File)   => {
    const fd = new FormData(); fd.append('file', file);
    return api.post(`/courses/${id}/upload-thumbnail`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  uploadContent:    (courseId: number, topicId: number, file: File)     => {
    const fd = new FormData(); fd.append('file', file);
    return api.post(`/courses/${courseId}/topics/${topicId}/upload-content`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  getTopicContent:  (courseId: number, topicId: number) => api.get(`/courses/${courseId}/topics/${topicId}/content`),
  // Text content
  addTextContent:   (courseId: number, topicId: number, data: any)      =>
    api.post(`/courses/${courseId}/topics/${topicId}/content/text`, data),
  updateTextContent:(courseId: number, topicId: number, contentId: number, data: { title?: string; body?: string }) =>
    api.patch(`/courses/${courseId}/topics/${topicId}/content/${contentId}/text`, data),
  deleteContent:    (courseId: number, topicId: number, contentId: number) =>
    api.delete(`/courses/${courseId}/topics/${topicId}/content/${contentId}`),
  reorderContent:   (courseId: number, topicId: number, items: { id: number; order_index: number }[]) =>
    api.put(`/courses/${courseId}/topics/${topicId}/content/reorder`, items),
  // Lessons
  createLesson:           (courseId: number, data: any) => api.post(`/courses/${courseId}/lessons`, data),
  updateLesson:           (courseId: number, lessonId: number, data: any)   => api.put(`/courses/${courseId}/lessons/${lessonId}`, data),
  deleteLesson:           (courseId: number, lessonId: number)               => api.delete(`/courses/${courseId}/lessons/${lessonId}`),
  getLessonAssessments:   (courseId: number, lessonId: number)               => api.get(`/courses/${courseId}/lessons/${lessonId}/assessments`),
  // Topics
  createTopic:  (courseId: number, data: any)      => api.post(`/courses/${courseId}/topics`, data),
  updateTopic:  (courseId: number, topicId: number, data: any)              => api.put(`/courses/${courseId}/topics/${topicId}`, data),
  deleteTopic:  (courseId: number, topicId: number)=> api.delete(`/courses/${courseId}/topics/${topicId}`),
  // Feedback
  submitFeedback: (courseId: number, data: any)    => api.post(`/courses/${courseId}/feedback`, data),
  // Meta
  getCategories: () => api.get('/courses/meta/categories'),
  getTags:       () => api.get('/courses/meta/tags'),
};

// ─── ENROLLMENTS ─────────────────────────────────
export const enrollmentsApi = {
  enroll:           (courseId: number)  => api.post('/enrollments/enroll', { course_id: courseId }),
  enrollPath:       (pathId: number)    => api.post(`/enrollments/enroll-path/${pathId}`),
  myCourses:        ()                  => api.get('/enrollments/my-courses'),
  myPaths:          ()                  => api.get('/enrollments/my-paths'),
  markProgress:     (topicId: number, completed = true)          => api.post('/enrollments/progress', { topic_id: topicId, completed }),
  myCertificates:   ()                  => api.get('/enrollments/certificates'),
};

// ─── QUIZZES (topic-level interactive) ───────────
// Backend routes (prefix /quizzes):
//   GET  /topic/{topic_id}          – get quiz for a topic (student, no answers)
//   POST /{quiz_id}/attempt         – submit an attempt  ← FIX: was "/submit"
//   POST /topic/{topic_id}          – create quiz (creator)
//   PUT  /{quiz_id}                 – update quiz (creator)
//   DELETE /{quiz_id}               – delete quiz
//   POST /topic/{topic_id}/ai-generate – AI-generate questions
//   GET  /{quiz_id}/attempts        – list attempts (staff)
export const quizzesApi = {
  getForTopic:    (topicId: number) => api.get(`/quizzes/topic/${topicId}`),
  // FIX: endpoint is /{quiz_id}/attempt, not /{quiz_id}/submit
  submitAttempt:  (quizId: number, data: { answers: { question_id: number; response: string }[] }) =>
    api.post(`/quizzes/${quizId}/attempt`, data),
  create:         (topicId: number, data: any)              => api.post(`/quizzes/topic/${topicId}`, data),
  update:         (quizId: number, data: any)               => api.put(`/quizzes/${quizId}`, data),
  delete:         (quizId: number) => api.delete(`/quizzes/${quizId}`),
  aiGenerate:     (topicId: number, params?: { count?: number; question_types?: string }) =>
    api.post(`/quizzes/topic/${topicId}/ai-generate`, null, { params }),
  listAttempts:   (quizId: number) => api.get(`/quizzes/${quizId}/attempts`),
  getAttempt:     (attemptId: number)                       => api.get(`/quizzes/attempt/${attemptId}`),
  aiGradeAttempt: (attemptId: number)                       => api.post(`/quizzes/attempt/${attemptId}/ai-grade`),
};

// ─── PROJECTS (course-level) ─────────────────────
// Backend routes (prefix /projects):
//   GET  /course/{course_id}              – list briefs (creator uses this too)
//   POST /course/{course_id}              – create brief (creator/admin)
//   PUT  /{project_id}                    – update brief (creator/admin)
//   DELETE /{project_id}                  – soft-delete (creator/admin)
//   POST /{project_id}/submit             – submit (student, multipart)
//   GET  /submissions/my                  – student's own submissions
//   GET  /submissions/{id}                – detail
//   POST /submissions/{id}/ai-grade       – AI grade
//   POST /submissions/{id}/tutor-review   – tutor review
//   GET  /course/{course_id}/all-submissions – staff view all
//   GET  /submissions/{id}/download       – download file
export const projectsApi = {
  // Brief CRUD (creator/admin)
  listForCourse:  (courseId: number)           => api.get(`/projects/course/${courseId}`),
  create:         (courseId: number, data: any)    => api.post(`/projects/course/${courseId}`, data),
  update:         (projectId: number, data: any)   => api.put(`/projects/${projectId}`, data),
  delete:         (projectId: number)          => api.delete(`/projects/${projectId}`),

  // Student submission — POST /{project_id}/submit with FormData
  submit:         (projectId: number, formData: FormData)              =>
    api.post(`/projects/${projectId}/submit`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),

  // FIX: was "MyAssessments" (wrong name, wrong endpoint). Backend: GET /projects/submissions/my
  mySubmissions:  (courseId?: number) => api.get('/projects/submissions/my', { params: { course_id: courseId } }),

  // Submission views
  getSubmission:       (submissionId: number)  => api.get(`/projects/submissions/${submissionId}`),
  allCourseSubmissions:(courseId: number, params?: any) => api.get(`/projects/course/${courseId}/all-submissions`, { params }),

  // Grading
  aiGrade:        (submissionId: number)       => api.post(`/projects/submissions/${submissionId}/ai-grade`),
  tutorReview:    (submissionId: number, data: any) => api.post(`/projects/submissions/${submissionId}/tutor-review`, data),

  // Download
  downloadUrl:    (submissionId: number)       => `${BASE_URL}/projects/submissions/${submissionId}/download`,
};

// ─── CERTIFICATES ───────────────────────────────
export const certificatesApi = {
  pdf:    (id: number)     => api.get(`/certificates/${id}/pdf`, { responseType: 'blob' }),
  verify: (number: string) => api.get(`/certificates/verify/${encodeURIComponent(number)}`),
};

// ─── COMMUNITY & RECOMMENDATIONS ──────────────────
export const communityApi = {
  engagement: (courseId: number) => api.get(`/community/courses/${courseId}`),
  like:       (courseId: number) => api.post(`/community/courses/${courseId}/like`),
  comments:   (courseId: number, page = 1) => api.get(`/community/courses/${courseId}/comments`, { params: { page } }),
  postComment:(courseId: number, data: { rating: number; comment?: string }) => api.post(`/community/courses/${courseId}/comments`, data),
  deleteComment: (id: number) => api.delete(`/community/comments/${id}`),
  recommended: (params?: { limit?: number; similar_to?: number }) => api.get('/recommendations/courses', { params }),
};

// ─── PAYOUTS ─────────────────────────────────────
export const payoutsApi = {
  summary:   ()                  => api.get('/payouts/summary'),
  banks:     ()                  => api.get('/payouts/banks'),
  resolve:   (data: any)         => api.post('/payouts/account/resolve', data),
  saveAccount: (data: any)       => api.put('/payouts/account', data),
  setAuto:   (auto_payout: boolean) => api.patch('/payouts/account', { auto_payout }),
  withdraw:  (amount?: number)   => api.post('/payouts/withdraw', amount ? { amount } : {}),
  adminList: (status?: string)   => api.get('/payouts/admin/list', { params: status ? { status } : {} }),
  adminApprove: (id: number)     => api.post(`/payouts/admin/${id}/approve`),
  adminReject:  (id: number, reason?: string) => api.post(`/payouts/admin/${id}/reject`, { reason }),
  adminFreeze:  (userId: number, frozen: boolean, reason?: string) => api.post(`/payouts/admin/accounts/${userId}/freeze`, { frozen, reason }),
  adminRunAuto: ()               => api.post('/payouts/admin/run-auto'),
  adminSettings: ()              => api.get('/payouts/admin/settings'),
  adminSaveSettings: (data: any) => api.put('/payouts/admin/settings', data),
  adminPayments: (status = 'successful') => api.get('/payouts/admin/payments', { params: { status } }),
  adminRefund: (id: number, data: { reason?: string; gateway_refund?: boolean; force?: boolean }) => api.post(`/payouts/admin/payments/${id}/refund`, data),
};

// ─── ATTENDANCE ──────────────────────────────────
export const attendanceApi = {
  invitable:            (params: { course_id?: number; path_id?: number; q?: string; limit?: number }) => api.get('/attendance/invitable', { params }),
  generateCode:         (scheduleId: number)   => api.post(`/attendance/schedules/${scheduleId}/generate-code`),
  selfCheckIn:          (data: { schedule_id: number; check_in_code: string }) => api.post('/attendance/self-check-in', data),
  markAttendance:       (scheduleId: number, records: any[])            =>
    api.post(`/attendance/schedule/${scheduleId}/mark`, { schedule_id: scheduleId, records }),
  getSchedule:          (id: number)           => api.get(`/attendance/schedule/${id}`),
  roster:               (scheduleId: number)   => api.get(`/attendance/schedule/${scheduleId}/roster`),
  mySessions:           ()                     => api.get('/attendance/sessions/mine'),
  pathSchedules:        (pathId: number)       => api.get(`/attendance/path/${pathId}/schedules`),
  updateSchedule:       (id: number, data: any) => api.put(`/attendance/schedules/${id}`, data),
  getScheduleAttendance:(scheduleId: number)   => api.get(`/attendance/schedules/${scheduleId}`),
  myAttendance:         (courseId: number)     => api.get('/attendance/my-attendance', { params: { course_id: courseId } }),
  liveRoom:             (scheduleId: number)   => api.get(`/attendance/schedules/${scheduleId}/room`),
  courseSchedules:      (courseId: number)     => api.get(`/attendance/course/${courseId}/schedules`),
  createSchedule:       (data: any)            => api.post('/attendance/schedules', data),
};

// ─── PATHS ────────────────────────────────────────
/*
export const pathsApi = {
  list:       (params?: any)                   => api.get('/paths/', { params }),
  get:        (id: number)                     => api.get(`/paths/${id}`),
  create:     (data: any)  => api.post('/paths/', data),
  update:     (id: number, data: any)          => api.put(`/paths/${id}`, data),
  delete:     (id: number)                     => api.delete(`/paths/${id}`),
  addCourse:  (pathId: number, courseId: number) => api.post(`/paths/${pathId}/courses/${courseId}`),
  removeCourse:(pathId: number, courseId: number) => api.delete(`/paths/${pathId}/courses/${courseId}`),
};
*/
// services/api.ts
/**
 * API service updates — add slug-based path endpoints
 * Add these to your existing api.ts file
 */

/*
export const pathsApi = {
  list: (params?: any) => api.get('/paths/', { params }),

  // NEW: Get by slug (primary public endpoint)
  getBySlug: (slug: string) => api.get(`/paths/by-slug/${slug}`),

  // Keep for admin/backward compatibility
  // get: (id: number) => api.get(`/paths/${id}`),
  get: (slugOrId: string | number) => axios.get(`/paths/${slugOrId}/`),

  create: (data: any) => api.post('/paths/', data),
  update: (id: number, data: any) => api.put(`/paths/${id}`, data),
  delete: (id: number) => api.delete(`/paths/${id}`),
  addCourse: (pathId: number, courseId: number) => 
    api.post(`/paths/${pathId}/courses/${courseId}`),
  removeCourse: (pathId: number, courseId: number) => 
    api.delete(`/paths/${pathId}/courses/${courseId}`),
};
*/

// v3
export const pathsApi = {
  list: (params?: any) => api.get('/paths/', { params }),

  // Primary public endpoint
  getBySlug: (slug: string) => api.get(`/paths/by-slug/${slug}`),

  // Admin / backward-compat — was broken because it used raw axios
  get: (slugOrId: string | number) => api.get(`/paths/${slugOrId}`),

  create: (data: any) => api.post('/paths/', data),
  update: (id: number, data: any) => api.put(`/paths/${id}`, data),
  delete: (id: number) => api.delete(`/paths/${id}`),
  addCourse: (pathId: number, courseId: number) => 
    api.post(`/paths/${pathId}/courses/${courseId}`),
  removeCourse: (pathId: number, courseId: number) => 
    api.delete(`/paths/${pathId}/courses/${courseId}`),
};


// Also update your router to use slug:
// In your React Router config:
// <Route path="/paths/:slug" element={<PathDetail />} />
// NOT: <Route path="/paths/:id" element={<PathDetail />} />

// ─── ASSESSMENTS (Lesson-level) ───────────────────
/*
export const assessmentsApi = {
  list:          (courseId: number)            => api.get(`/assessments/course/${courseId}`),
  get:           (id: number)                  => api.get(`/assessments/${id}`),
  getForLesson: (courseId: number, lessonId: number) => api.get(`/assessments/course/${courseId}/lessons/${lessonId}`),
  create:        (data: any)                   => api.post('/assessments/', data),
  update:        (id: number, data: any)       => api.put(`/assessments/${id}`, data),
  delete:        (id: number)                  => api.delete(`/assessments/${id}`),
  submit:        (data: any)                   => api.post('/assessments/submit', data),
  mySubmissions: (courseId?: number)           => api.get('/assessments/submissions/my', { params: { course_id: courseId } }),
  getSubmission: (id: number)                  => api.get(`/assessments/submissions/${id}`),
  grade:         (data: any)                   => api.post('/assessments/grade', data),
  aiGrade:       (submissionId: number)        => api.post(`/assessments/submissions/${submissionId}/ai-grade`),
  aiGenerate:    (courseId: number, lessonId: number, params?: { count?: number; question_types?: string }) =>
    api.post(`/assessments/course/${courseId}/lessons/${lessonId}/ai-generate`, null, { params }),
  courseSubmissions: (courseId: number, type?: string) =>
    api.get(`/assessments/course/${courseId}/all-submissions`, { params: { assessment_type: type } }),
};
*/

export const assessmentsApi = {
  getForLesson: (lessonId: number) =>
    api.get(`/lesson-assessments/lesson/${lessonId}`),
 
  create: (payload: Record<string, unknown>) =>
    api.post('/lesson-assessments/', payload),
 
  update: (id: number, payload: Record<string, unknown>) =>
    api.put(`/lesson-assessments/${id}`, payload),
 
  delete: (id: number) =>
    api.delete(`/lesson-assessments/${id}`),
 
  aiGenerate: (id: number, params: { count: number; question_types: string }) =>
    api.post(`/lesson-assessments/${id}/ai-generate-questions`, null, { params }),
 
  get: (id: number) =>
    api.get(`/lesson-assessments/${id}`),

  mySubmissions: (courseId?: number, assessmentType?: string) =>
    api.get('/lesson-assessments/submissions/my', {
      params: { course_id: courseId, assessment_type: assessmentType },
    }),
  
  submit: (payload: {
    assessment_id: number;
    answers: { question_id: number; response: string }[];
  }) => api.post('/assessments/submit', payload),

  grade: (payload: {
    submission_id: number;
    score: number;
    tutor_feedback: string;
  }) => api.post('/assessments/grade', payload),

};

// ─── PAYMENTS ────────────────────────────────────
export const paymentsApi = {

  initiate:        (data: any)        => api.post('/payments/initiate', data),
  verify:          (txRef: string)    => api.post('/payments/verify', { tx_ref: txRef }),
  history:         () => api.get('/payments/history'),
  validateDiscount:(data: any)        => api.post('/payments/discounts/validate', data),
  createDiscount:  (data: any)        => api.post('/payments/discounts', data),
  listDiscounts:   () => api.get('/payments/discounts'),
  deleteDiscount:  (id: number)       => api.delete(`/payments/discounts/${id}`),
  adminRevenue:    (params?: any)     => api.get('/payments/admin/revenue', { params }),
  listPlans:       (params?: any)     => api.get('/payments/plans', { params }),
  createPlan:      (data: any)        => api.post('/payments/plans', data),
  myPayments:      () => api.get('/payments/my-payments'),
};

// ─── ADMIN ────────────────────────────────────────
export const adminApi = {
  dashboard:          ()                       => api.get('/admin/dashboard'),
  getBrand:           ()                       => api.get('/admin/brand'),
  updateBrand:        (data: any)              => api.put('/admin/brand', data),
  listCategories:     (params?: any)           => api.get('/admin/categories', { params }),
  setCreatorPlan:     (userId: number, data: { plan: string; expires_at?: string | null }) => api.put(`/admin/users/${userId}/creator-plan`, data),
  restoreCategory:    (id: number)             => api.post(`/admin/categories/${id}/restore`),
  createCategory:     (data: any)              => api.post('/admin/categories', data),
  updateCategory:     (id: number, data: any)  => api.put(`/admin/categories/${id}`, data),
  deleteCategory:     (id: number)             => api.delete(`/admin/categories/${id}`),
  createTag:          (data: any)              => api.post('/admin/tags', data),
  listTeamRequests:   (status?: string)        => api.get('/admin/team-requests', { params: { status } }),
  reviewTeamRequest:  (id: number, data: any)  => api.post(`/admin/team-requests/${id}/review`, data),
  sendInvite:         (data: any)              => api.post('/admin/invites', data),
  listInvites:        ()                       => api.get('/admin/invites'),
  sendBroadcast:      (data: any)              => api.post('/admin/broadcasts', data),
  listBroadcasts:     ()                       => api.get('/admin/broadcasts'),
  assignTutor:        (data: any)              => api.post('/admin/tutor-assignments', data),
  unassignTutor:      (id: number)             => api.delete(`/admin/tutor-assignments/${id}`),
  listTutorAssignments:(params?: any)          => api.get('/admin/tutor-assignments', { params }),
  createSchedule:     (data: any)              => api.post('/admin/schedules', data),
  listSchedules:      (courseId?: number)      => api.get('/admin/schedules', { params: { course_id: courseId } }),
  markAttendance:     (scheduleId: number, data: any) => api.post(`/admin/schedules/${scheduleId}/attendance`, data),
  enrollUser:         (userId: number, courseId: number) =>
    api.post('/admin/enroll-user', null, { params: { user_id: userId, course_id: courseId } }),
  listCertificates:   (params?: any)           => api.get('/admin/certificates', { params }),

  // 
  
// ═══════════════════════════════════════════════════════════════════════════════
// ADMIN ENROLLMENT MANAGEMENT API
// ═══════════════════════════════════════════════════════════════════════════════

// // Course Enrollments
// listCourseEnrollments: (params?: Record<string, unknown>) => api.get('/admin/enrollments/courses', { params }),
// listPathEnrollments: (params?: Record<string, unknown>) => api.get('/admin/enrollments/paths', { params }),

// deenrollFromCourse: (enrollmentId: number, reason?: string) => 
//   api.post(`/admin/enrollments/courses/${enrollmentId}/deenroll`, { reason }),
// deenrollFromPath: (pathEnrollmentId: number, reason?: string) => 
//   api.post(`/admin/enrollments/paths/${pathEnrollmentId}/deenroll`, { reason }),

// // Analytics
// getCourseAnalytics: (courseId: number, periodDays: number = 30) => 
//   api.get(`/admin/enrollments/analytics/courses/${courseId}`, { params: { period_days: periodDays } }),
// getPathAnalytics: (pathId: number, periodDays: number = 30) => 
//   api.get(`/admin/enrollments/analytics/paths/${pathId}`, { params: { period_days: periodDays } }),
// getGlobalAnalytics: (periodDays: number = 30) => 
//   api.get('/admin/enrollments/analytics/global', { params: { period_days: periodDays } }),

// // User Tracking
// getUserEnrollments: (userId: number, params?: Record<string, unknown>) => 
//   api.get(`/users/${userId}/enrollments`, { params }),
// getUserPathEnrollments: (userId: number, params?: Record<string, unknown>) => 
//   api.get(`/users/${userId}/path-enrollments`, { params }),
// getUserActivity: (userId: number, periodDays: number = 30) => 
//   api.get(`/users/${userId}/activity`, { params: { period_days: periodDays } }),

// v2

// ═══════════════════════════════════════════════════════════════════════════════
// ADMIN ENROLLMENT MANAGEMENT API
// v2-FIXED: Deenroll body simplified to {reason}, consistent error handling.
// ═══════════════════════════════════════════════════════════════════════════════

// Course Enrollments
listCourseEnrollments: (params?: Record<string, unknown>) => 
  api.get('/admin/enrollments/courses', { params }),

listPathEnrollments: (params?: Record<string, unknown>) => 
  api.get('/admin/enrollments/paths', { params }),

// FIXED: Body is just {reason} — user_id comes from the auth token
deenrollFromCourse: (enrollmentId: number, reason?: string) => 
  api.post(`/admin/enrollments/courses/${enrollmentId}/deenroll`, { reason }),

deenrollFromPath: (pathEnrollmentId: number, reason?: string) => 
  api.post(`/admin/enrollments/paths/${pathEnrollmentId}/deenroll`, { reason }),

// Analytics
getCourseAnalytics: (courseId: number, periodDays: number = 30) => 
  api.get(`/admin/enrollments/analytics/courses/${courseId}`, { params: { period_days: periodDays } }),

getPathAnalytics: (pathId: number, periodDays: number = 30) => 
  api.get(`/admin/enrollments/analytics/paths/${pathId}`, { params: { period_days: periodDays } }),

getGlobalAnalytics: (periodDays: number = 30) => 
  api.get('/admin/enrollments/analytics/global', { params: { period_days: periodDays } }),

// User Tracking (these are on the users router, not admin)
getUserEnrollments: (userId: number, params?: Record<string, unknown>) => 
  api.get(`/users/${userId}/enrollments`, { params }),

getUserPathEnrollments: (userId: number, params?: Record<string, unknown>) => 
  api.get(`/users/${userId}/path-enrollments`, { params }),

getUserActivity: (userId: number, periodDays: number = 30) => 
  api.get(`/users/${userId}/activity`, { params: { period_days: periodDays } }),

};

// ─── CREATOR ─────────────────────────────────────
export const creatorApi = {
  requestRole: (data: any)            => api.post('/creator/request-creator', data),
  myRequests:  ()                     => api.get('/creator/my-requests'),
  myCourses:   (params?: any)         => api.get('/creator/my-courses', { params }),
  analytics:   ()                     => api.get('/creator/analytics'),
  students:    (courseId?: number)    => api.get('/creator/students', { params: { course_id: courseId } }),
  earnings:    ()                     => api.get('/creator/earnings'),
  plan:        ()                     => api.get('/creator/plan'),
  planCheckout:(data: { plan: string; period: string; currency?: string }) => api.post('/creator/plan/checkout', data),
  planVerify:  (reference: string)    => api.post('/creator/plan/verify', { reference }),
  certificates:()                     => api.get('/creator/certificates'),
  issueCertificate:  (data: { course_id: number; user_id?: number; email?: string }) => api.post('/creator/certificates', data),
  revokeCertificate: (id: number)     => api.post(`/creator/certificates/${id}/revoke`),
  myPaths:     ()                     => api.get('/creator/paths'),
  createPath:  (data: any)            => api.post('/creator/paths', data),
  updatePath:  (id: number, data: any)=> api.put(`/creator/paths/${id}`, data),
  setPathApproval: (id: number, approved: boolean) => api.post(`/creator/paths/${id}/approval`, { approved }),
  requestCollab:   (pathId: number, courseId: number) => api.post(`/creator/paths/${pathId}/collab`, { course_id: courseId }),
  collab:          ()                     => api.get('/creator/collab'),
  decideCollab:    (id: number, approve: boolean) => api.post(`/creator/collab/${id}/decision`, { approve }),
};

// ─── AGENCIES (public) ───────────────────────────
export const agenciesApi = {
  list: (params?: any)   => api.get('/agencies', { params }),
  get:  (slug: string)   => api.get(`/agencies/${slug}`),
};

// ─── PARTNERSHIPS ────────────────────────────────
export const partnershipsApi = {
  list:         (params?: any)    => api.get('/partnerships/', { params }),
  get:          (id: number)      => api.get(`/partnerships/${id}`),
  create:       (data: any)       => api.post('/partnerships/', data),
  update:       (id: number, data: any)                    => api.put(`/partnerships/${id}`, data),
  activate:     (id: number)      => api.post(`/partnerships/${id}/activate`),
  suspend:      (id: number)      => api.post(`/partnerships/${id}/suspend`),
  enrollStudent:(partnershipId: number, email: string)     =>
    api.post(`/partnerships/${partnershipId}/enroll-student`, null, { params: { student_email: email } }),
  listStudents: (id: number)      => api.get(`/partnerships/${id}/students`),
};

// ─── MESSAGING ───────────────────────────────────
export const messagingApi = {
  sendMessage:     (data: any)     => api.post('/messages/', data),
  conversations:   ()              => api.get('/messages/conversations'),
  getConversation: (partnerId: number, params?: any)        => api.get(`/messages/${partnerId}`, { params }),
  deleteMessage:   (id: number)    => api.delete(`/messages/${id}`),
};

// ─── NOTIFICATIONS ───────────────────────────────
export const notificationsApi = {
  list:        (params?: any) => api.get('/notifications/', { params }),
  markRead:    (id: number)   => api.post(`/notifications/${id}/read`),
  markAllRead: ()             => api.post('/notifications/read-all'),
};

// ─── AI ──────────────────────────────────────────
export const aiApi = {
  chat: (data: any) => api.post('/ai/chat', data),
};

export default api;
export const signatureApi = {
  me:       ()                 => api.get('/signature/me'),
  upload:   (file: File)       => { const f = new FormData(); f.append('file', file); return api.put('/signature/me', f, { headers: { 'Content-Type': 'multipart/form-data' } }); },
  remove:   ()                 => api.delete('/signature/me'),
  platform: (data: { signer_id?: number; title?: string }) => api.put('/signature/platform', data),
};
