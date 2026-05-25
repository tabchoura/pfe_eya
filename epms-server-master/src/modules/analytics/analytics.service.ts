import mongoose from 'mongoose';
import { EmployeeProfile } from '../employees/employee.model';
import { Attendance } from '../attendance/attendance.model';
import { Task } from '../tasks/task.model';
import { KPI } from '../kpis/kpi.model';
import { Leave } from '../leaves/leave.model';
import { BonusSanction } from '../bonuses/bonus.model';
import { Feedback } from '../feedback/feedback.model';
import { ApiError } from '../../utils/ApiError';
import { startOfDay } from '../../utils/dateUtils';

export const analyticsService = {
  async getDashboard() {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const todayStart = startOfDay(now);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      totalEmployees,
      activeEmployees,
      byDepartment,
      attendanceToday,
      taskStats,
      kpiStats,
      pendingLeaves,
      kpiGradeDistribution,
      monthlyKpiTrend,
      orgTopPerformers,
      leaveStats,
    ] = await Promise.all([
      EmployeeProfile.countDocuments(),
      EmployeeProfile.countDocuments({ employmentStatus: 'active' }),
      EmployeeProfile.aggregate([
        { $group: { _id: '$department', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Attendance.aggregate([
        { $match: { date: { $gte: todayStart } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Task.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      KPI.aggregate([
        { $match: { isFinalized: true, periodStart: { $gte: monthStart } } },
        { $group: { _id: null, avgScore: { $avg: '$totalScore' }, count: { $sum: 1 } } },
      ]),
      Leave.countDocuments({ status: 'pending' }),
      KPI.aggregate([
        { $match: { isFinalized: true } },
        { $group: { _id: '$grade', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      KPI.aggregate([
        { $match: { isFinalized: true, periodStart: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { year: { $year: '$periodStart' }, month: { $month: '$periodStart' } },
            avgScore: { $avg: '$totalScore' },
            count: { $sum: 1 },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
      KPI.aggregate([
        { $match: { isFinalized: true } },
        { $sort: { periodStart: -1 } },
        { $group: { _id: '$employeeId', latestScore: { $first: '$totalScore' }, grade: { $first: '$grade' } } },
        { $sort: { latestScore: -1 } },
        { $limit: 10 },
        {
          $lookup: {
            from: 'employeeprofiles',
            localField: '_id',
            foreignField: '_id',
            as: 'employee',
          },
        },
        { $unwind: { path: '$employee', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 1,
            latestScore: 1,
            grade: 1,
            name: { $concat: ['$employee.firstName', ' ', '$employee.lastName'] },
            employeeCode: '$employee.employeeCode',
            department: '$employee.department',
          },
        },
      ]),
      Leave.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    return {
      overview: { totalEmployees, activeEmployees, pendingLeaves },
      byDepartment,
      attendance: attendanceToday,
      tasks: taskStats,
      kpi: kpiStats[0] ?? { avgScore: 0, count: 0 },
      kpiGradeDistribution,
      monthlyKpiTrend,
      orgTopPerformers,
      leaveStats,
    };
  },

  async getTeamAnalytics(managerId: string) {
    const team = await EmployeeProfile.find({
      managerId: new mongoose.Types.ObjectId(managerId),
    }).select('_id');
    const teamIds = team.map((e) => e._id);
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      taskStats,
      attendanceStats,
      kpiScores,
      topPerformers,
      teamKpiSummary,
      kpiGradeDistribution,
      teamKpiTrend,
      feedbackSentiment,
    ] = await Promise.all([
      Task.aggregate([
        { $match: { assignedTo: { $in: teamIds } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Attendance.aggregate([
        { $match: { employeeId: { $in: teamIds }, date: { $gte: monthStart } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      KPI.find({ employeeId: { $in: teamIds }, isFinalized: true })
        .populate('employeeId', 'firstName lastName employeeCode')
        .select('employeeId totalScore grade periodStart')
        .sort({ periodStart: -1 })
        .limit(teamIds.length * 2),
      KPI.aggregate([
        { $match: { employeeId: { $in: teamIds }, isFinalized: true } },
        { $sort: { periodStart: -1 } },
        { $group: { _id: '$employeeId', latestScore: { $first: '$totalScore' }, grade: { $first: '$grade' } } },
        { $sort: { latestScore: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: 'employeeprofiles',
            localField: '_id',
            foreignField: '_id',
            as: 'employee',
          },
        },
        { $unwind: { path: '$employee', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 1,
            latestScore: 1,
            grade: 1,
            name: { $concat: ['$employee.firstName', ' ', '$employee.lastName'] },
            employeeCode: '$employee.employeeCode',
            department: '$employee.department',
          },
        },
      ]),
      KPI.aggregate([
        { $match: { employeeId: { $in: teamIds }, isFinalized: true } },
        { $group: { _id: null, avgScore: { $avg: '$totalScore' }, count: { $sum: 1 } } },
      ]),
      KPI.aggregate([
        { $match: { employeeId: { $in: teamIds }, isFinalized: true } },
        { $group: { _id: '$grade', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      KPI.aggregate([
        { $match: { employeeId: { $in: teamIds }, isFinalized: true, periodStart: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { year: { $year: '$periodStart' }, month: { $month: '$periodStart' } },
            avgScore: { $avg: '$totalScore' },
            count: { $sum: 1 },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
      Feedback.aggregate([
        { $match: { toEmployeeId: { $in: teamIds } } },
        { $group: { _id: '$sentiment', count: { $sum: 1 } } },
      ]),
    ]);

    return {
      teamSize: teamIds.length,
      taskStats,
      attendanceStats,
      kpiScores,
      topPerformers,
      teamKpiSummary: teamKpiSummary[0] ?? { avgScore: 0, count: 0 },
      kpiGradeDistribution,
      teamKpiTrend,
      feedbackSentiment,
    };
  },

  async getEmployeeAnalytics(identifier: string) {
    let profile = await EmployeeProfile.findById(identifier).catch(() => null);
    if (!profile) {
      profile = await EmployeeProfile.findOne({ userId: identifier });
    }
    if (!profile) throw new ApiError(404, 'Employee profile not found');

    const id = profile._id;
    const now = new Date();
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const yearStart = new Date(now.getFullYear(), 0, 1);

    const [
      attendanceHistory,
      taskStats,
      kpiHistory,
      bonusHistory,
      feedbackSentiment,
      leaveStats,
      deptEmployees,
    ] = await Promise.all([
      Attendance.aggregate([
        { $match: { employeeId: id, date: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { year: { $year: '$date' }, month: { $month: '$date' } },
            totalDays: { $sum: 1 },
            presentDays: { $sum: { $cond: [{ $in: ['$status', ['present', 'remote']] }, 1, 0] } },
            lateDays: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
            totalHours: { $sum: { $ifNull: ['$workHours', 0] } },
            overtimeHours: { $sum: { $ifNull: ['$overtimeHours', 0] } },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
      Task.aggregate([
        { $match: { assignedTo: id } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      KPI.find({ employeeId: id, isFinalized: true })
        .select('totalScore grade period periodStart periodEnd metrics')
        .sort({ periodStart: -1 })
        .limit(12),
      BonusSanction.find({ employeeId: id })
        .select('type reason amount deductionAmount description effectiveDate isAcknowledged')
        .sort({ effectiveDate: -1 })
        .limit(10),
      Feedback.aggregate([
        { $match: { toEmployeeId: id } },
        { $group: { _id: '$sentiment', count: { $sum: 1 } } },
      ]),
      Leave.aggregate([
        { $match: { employeeId: id, createdAt: { $gte: yearStart } } },
        { $group: { _id: '$status', count: { $sum: 1 }, totalDays: { $sum: '$totalDays' } } },
      ]),
      EmployeeProfile.find({ department: profile.department }).select('_id'),
    ]);

    const totalAttendanceDays = attendanceHistory.reduce((s: number, m: { totalDays: number }) => s + m.totalDays, 0);
    const totalPresentDays = attendanceHistory.reduce((s: number, m: { presentDays: number }) => s + m.presentDays, 0);
    const attendanceRate = totalAttendanceDays > 0
      ? Math.round((totalPresentDays / totalAttendanceDays) * 100)
      : 0;

    const totalTasks = taskStats.reduce((s: number, t: { count: number }) => s + t.count, 0);
    const doneTasks = (taskStats.find((t: { _id: string }) => t._id === 'done') as { count: number } | undefined)?.count ?? 0;
    const taskCompletionRate = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

    const avgKpiScore = kpiHistory.length > 0
      ? Math.round(kpiHistory.reduce((s, k) => s + k.totalScore, 0) / kpiHistory.length)
      : 0;

    const compositeScore = Math.round(0.5 * avgKpiScore + 0.3 * attendanceRate + 0.2 * taskCompletionRate);

    // Department ranking by latest finalized KPI score
    const deptIds = (deptEmployees as { _id: mongoose.Types.ObjectId }[]).map((e) => e._id);
    const deptScores = await KPI.aggregate([
      { $match: { employeeId: { $in: deptIds }, isFinalized: true } },
      { $sort: { periodStart: -1 } },
      { $group: { _id: '$employeeId', latestScore: { $first: '$totalScore' } } },
      { $sort: { latestScore: -1 } },
    ]);
    const myRankIdx = deptScores.findIndex(
      (r: { _id: mongoose.Types.ObjectId }) => r._id.toString() === id.toString()
    );
    const deptRank = {
      rank: myRankIdx >= 0 ? myRankIdx + 1 : null,
      total: deptScores.length,
    };

    return {
      attendanceHistory,
      taskStats,
      kpiHistory,
      bonusHistory,
      performanceSummary: { attendanceRate, taskCompletionRate, avgKpiScore, compositeScore },
      feedbackSentiment,
      leaveStats,
      deptRank,
      profile: {
        department: profile.department,
        annualLeaveBalance: profile.annualLeaveBalance,
        sickLeaveBalance: profile.sickLeaveBalance,
      },
    };
  },
};
