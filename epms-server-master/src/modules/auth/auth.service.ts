import { User } from '../users/user.model';
import { EmployeeProfile } from '../employees/employee.model';
import { ApiError } from '../../utils/ApiError';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../utils/tokenUtils';
import { generateEmployeeCode } from '../../utils/employeeCode';
import { RegisterInput, LoginInput } from './auth.schema';

export const authService = {
  async register(input: RegisterInput) {
    const existing = await User.findOne({ email: input.email });
    if (existing) throw new ApiError(409, 'Email already in use');

    const user = await User.create({
      email: input.email,
      password: input.password,
      role: input.role,
    });

    const employeeCode = await generateEmployeeCode();

    const profile = await EmployeeProfile.create({
      userId: user._id,
      managerId: input.managerId || undefined,
      employeeCode,
      firstName: input.firstName,
      lastName: input.lastName,
      gender: input.gender,
      phone: input.phone,
      department: input.department,
      position: input.position,
      hireDate: new Date(input.hireDate),
      salary: input.salary,
    });

    return { user, profile };
  },

  async login(input: LoginInput) {
    const user = await User.findOne({ email: input.email, isActive: true }).select('+password');
    if (!user) throw new ApiError(401, 'Invalid credentials');

    const isMatch = await user.comparePassword(input.password);
    if (!isMatch) throw new ApiError(401, 'Invalid credentials');

    const accessToken = signAccessToken({ userId: user._id.toString(), role: user.role });
    const refreshToken = signRefreshToken({ userId: user._id.toString() });

    user.refreshToken = refreshToken;
    user.lastLogin = new Date();
    await user.save();

    return { accessToken, refreshToken, user };
  },

  async refresh(token: string) {
    let payload;
    try {
      payload = verifyRefreshToken(token);
    } catch {
      throw new ApiError(401, 'Invalid refresh token');
    }

    const user = await User.findById(payload.userId).select('+refreshToken');
    if (!user || user.refreshToken !== token) {
      throw new ApiError(401, 'Refresh token revoked');
    }

    const accessToken = signAccessToken({ userId: user._id.toString(), role: user.role });
    const refreshToken = signRefreshToken({ userId: user._id.toString() });

    user.refreshToken = refreshToken;
    await user.save();

    return { accessToken, refreshToken };
  },

  async logout(userId: string) {
    await User.findByIdAndUpdate(userId, { $unset: { refreshToken: 1 } });
  },

  async getMe(userId: string) {
    const user = await User.findById(userId);
    if (!user) throw new ApiError(404, 'User not found');

    const profile = await EmployeeProfile.findOne({ userId })
      .populate('managerId', 'email');

    return { user, profile };
  },
};
