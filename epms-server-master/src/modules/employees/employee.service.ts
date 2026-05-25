import { User } from '../users/user.model';
import { EmployeeProfile } from './employee.model';
import { employeeRepository } from './employee.repository';
import { ApiError } from '../../utils/ApiError';
import { generateEmployeeCode } from '../../utils/employeeCode';
import { CreateEmployeeInput, UpdateEmployeeInput } from './employee.schema';

export const employeeService = {
  async getAll(query: Record<string, unknown>, requestUser: { userId: string; role: string }) {
    if (requestUser.role === 'manager') {
      query.managerId = requestUser.userId;
    }
    return employeeRepository.findAll(query);
  },

  async getById(id: string, requestUser: { userId: string; role: string }) {
    const employee = await employeeRepository.findById(id);
    if (!employee) throw new ApiError(404, 'Employee not found');

    if (requestUser.role === 'employee') {
      const self = await employeeRepository.findByUserId(requestUser.userId);
      if (!self || self._id.toString() !== id) throw new ApiError(403, 'Not authorized');
    }

    return employee;
  },

  async create(input: CreateEmployeeInput) {
    const existing = await User.findOne({ email: input.email });
    if (existing) throw new ApiError(409, 'Email already in use');

    const user = await User.create({
      email: input.email,
      password: input.password,
      role: input.role,
    });

    const employeeCode = await generateEmployeeCode();

    return EmployeeProfile.create({
      userId: user._id,
      managerId: input.managerId || undefined,
      employeeCode,
      firstName: input.firstName,
      lastName: input.lastName,
      gender: input.gender,
      dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : undefined,
      phone: input.phone,
      department: input.department,
      position: input.position,
      hireDate: new Date(input.hireDate),
      salary: input.salary,
      skills: input.skills,
      annualLeaveBalance: input.annualLeaveBalance,
      sickLeaveBalance: input.sickLeaveBalance,
    });
  },

  async update(id: string, input: UpdateEmployeeInput) {
    const employee = await employeeRepository.update(id, input);
    if (!employee) throw new ApiError(404, 'Employee not found');
    return employee;
  },
};
